import Engineer, { engineerFields } from '../models/Engineer.js';
import Policy, { policyFields } from '../models/Policy.js';
import Simulation from '../models/Simulation.js';
import { ApiError } from '../utils/ApiError.js';
import { literalSearch } from '../utils/literalSearch.js';
import { createEngineerSchema } from '../validators/engineerValidator.js';
import { createPolicySchema } from '../validators/policyValidator.js';
import { simulate } from './simulationEngine.js';
import { buildReport, historyRow, scanTimeline } from '../utils/simulationReport.js';
import { analyzeSimulationRisk } from './riskAnalysisService.js';

function incomplete() {
  return new ApiError(409, 'Incomplete policy configuration');
}

function snapshot(record, fields) {
  return Object.fromEntries(Object.keys(fields).map((key) => [key, record[key]]));
}

async function loadPolicy(id) {
  const policy = await Policy.findById(id).lean();
  if (!policy) throw new ApiError(404, 'Policy not found');
  if (policy.isActive === false) throw new ApiError(409, 'Policy is inactive');
  if (!policy.isActive || !Array.isArray(policy.escalationLevels)) throw incomplete();

  const values = snapshot(policy, policyFields);
  values.escalationLevels = policy.escalationLevels.map((level) => ({
    ...level,
    engineerId: String(level?.engineerId),
  }));
  const result = createPolicySchema.safeParse(values);
  if (!result.success) throw incomplete();
  return result.data;
}

async function loadResponders(ids) {
  const engineers = await Engineer.find({ _id: { $in: ids } }).lean();
  const byId = new Map(engineers.map((engineer) => [String(engineer._id), engineer]));
  return ids.map((engineer) => {
    const record = byId.get(engineer);
    if (!record?.availability || record.is24x7 == null) throw incomplete();
    const result = createEngineerSchema.safeParse(snapshot(record, engineerFields));
    if (!result.success) throw incomplete();
    return { engineer, ...result.data };
  });
}

export async function runSimulation(input) {
  const policySnapshot = await loadPolicy(input.policyId);
  const ids = policySnapshot.escalationLevels.map((level) => level.engineerId);
  const responderSnapshot = await loadResponders(ids);
  const assigned = new Set(ids);
  if (
    input.scenario.length !== ids.length ||
    input.scenario.some((entry) => !assigned.has(entry.engineer))
  ) {
    throw new ApiError(400, 'Scenario must match policy engineers');
  }

  const configuration = { ...input, policySnapshot, responderSnapshot };
  const { timeline, outcome, acknowledgementMinutes } = simulate(configuration);
  const record = {
    ...configuration,
    timeline,
    outcome,
    acknowledgementMinutes,
  };
  const metrics = scanTimeline(record);
  const analysis = analyzeSimulationRisk(record, metrics);
  const saved = await Simulation.create({
    ...record,
    riskAnalysisVersion: 1,
    risks: analysis.risks,
    recommendations: analysis.recommendations,
  });
  return buildReport(saved.toObject(), metrics);
}

export async function getSimulation(id) {
  const simulation = await Simulation.findById(id).lean();
  if (!simulation) throw new ApiError(404, 'Simulation not found');
  return buildReport(simulation);
}

export async function listSimulations({ search, policyId, outcome, page, limit }) {
  const filter = {};
  if (search) filter.incidentName = literalSearch(search);
  if (policyId) filter.policyId = policyId;
  if (outcome) filter.outcome = outcome;
  const [records, total] = await Promise.all([
    Simulation.find(
      filter,
      'incidentName incidentTime policyId policySnapshot.name policySnapshot.serviceName policySnapshot.severity policySnapshot.targetMinutes acknowledgementMinutes outcome createdAt riskAnalysisVersion risks.severity',
    )
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Simulation.countDocuments(filter),
  ]);
  return {
    simulations: records.map(historyRow),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
