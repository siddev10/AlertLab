import { expect, it } from 'vitest';
import { simulate } from '../src/services/simulationEngine.js';
import { analyzeSimulationRisk } from '../src/services/riskAnalysisService.js';

function fixture(responses, timeouts, targetMinutes = 10) {
  const escalationLevels = timeouts.map((timeoutMinutes, i) => ({
    engineerId: String(i + 1),
    timeoutMinutes,
    channel: 'sms',
  }));
  const input = {
    incidentTime: '2026-12-20T05:55:00+05:30',
    policySnapshot: { targetMinutes, escalationLevels },
    responderSnapshot: responses.map((value, i) => ({
      engineer: String(i + 1),
      name: 'Responder ' + (i + 1),
      availability: typeof value === 'string' ? value : 'available',
      is24x7: false,
      shiftStart: '22:00',
      shiftEnd: '06:00',
    })),
    scenario: responses.map((value, i) => ({
      engineer: String(i + 1),
      ...(typeof value === 'number'
        ? { response: 'acknowledge', delayMinutes: value }
        : { response: 'no_response' }),
    })),
  };
  return { ...input, ...simulate(input) };
}

const exhausted = 'UNACKNOWLEDGED';
const breach = 'TARGET_BREACH';
const all = 'ALL_LEVELS_SKIPPED';
const single = 'SINGLE_LEVEL';
const budget = 'TIMEOUT_BUDGET_EXCEEDED';
const skipped = 'PRIMARY_SKIPPED';
const multiple = 'MULTIPLE_SKIPS';
const near = 'NEAR_TARGET';
const primary = 'PRIMARY_TIMEOUT';
const streak = 'CONSECUTIVE_TIMEOUTS';
const leave = 'on_leave';
const away = 'unavailable';

it.each([
  [[0, null], [5, 5], 10, []],
  [[4, away], [4, 6], 10, []],
  [[1, leave], [4, 7], 10, [budget]],
  [[1], [1], 10, [single]],
  [[null], [5], 10, [exhausted, single, primary]],
  [[away], [5], 10, [exhausted, all, single, skipped]],
  [[leave, away], [1, 1], 10, [exhausted, all, skipped, multiple]],
  [[away, leave, 0], [1, 1, 1], 10, [skipped, multiple]],
  [[leave, 0], [2, 3], 10, [skipped]],
  [[away, null], [2, 3], 10, [exhausted, skipped]],
  [[null, 0], [2, 3], 10, [primary]],
  [[3, 1], [2, 3], 10, [primary]],
  [[null, null], [2, 3], 10, [exhausted, streak, primary]],
  [[null, null, null], [1, 1, 1], 10, [exhausted, streak, primary]],
  [[null, null, 0], [2, 2, 2], 10, [streak, primary]],
  [[null, away, null], [1, 1, 1], 10, [exhausted, primary]],
  [[null, null, away, null], [1, 1, 1, 1], 10, [exhausted, streak, primary]],
  [[null, 0], [5, 5], 10, [exhausted, primary]],
  [[null, 0], [4, 5], 10, [primary]],
  [[8], [10], 10, [single]],
  [[9], [10], 10, [single, near]],
  [[10], [10], 10, [single, near]],
  [[11], [11], 10, [breach, single, budget]],
  [[9], [10], 11, [single]],
  [[10], [10], 11, [single, near]],
  [[null, 7], [2, 7], 10, [primary, near]],
  [[null, 8], [2, 8], 10, [primary, near]],
  [[null, 9], [2, 9], 10, [breach, budget, primary]],
  [[null, null, 9], [2, 2, 9], 10, [breach, streak, budget, primary]],
  [[away, leave, null, null], [3, 3, 3, 3], 10, [exhausted, streak, budget, skipped, multiple]],
])('analyzes responses %j with timeouts %j and target %i', (responses, timeouts, target, codes) => {
  const record = fixture(responses, timeouts, target);
  const before = structuredClone(record);
  const result = analyzeSimulationRisk(record);
  expect(result.risks.map((risk) => risk.code)).toEqual(codes);
  expect(result.riskCount).toBe(codes.length);
  expect(result.overallRisk).toBe(result.risks[0]?.severity ?? 'none');
  expect(new Set(result.recommendations).size).toBe(result.recommendations.length);
  expect(result.recommendations.length).toBeLessThanOrEqual(codes.length);
  for (const risk of result.risks) expect(risk.message).toBeTruthy();
  expect(analyzeSimulationRisk(record)).toEqual(result);
  expect(record).toEqual(before);
});

it.each([
  [away, 'unavailable'],
  [leave, 'on leave'],
  ['available', 'outside working hours'],
])('explains %s skips', (availability, reason) => {
  const record = fixture([availability, 0], [2, 2]);
  record.responderSnapshot[0].shiftEnd = '05:55';
  const result = analyzeSimulationRisk({ ...record, ...simulate(record) });
  expect(result.risks).toEqual([
    { code: skipped, severity: 'medium', message: expect.stringContaining(reason) },
  ]);
});

it('counts severities separately and shares backup advice', () => {
  const result = analyzeSimulationRisk(fixture([away], [11]));
  expect(result.riskBreakdown).toEqual({ critical: 2, high: 1, medium: 2, low: 0 });
  expect(result.recommendations).toHaveLength(4);
});

it.each([null, Infinity, NaN])(
  'never infers breach from elapsed time or %s',
  (acknowledgementMinutes) => {
    const record = fixture([null], [11]);
    expect(
      analyzeSimulationRisk({ ...record, acknowledgementMinutes }).risks.map((r) => r.code),
    ).toEqual([exhausted, single, budget, primary]);
  },
);
