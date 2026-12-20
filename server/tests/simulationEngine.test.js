import { expect, it } from 'vitest';
import { simulate } from '../src/services/simulationEngine.js';

const day = { is24x7: false, shiftStart: '09:00', shiftEnd: '18:00' };
const unavailable = { availability: 'unavailable' };

function fixture(delays, schedules = [], timeouts = [5, 5, 5]) {
  const ids = delays.map((_, i) => 'E' + i);
  return {
    incidentTime: '2026-12-20T12:00:00+05:30',
    policySnapshot: {
      targetMinutes: 10,
      escalationLevels: ids.map((engineerId, i) => ({
        engineerId,
        timeoutMinutes: timeouts[i],
        channel: 'sms',
      })),
    },
    responderSnapshot: ids.map((engineer, i) => ({
      engineer,
      name: engineer,
      is24x7: true,
      availability: 'available',
      ...schedules[i],
    })),
    scenario: ids.map((engineer, i) =>
      delays[i] === null
        ? { engineer, response: 'no_response' }
        : { engineer, response: 'acknowledge', delayMinutes: delays[i] },
    ),
  };
}

it.each([
  ['immediate', fixture([0]), 0, 'compliant', 'E0'],
  ['first response', fixture([3]), 3, 'compliant', 'E0'],
  ['unavailable', fixture([0, 2], [unavailable]), 2, 'compliant', 'E1'],
  ['on leave', fixture([0, 4], [{ availability: 'on_leave' }]), 4, 'compliant', 'E1'],
  ['no response', fixture([null, 3]), 8, 'compliant', 'E1'],
  ['breach', fixture([null, 4], [], [10, 5]), 14, 'breached', 'E1'],
  ['exact target', fixture([null, 5]), 10, 'compliant', 'E1'],
  ['exact timeout', fixture([5]), 5, 'compliant', 'E0'],
  ['late response', fixture([7, 2]), 7, 'compliant', 'E1'],
  ['already past target', fixture([null, 0], [], [11, 2]), 11, 'breached', 'E1'],
])('%s: stops at the correct acknowledgement', (_, input, minutes, outcome, engineer) => {
  const result = simulate(input);
  expect(result).toMatchObject({
    acknowledgementMinutes: minutes,
    elapsedMinutes: minutes,
    outcome,
  });
  expect(result.timeline.at(-2)).toMatchObject({
    type: 'acknowledged',
    engineer,
    elapsedMinutes: minutes,
  });
  expect(result.timeline.at(-1)).toMatchObject({ type: 'outcome', elapsedMinutes: minutes });
});

it('skips every unavailable responder without charging time', () => {
  const result = simulate(fixture([0, 0], [unavailable, unavailable]));
  expect(result).toMatchObject({
    acknowledgementMinutes: null,
    elapsedMinutes: 0,
    outcome: 'unacknowledged',
  });
  expect(result.timeline.map((event) => event.type)).toEqual([
    'incident_triggered',
    'skipped_unavailable',
    'skipped_unavailable',
    'outcome',
  ]);
});

it('charges each timeout even when the target has passed', () => {
  const result = simulate(fixture([null, null, null], [], [5, 4, 3]));
  expect(result).toMatchObject({
    acknowledgementMinutes: null,
    elapsedMinutes: 12,
    outcome: 'unacknowledged',
  });
  expect(result.timeline.filter((e) => e.type === 'timeout').map((e) => e.elapsedMinutes)).toEqual([
    5, 9, 12,
  ]);
});

it('keeps tied events in insertion order and never notifies later levels', () => {
  const { timeline } = simulate(fixture([0, 1, 2]));
  expect(timeline.map((e) => [e.type, e.elapsedMinutes])).toEqual([
    ['incident_triggered', 0],
    ['notified', 0],
    ['acknowledged', 0],
    ['outcome', 0],
  ]);
  expect(timeline[1].engineer).toBe('E0');
});

it('uses the new shift after a timeout', () => {
  const input = fixture([null, 1], [{}, day]);
  input.incidentTime = '2026-12-20T08:58:00+05:30';
  expect(simulate(input).timeline.at(-2)).toMatchObject({
    type: 'acknowledged',
    engineer: 'E1',
    timestamp: '2026-12-20T03:34:00.000Z',
  });
});

it('skips someone whose shift ended before notification', () => {
  const input = fixture([null, 1], [{}, day]);
  input.incidentTime = '2026-12-20T17:58:00+05:30';
  const result = simulate(input);
  expect(result.timeline.at(-2)).toMatchObject({ type: 'skipped_off_shift', elapsedMinutes: 5 });
  expect(result.outcome).toBe('unacknowledged');
});

it('allows acknowledgement after the notified shift ends', () => {
  const input = fixture([4], [day]);
  input.incidentTime = '2026-12-20T17:58:00+05:30';
  expect(simulate(input).acknowledgementMinutes).toBe(4);
});

it('crosses IST midnight into a new shift and preserves milliseconds', () => {
  const input = fixture([null, 1], [{}, { ...day, shiftStart: '00:00' }]);
  input.incidentTime = '2026-12-31T23:58:27.123+05:30';
  expect(simulate(input).timeline.at(-2)).toMatchObject({
    type: 'acknowledged',
    timestamp: '2026-12-31T18:34:27.123Z',
  });
});

it('rolls over the UTC year and maintains chronological event times', () => {
  const input = fixture([7, 2]);
  input.incidentTime = '2026-12-31T23:58:00Z';
  const { timeline } = simulate(input);
  expect(timeline.map((e) => e.type)).toEqual([
    'incident_triggered',
    'notified',
    'timeout',
    'notified',
    'acknowledged',
    'outcome',
  ]);
  expect(timeline.map((e) => e.elapsedMinutes)).toEqual([0, 0, 5, 5, 7, 7]);
  for (const event of timeline)
    expect(Date.parse(event.timestamp)).toBe(
      Date.parse(input.incidentTime) + event.elapsedMinutes * 60000,
    );
  expect(timeline.at(-1).timestamp).toBe('2027-01-01T00:05:00.000Z');
});

it('is repeatable, respects policy order and leaves inputs unchanged', () => {
  const input = fixture([null, 2], [{ availability: 'on_leave' }]);
  input.responderSnapshot.reverse();
  input.scenario.reverse();
  const original = structuredClone(input);
  const result = simulate(input);
  expect(result.timeline[1]).toMatchObject({ type: 'skipped_on_leave', engineer: 'E0' });
  expect(simulate(input)).toEqual(result);
  expect(input).toEqual(original);
});
