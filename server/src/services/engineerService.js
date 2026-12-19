import Engineer, { engineerFields } from '../models/Engineer.js';
import Policy from '../models/Policy.js';
import { createEngineerSchema } from '../validators/engineerValidator.js';

export class EngineerError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function missingEngineer() {
  return new EngineerError(404, 'Engineer not found');
}

async function saveEngineer(engineer, values) {
  engineer.set(values);
  if (values.is24x7) {
    engineer.shiftStart = undefined;
    engineer.shiftEnd = undefined;
  }
  try {
    return await engineer.save();
  } catch (error) {
    if (error.code === 11000) throw new EngineerError(409, 'Email already in use');
    if (error.name === 'DocumentNotFoundError') throw missingEngineer();
    throw error;
  }
}

export function createEngineer(values) {
  return saveEngineer(new Engineer(), values);
}

export async function getEngineer(id) {
  const engineer = await Engineer.findById(id);
  if (!engineer) throw missingEngineer();
  return engineer;
}

export async function updateEngineer(id, changes) {
  const engineer = await getEngineer(id);
  const merged = {};
  for (const key of Object.keys(engineerFields)) merged[key] = engineer[key];
  const values = createEngineerSchema.parse({ ...merged, ...changes });
  return saveEngineer(engineer, values);
}

export async function deleteEngineer(id) {
  await getEngineer(id);
  if (await Policy.exists({ 'escalationLevels.engineerId': id })) {
    throw new EngineerError(409, 'Engineer is referenced by a policy');
  }
  const result = await Engineer.deleteOne({ _id: id });
  if (!result.deletedCount) throw missingEngineer();
  return { _id: id };
}

export async function listEngineers({ search, role, availability, page, limit }) {
  const filter = {};
  if (role) filter.role = role;
  if (availability) filter.availability = availability;
  if (search) {
    const literal = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: literal }, { email: literal }];
  }

  const [engineers, total] = await Promise.all([
    Engineer.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Engineer.countDocuments(filter),
  ]);
  return { engineers, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
