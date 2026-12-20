import Engineer from '../models/Engineer.js';
import Policy from '../models/Policy.js';
import Simulation from '../models/Simulation.js';

function countMatching(field, value) {
  return { $sum: { $cond: [{ $eq: [field, value] }, 1, 0] } };
}

async function inventory(model, key, field, value) {
  const [counts] = await model.aggregate([
    { $group: { _id: null, total: { $sum: 1 }, [key]: countMatching(field, value) } },
  ]);
  return { total: counts?.total ?? 0, [key]: counts?.[key] ?? 0 };
}

const severities = ['critical', 'high', 'medium', 'low'];
const categories = [...severities, 'none', 'notAnalyzed'];

// Count each run once, regardless of the number or ordering of its findings.
const overallRisk = {
  $switch: {
    branches: [
      { case: { $eq: [{ $ifNull: ['$riskAnalysisVersion', null] }, null] }, then: 'notAnalyzed' },
      ...severities.map((level) => ({
        case: { $in: [level, { $ifNull: ['$risks.severity', []] }] },
        then: level,
      })),
    ],
    default: 'none',
  },
};

async function simulationCounts() {
  const [stats] = await Simulation.aggregate([
    { $project: { outcome: 1, acknowledgementMinutes: 1, overallRisk } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        compliant: countMatching('$outcome', 'compliant'),
        breached: countMatching('$outcome', 'breached'),
        unacknowledged: countMatching('$outcome', 'unacknowledged'),
        // MongoDB averages numeric values only, including zero but not null.
        averageAcknowledgementMinutes: { $avg: '$acknowledgementMinutes' },
        ...Object.fromEntries(
          categories.map((level) => [level, countMatching('$overallRisk', level)]),
        ),
      },
    },
  ]);
  return {
    total: stats?.total ?? 0,
    compliant: stats?.compliant ?? 0,
    breached: stats?.breached ?? 0,
    unacknowledged: stats?.unacknowledged ?? 0,
    averageAcknowledgementMinutes: stats?.averageAcknowledgementMinutes ?? null,
    risk: Object.fromEntries(categories.map((level) => [level, stats?.[level] ?? 0])),
  };
}

export async function dashboardSummary() {
  const [engineers, policies, simulations] = await Promise.all([
    inventory(Engineer, 'available', '$availability', 'available'),
    inventory(Policy, 'active', '$isActive', true),
    simulationCounts(),
  ]);
  return { engineers, policies, simulations };
}
