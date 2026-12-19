import { expect, it } from 'vitest';
import Engineer from '../src/models/Engineer.js';
import Policy from '../src/models/Policy.js';
import Simulation from '../src/models/Simulation.js';

function fixture(fields = {}) {
  const engineer = new Engineer({
    name: 'Asha',
    email: 'asha@example.org',
    role: 'Site Reliability Engineer',
    is24x7: false,
    shiftStart: '22:00',
    shiftEnd: '06:00',
  });
  const policy = new Policy({
    name: 'API',
    serviceName: 'Orders',
    severity: 'high',
    targetMinutes: 10,
    escalationLevels: [{ engineerId: engineer._id, timeoutMinutes: 5, channel: 'sms' }],
  });
  const incidentTime = new Date('2026-01-01T18:00:00Z');
  const doc = new Simulation({
    incidentName: '  Outage  ',
    incidentTime,
    policyId: policy._id,
    policySnapshot: policy.toObject(),
    responderSnapshot: [{ engineer: engineer._id, ...engineer.toObject() }],
    scenario: [{ engineer: engineer._id, response: 'no_response' }],
    timeline: [{ type: 'opened', timestamp: incidentTime, elapsedMinutes: 0, description: 'Open' }],
    risks: [{ code: 'GAP', severity: 'high', message: 'No backup' }],
    recommendations: ['Add a backup'],
    outcome: 'unacknowledged',
    ...fields,
  });
  return { engineer, policy, doc };
}

it('retains historical configuration without resolving references', async () => {
  const { engineer, policy, doc } = fixture();
  engineer.name = 'Renamed';
  engineer.shiftStart = '21:00';
  policy.escalationLevels[0].timeoutMinutes = 8;
  const saved = Simulation.hydrate(doc.toObject());
  await saved.validate();
  expect(saved.policyId).toEqual(policy._id);
  expect(saved.policySnapshot.escalationLevels[0].engineerId).toEqual(engineer._id);
  expect(saved.incidentName).toBe('Outage');
  expect(saved.acknowledgementMinutes).toBeNull();
  expect(saved.responderSnapshot[0].name).toBe('Asha');
  expect(saved.responderSnapshot[0].shiftStart).toBe('22:00');
  expect(saved.policySnapshot.escalationLevels[0].timeoutMinutes).toBe(5);
  expect(Simulation.schema.indexes()).toEqual([]);
});

it.each([
  ['compliant', 0],
  ['breached', 11.5],
])('allows %s with a finite delay', async (outcome, acknowledgementMinutes) => {
  const { doc } = fixture({ outcome, acknowledgementMinutes });
  doc.scenario[0].response = 'acknowledge';
  doc.scenario[0].delayMinutes = acknowledgementMinutes;
  await doc.validate();
});

it.each([
  { incidentName: ' ' },
  { incidentName: 'x'.repeat(151) },
  { incidentTime: 'invalid' },
  { policyId: null },
  { policySnapshot: undefined },
  { responderSnapshot: [] },
  { outcome: 'unknown' },
  { outcome: 'compliant' },
  { outcome: 'breached' },
  { outcome: 'compliant', acknowledgementMinutes: -1 },
  { outcome: 'breached', acknowledgementMinutes: Infinity },
  { outcome: 'unacknowledged', acknowledgementMinutes: 0 },
])('rejects invalid incident or outcome %o', async (fields) => {
  const field =
    'acknowledgementMinutes' in fields || ['compliant', 'breached'].includes(fields.outcome)
      ? 'acknowledgementMinutes'
      : Object.keys(fields)[0];
  await expect(fixture(fields).doc.validate()).rejects.toHaveProperty(['errors', field]);
});

it.each([
  { response: 'acknowledge' },
  { response: 'acknowledge', delayMinutes: -1 },
  { response: 'acknowledge', delayMinutes: Infinity },
  { response: 'no_response', delayMinutes: 0 },
  { response: 'other' },
])('rejects inconsistent response %o', async (fields) => {
  const { doc } = fixture();
  doc.scenario[0].set(fields);
  await expect(doc.validate()).rejects.toThrow();
});

it('rejects missing or unrelated responders', async () => {
  const { doc } = fixture();
  doc.responderSnapshot[0].engineer = new Engineer()._id;
  await expect(doc.validate()).rejects.toHaveProperty('errors.responderSnapshot');
});

it('validates embedded timestamps, elapsed time and risk details', async () => {
  const { doc } = fixture();
  doc.timeline[0].elapsedMinutes = -1;
  doc.timeline[0].timestamp = null;
  doc.risks[0].message = ' ';
  const error = await doc.validate().catch((err) => err);
  expect(Object.keys(error.errors)).toEqual(
    expect.arrayContaining([
      'timeline.0.elapsedMinutes',
      'timeline.0.timestamp',
      'risks.0.message',
    ]),
  );
});

it('requires exactly one scenario response per policy engineer', async () => {
  const { doc } = fixture();
  doc.scenario[0].engineer = new Engineer()._id;
  await expect(doc.validate()).rejects.toHaveProperty('errors.scenario');
  doc.scenario = [];
  await expect(doc.validate()).rejects.toHaveProperty('errors.scenario');
});
