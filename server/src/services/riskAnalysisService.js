import { scanTimeline, summarizeRisks } from '../utils/simulationReport.js';

const reasons = {
  skipped_unavailable: 'unavailable',
  skipped_on_leave: 'on leave',
  skipped_off_shift: 'outside working hours',
};
const backup = 'Add an available backup responder to the escalation policy.';

export function analyzeSimulationRisk(record, metrics = scanTimeline(record)) {
  const { policySnapshot, acknowledgementMinutes: ack, outcome } = record;
  const { targetMinutes: target, escalationLevels: levels } = policySnapshot;
  const {
    engineersSkipped: skips,
    engineersNotified,
    longestStreak,
    primarySkip,
    primaryTimeout,
  } = metrics;
  const budget = levels.reduce((sum, level) => sum + level.timeoutMinutes, 0);
  const buckets = { critical: [], high: [], medium: [], low: [] };
  const seen = new Set();
  function add(code, severity, message, advice) {
    if (seen.has(code)) return;
    seen.add(code);
    buckets[severity].push({ risk: { code, severity, message }, advice });
  }

  if (outcome === 'unacknowledged')
    add(
      'UNACKNOWLEDGED',
      'critical',
      `All ${levels.length} levels were exhausted without acknowledgement.`,
      backup,
    );
  if (Number.isFinite(ack) && ack > target)
    add(
      'TARGET_BREACH',
      'high',
      `Acknowledgement took ${ack} minutes against a ${target}-minute target.`,
      'Move a faster responder earlier in the escalation order.',
    );
  if (skips === levels.length && engineersNotified === 0)
    add(
      'ALL_LEVELS_SKIPPED',
      'critical',
      `All ${skips} levels were skipped. Nobody was notified.`,
      'Ensure at least one responder is available during the incident window.',
    );
  if (levels.length === 1)
    add('SINGLE_LEVEL', 'high', 'The policy has only one escalation level.', backup);
  if (budget > target)
    add(
      'TIMEOUT_BUDGET_EXCEEDED',
      'medium',
      `Configured timeouts total ${budget} minutes against a ${target}-minute target.`,
      'Reduce the combined timeouts to fit the target.',
    );
  if (primarySkip)
    add(
      'PRIMARY_SKIPPED',
      'medium',
      `The primary responder was skipped because they were ${reasons[primarySkip]}.`,
      'Assign a primary responder who is available during this shift.',
    );
  if (skips >= 2)
    add(
      'MULTIPLE_SKIPS',
      'medium',
      `${skips} responders were skipped.`,
      'Review shift overlap and leave coverage across escalation levels.',
    );
  if (outcome === 'compliant' && ack * 10 >= target * 9 && ack <= target)
    add(
      'NEAR_TARGET',
      'low',
      `Acknowledgement took ${ack} minutes with ${metrics.targetDeltaMinutes} minutes to spare.`,
      'Allow more time for backup response by escalating earlier.',
    );
  if (primaryTimeout)
    add(
      'PRIMARY_TIMEOUT',
      'medium',
      `The primary responder timed out after ${levels[0].timeoutMinutes} minutes.`,
      'Review primary response coverage and the first timeout.',
    );
  if (longestStreak >= 2)
    add(
      'CONSECUTIVE_TIMEOUTS',
      'high',
      `${longestStreak} consecutive notifications timed out.`,
      'Check delivery channels for responders who timed out in succession.',
    );

  const ordered = Object.values(buckets).flat();
  const risks = ordered.map((entry) => entry.risk);
  const recommendations = [...new Set(ordered.map((entry) => entry.advice))];
  return { risks, recommendations, ...summarizeRisks(risks) };
}
