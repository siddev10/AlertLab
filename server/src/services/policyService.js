import Engineer from '../models/Engineer.js';
import Policy, { policyFields } from '../models/Policy.js';
import { ApiError } from '../utils/ApiError.js';
import { literalSearch } from '../utils/literalSearch.js';
import { createPolicySchema } from '../validators/policyValidator.js';

function missingPolicy() {
  return new ApiError(404, 'Policy not found');
}

async function verifyEngineers(levels) {
  // Request validation guarantees distinct, normalized ids.
  const ids = levels.map(({ engineerId }) => engineerId);
  const count = await Engineer.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) {
    throw new ApiError(400, 'One or more referenced engineers do not exist');
  }
}

export async function createPolicy(values) {
  await verifyEngineers(values.escalationLevels);
  return Policy.create(values);
}

async function attachEngineers(policies) {
  // Join a whole page by id without replacing dangling references or changing order.
  const levels = policies.flatMap((policy) => policy.escalationLevels);
  if (!levels.length) return;
  const ids = new Set(levels.map(({ engineerId }) => String(engineerId)));
  const engineers = await Engineer.find(
    { _id: { $in: [...ids] } },
    'name role availability',
  ).lean();
  const byId = new Map(engineers.map((engineer) => [String(engineer._id), engineer]));
  for (const level of levels) {
    level.engineer = byId.get(String(level.engineerId)) ?? null;
  }
}

export async function getPolicy(id) {
  const policy = await Policy.findById(id).lean();
  if (!policy) throw missingPolicy();
  await attachEngineers([policy]);
  return policy;
}

export async function listPolicies({ search, severity, isActive, page, limit }) {
  const filter = {};
  if (severity) filter.severity = severity;
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) {
    const literal = literalSearch(search);
    filter.$or = [{ name: literal }, { serviceName: literal }];
  }
  const [policies, total] = await Promise.all([
    Policy.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Policy.countDocuments(filter),
  ]);
  await attachEngineers(policies);
  return { policies, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function updatePolicy(id, changes) {
  const policy = await Policy.findById(id);
  if (!policy) throw missingPolicy();
  const current = policy.toObject({ flattenObjectIds: true });
  const merged = {};
  for (const key of Object.keys(policyFields)) merged[key] = current[key];
  createPolicySchema.parse({ ...merged, ...changes });
  if (changes.escalationLevels) await verifyEngineers(changes.escalationLevels);
  policy.set(changes);
  try {
    return await policy.save();
  } catch (error) {
    if (error.name === 'DocumentNotFoundError') throw missingPolicy();
    if (error.name === 'VersionError') throw new ApiError(409, 'Policy changed; reload and retry');
    throw error;
  }
}

export async function deletePolicy(id) {
  const result = await Policy.deleteOne({ _id: id });
  if (!result.deletedCount) throw missingPolicy();
  return { _id: id };
}
