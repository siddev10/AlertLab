import { api } from '@/api/client.js';
import { outcomes, risks } from '@/constants/status.js';

async function read(path, signal) {
  const { data } = await api.get(path, { signal });
  if (data?.success !== true || !data.data) throw new Error('Invalid response');
  return data.data;
}

export async function health(signal) {
  if ((await read('/health', signal)).status !== 'healthy') throw new Error('API unavailable');
  return true;
}
export async function readiness(signal) {
  if ((await read('/ready', signal)).database !== 'connected')
    throw new Error('Database unavailable');
  return true;
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export async function summary(signal) {
  const data = await read('/dashboard/summary', signal);
  const { engineers, policies, simulations: s } = data;
  const counts = [
    engineers.total,
    engineers.available,
    policies.total,
    policies.active,
    s.total,
    ...Object.keys(outcomes).map((key) => s[key]),
    ...Object.keys(risks).map((key) => s.risk[key]),
    s.risk.notAnalyzed,
  ];
  if (
    !counts.every(count) ||
    !(s.averageAcknowledgementMinutes === null || Number.isFinite(s.averageAcknowledgementMinutes))
  )
    throw new Error('Invalid summary');
  return data;
}
export async function history(signal) {
  const { simulations } = await read('/simulations?limit=10', signal);
  if (
    !Array.isArray(simulations) ||
    !simulations.every(
      (row) =>
        /^[a-f\d]{24}$/i.test(row._id) &&
        typeof row.incidentName === 'string' &&
        typeof row.serviceName === 'string' &&
        Object.hasOwn(outcomes, row.outcome) &&
        Object.hasOwn(risks, row.severity) &&
        row.severity !== 'none' &&
        Number.isFinite(row.targetMinutes) &&
        (row.outcome === 'unacknowledged'
          ? row.acknowledgementMinutes === null
          : Number.isFinite(row.acknowledgementMinutes)) &&
        typeof row.riskAnalysisAvailable === 'boolean' &&
        (!row.riskAnalysisAvailable || Object.hasOwn(risks, row.overallRisk)) &&
        Number.isFinite(Date.parse(row.createdAt)),
    )
  )
    throw new Error('Invalid history');
  return simulations;
}
