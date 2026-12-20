import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import Engineer from '../src/models/Engineer.js';
import Policy from '../src/models/Policy.js';
import Simulation from '../src/models/Simulation.js';

const url = '/api/simulations';
const first = 'abcdef123456789012345678';
const second = '123456789012345678abcdef';
const policyId = '111111111111111111111111';
const primary = { engineer: first, response: 'no_response' };
const backup = { engineer: second, response: 'acknowledge', delayMinutes: 3 };
const input = {
  incidentName: '  Payments [API]  ',
  incidentTime: '2026-12-20T23:30:00+05:30',
  policyId,
  scenario: [backup, primary],
};
let policy;
let engineers;
let insert;
let lookup;
let state;
let saved;

beforeEach(() => {
  state = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  policy = new Policy({
    _id: policyId,
    name: 'Payments',
    serviceName: 'API',
    severity: 'critical',
    targetMinutes: 10,
    escalationLevels: [
      { engineerId: first, timeoutMinutes: 5, channel: 'sms' },
      { engineerId: second, timeoutMinutes: 3, channel: 'phone' },
    ],
  }).toObject();
  engineers = [second, first].map((_id, i) =>
    new Engineer({
      _id,
      name: i ? 'Sam' : 'Lee',
      role: 'Cloud Engineer',
      email: i ? 'sam@example.org' : 'lee@example.org',
      is24x7: false,
      shiftStart: '22:00',
      shiftEnd: '06:00',
    }).toObject(),
  );
  vi.spyOn(Policy.collection, 'findOne').mockImplementation(async () => policy);
  lookup = vi
    .spyOn(Engineer.collection, 'find')
    .mockReturnValue({ toArray: async () => engineers });
  saved = null;
  insert = vi.spyOn(Simulation.collection, 'insertOne').mockImplementation(async (doc) => {
    saved = doc;
    return { acknowledged: true };
  });
  vi.spyOn(Simulation.collection, 'findOne').mockImplementation(async () => saved);
});
afterEach(() => vi.restoreAllMocks());

function run(changes = {}) {
  return request(app)
    .post(url + '/run')
    .send({ ...input, ...changes });
}
async function failure(operation, status = 400, message = 'Invalid simulation request') {
  const { body } = await operation.expect(status);
  expect(body).toEqual({ success: false, message });
}

it('persists the complete report using one unordered lookup and no live joins on readback', async () => {
  const { body } = await run().expect(201);
  expect(body).toMatchObject({
    success: true,
    message: 'Simulation created',
    data: {
      incidentName: 'Payments [API]',
      incidentTime: '2026-12-20T18:00:00.000Z',
      policyId,
      scenario: input.scenario,
      riskAnalysisVersion: 1,
      risks: [
        {
          code: 'PRIMARY_TIMEOUT',
          severity: 'medium',
          message: 'The primary responder timed out after 5 minutes.',
        },
      ],
      recommendations: ['Review primary response coverage and the first timeout.'],
      outcome: 'compliant',
      acknowledgementMinutes: 8,
      summary: {
        policyName: 'Payments',
        serviceName: 'API',
        severity: 'critical',
        targetMinutes: 10,
        engineersNotified: 2,
        engineersSkipped: 0,
        timeouts: 1,
        levelsEvaluated: 2,
        elapsedMinutes: 8,
        acknowledgingEngineer: { engineer: second, name: 'Lee' },
        targetDeltaMinutes: 2,
        riskAnalysisAvailable: true,
        overallRisk: 'medium',
        riskCount: 1,
        riskBreakdown: { critical: 0, high: 0, medium: 1, low: 0 },
      },
    },
  });
  expect(body.data.timeline[3]).toMatchObject({
    type: 'notified',
    engineer: second,
    engineerName: 'Lee',
    level: 2,
    channel: 'phone',
    elapsedMinutes: 5,
  });
  expect(body.data.responderSnapshot[0]).toMatchObject({
    engineer: first,
    name: 'Sam',
    availability: 'available',
    shiftStart: '22:00',
    shiftEnd: '06:00',
  });
  expect(insert).toHaveBeenCalledOnce();
  expect(saved).toMatchObject({
    riskAnalysisVersion: 1,
    risks: body.data.risks,
    recommendations: body.data.recommendations,
  });
  expect(saved.timeline[3]).not.toHaveProperty('level');
  expect(lookup.mock.calls[0][0]._id.$in.map(String)).toEqual([first, second]);
  policy.name = 'Edited';
  engineers[0].name = 'Renamed';
  policy = null;
  engineers = [];
  const report = await request(app)
    .get(url + '/' + body.data._id)
    .expect(200);
  expect(report.body).toEqual({ success: true, message: 'Simulation retrieved', data: body.data });
  expect(lookup).toHaveBeenCalledOnce();
  expect(Policy.collection.findOne).toHaveBeenCalledOnce();
});

it('distinguishes zero minutes from exhaustion and retains unvisited snapshots', async () => {
  const { body } = await run({
    scenario: [{ ...backup, engineer: first.toUpperCase(), delayMinutes: 0 }, backup],
  }).expect(201);
  expect(body.data.summary).toMatchObject({
    acknowledgementMinutes: 0,
    targetDeltaMinutes: 10,
    levelsEvaluated: 1,
    riskAnalysisAvailable: true,
    overallRisk: 'none',
    riskCount: 0,
    riskBreakdown: { critical: 0, high: 0, medium: 0, low: 0 },
  });
  expect(body.data.responderSnapshot).toHaveLength(2);
});

it('keeps unacknowledged summary fields null and counts skips and late responses', async () => {
  engineers[1].availability = 'on_leave';
  const { body } = await run({ scenario: [primary, { ...backup, delayMinutes: 1440 }] }).expect(
    201,
  );
  expect(body.data.summary).toMatchObject({
    outcome: 'unacknowledged',
    acknowledgementMinutes: null,
    elapsedMinutes: 3,
    acknowledgingEngineer: null,
    timeouts: 1,
    engineersSkipped: 1,
    engineersNotified: 1,
    levelsEvaluated: 2,
    targetDeltaMinutes: null,
  });
});

it('reports negative target margin for a breach', async () => {
  policy.targetMinutes = 6;
  const { body } = await run().expect(201);
  expect(body.data.summary).toMatchObject({ outcome: 'breached', targetDeltaMinutes: -2 });
});

it.each([
  { incidentName: undefined },
  { incidentName: '   ' },
  { incidentName: 'x'.repeat(151) },
  { incidentTime: '2026-12-20T23:30:00' },
  { incidentTime: '2026-02-29T12:00:00Z' },
  { incidentTime: 'bad' },
  { incidentTime: '2026-12-20T23:30:00+25:00' },
  { policyId: 'invalid' },
  { scenario: [] },
  { scenario: [primary, { ...backup, engineer: first.toUpperCase() }] },
  { scenario: [primary, { ...backup, engineer: 'unknown' }] },
  { scenario: [{ ...primary, delayMinutes: 0 }, backup] },
  { scenario: [primary, { ...backup, response: 'later' }] },
  { scenario: [primary, { ...backup, availability: 'available' }] },
  { targetMinutes: 25 },
  { policySnapshot: {} },
  ...[
    'risks',
    'recommendations',
    'riskAnalysisVersion',
    'riskCount',
    'overallRisk',
    'riskBreakdown',
    'riskAnalysisAvailable',
    'summary',
  ].map((key) => ({ [key]: 1 })),
  ...[-1, 0.1, 1441, '3', null, undefined].map((delayMinutes) => ({
    scenario: [primary, { ...backup, delayMinutes }],
  })),
])('rejects invalid input %o before fetching configuration', async (changes) => {
  await failure(run(changes));
  expect(Policy.collection.findOne).not.toHaveBeenCalled();
  expect(insert).not.toHaveBeenCalled();
});

it('rejects a non-finite JSON number', async () => {
  const raw = JSON.stringify(input).replace('"delayMinutes":3', '"delayMinutes":1e999');
  await failure(
    request(app)
      .post(url + '/run')
      .type('json')
      .send(raw),
  );
});

it.each([[primary], [primary, { ...backup, engineer: policyId }]])(
  'rejects incomplete or unrelated scenarios %o',
  async (...scenario) => {
    await failure(run({ scenario }), 400, 'Scenario must match policy engineers');
    expect(insert).not.toHaveBeenCalled();
  },
);

it('rejects absent and inactive policies before lookup', async () => {
  policy.isActive = false;
  await failure(run(), 409, 'Policy is inactive');
  policy = null;
  await failure(run(), 404, 'Policy not found');
  expect(lookup).not.toHaveBeenCalled();
});

it('rejects missing engineers and malformed stored configurations', async () => {
  engineers.pop();
  await failure(run(), 409, 'Incomplete policy configuration');
  policy.escalationLevels = [];
  await failure(run(), 409, 'Incomplete policy configuration');
  expect(insert).not.toHaveBeenCalled();
});

it('handles a disconnected database on all routes', async () => {
  state.mockReturnValue(0);
  for (const operation of [run(), request(app).get(url), request(app).get(url + '/' + first)]) {
    await failure(operation, 503, 'Database unavailable');
  }
});

it('sanitizes persistence errors and never claims success', async () => {
  insert
    .mockRejectedValueOnce(new Error('private'))
    .mockRejectedValueOnce(Object.assign(new Error('private'), { name: 'MongoNetworkError' }));
  await failure(run(), 500, 'Internal server error');
  await failure(run(), 503, 'Database unavailable');
});

it('distinguishes invalid IDs from missing reports', async () => {
  await failure(request(app).get(url + '/invalid'));
  await failure(request(app).get(url + '/' + first), 404, 'Simulation not found');
});

it.each(['outcome=resolved', 'policyId=x', 'page=0', 'limit=101', 'search=a&search=b', 'extra=1'])(
  'rejects filter %s',
  async (query) => {
    await failure(request(app).get(url + '?' + query));
  },
);

it('filters literal incident names, pages in stable order and returns only summary columns', async () => {
  await run().expect(201);
  const find = vi
    .spyOn(Simulation.collection, 'find')
    .mockReturnValue({ toArray: async () => [saved] });
  const count = vi.spyOn(Simulation.collection, 'countDocuments').mockResolvedValue(3);
  const { body } = await request(app)
    .get(url)
    .query({ search: '[api]', policyId, outcome: 'compliant', page: 2, limit: 2 })
    .expect(200);
  const [filter, options] = find.mock.calls[0];
  expect(filter.incidentName.test('Payments [API]')).toBe(true);
  expect(filter.incidentName.test('Payments API')).toBe(false);
  expect(String(filter.policyId)).toBe(policyId);
  expect(filter.outcome).toBe('compliant');
  expect(count.mock.calls[0][0]).toEqual(filter);
  expect(options).toMatchObject({ sort: { createdAt: -1, _id: -1 }, skip: 2, limit: 2 });
  expect(body).toMatchObject({
    success: true,
    message: 'Simulations retrieved',
    data: {
      simulations: [
        {
          policyName: 'Payments',
          acknowledgementMinutes: 8,
          riskAnalysisAvailable: true,
          overallRisk: 'medium',
          riskCount: 1,
        },
      ],
      pagination: { page: 2, limit: 2, total: 3, totalPages: 2 },
    },
  });
  expect(body.data.simulations[0]).not.toHaveProperty('timeline');
  expect(options.projection).toMatchObject({ 'risks.severity': 1, riskAnalysisVersion: 1 });
  for (const key of ['risks', 'recommendations', 'riskBreakdown', 'riskAnalysisVersion'])
    expect(body.data.simulations[0]).not.toHaveProperty(key);
  expect(body.data.simulations[0]).not.toHaveProperty('responderSnapshot');
});

it('defaults to page one with ten rows per page', async () => {
  vi.spyOn(Simulation.collection, 'find').mockReturnValue({ toArray: async () => [] });
  vi.spyOn(Simulation.collection, 'countDocuments').mockResolvedValue(0);
  const { body } = await request(app).get(url).expect(200);
  expect(body.data).toEqual({
    simulations: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  });
});

it.each([true, false])('preserves unversioned arrays, empty=%s', async (empty) => {
  await run().expect(201);
  delete saved.riskAnalysisVersion;
  if (empty) {
    saved.risks = [];
    saved.recommendations = [];
  }
  const {
    body: { data },
  } = await request(app)
    .get(url + '/' + saved._id)
    .expect(200);
  expect(data.risks).toEqual(saved.risks);
  expect(data.recommendations).toEqual(saved.recommendations);
  expect(data.summary).toMatchObject({
    riskAnalysisAvailable: false,
    overallRisk: null,
    riskCount: null,
    riskBreakdown: null,
  });
});

it.each([0, -1, 1.5])('rejects invalid analysis version %s', async (riskAnalysisVersion) => {
  await run().expect(201);
  await expect(new Simulation({ ...saved, riskAnalysisVersion }).validate()).rejects.toHaveProperty(
    'errors.riskAnalysisVersion',
  );
});
