import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;
const { default: app } = await import('../src/app.js');
const { default: Engineer } = await import('../src/models/Engineer.js');
const { default: Policy } = await import('../src/models/Policy.js');
const { default: Simulation } = await import('../src/models/Simulation.js');
const api = request(app);
const url = '/api/simulations';

async function verify() {
  async function summary() {
    return (await api.get('/api/dashboard/summary').expect(200)).body.data;
  }
  const empty = await summary();
  assert.equal(empty.simulations.total, 0);
  assert.equal(empty.simulations.averageAcknowledgementMinutes, null);
  const people = await Engineer.create(
    ['Sam', 'Lee'].map((name) => ({
      name,
      email: name + '@example.org',
      role: 'Cloud Engineer',
      is24x7: true,
    })),
  );
  const levels = people.map(({ _id }, i) => ({
    engineerId: _id,
    channel: 'sms',
    timeoutMinutes: i ? 3 : 5,
  }));
  const policy = await Policy.create({
    name: 'Payments',
    serviceName: 'API',
    severity: 'critical',
    targetMinutes: 10,
    escalationLevels: levels,
  });
  const reports = [];
  async function run(incidentName, delays, codes, overallRisk, minutes) {
    const scenario = people.slice(0, delays.length).map(({ id }, i) => ({
      engineer: id,
      ...(delays[i] === null
        ? { response: 'no_response' }
        : { response: 'acknowledge', delayMinutes: delays[i] }),
    }));
    const {
      body: { data },
    } = await api
      .post(url + '/run')
      .send({
        incidentName,
        incidentTime: '2026-12-20T23:58:00+05:30',
        policyId: policy.id,
        scenario,
      })
      .expect(201);
    assert.equal(data.riskAnalysisVersion, 1);
    assert.deepEqual(
      data.risks.map((r) => r.code),
      codes,
    );
    assert.equal(data.summary.riskAnalysisAvailable, true);
    assert.equal(data.summary.overallRisk, overallRisk);
    assert.equal(data.summary.riskCount, codes.length);
    assert.equal(data.acknowledgementMinutes, minutes);
    reports.push(data);
    console.log(
      incidentName,
      JSON.stringify({
        risks: data.risks,
        recommendations: data.recommendations,
        summary: data.summary,
      }),
    );
  }
  async function checkDetails() {
    for (const report of reports) {
      const { body } = await api.get(url + '/' + report._id).expect(200);
      assert.deepEqual(body.data, report);
    }
  }
  await run('A', [null, 3], ['PRIMARY_TIMEOUT'], 'medium', 8);
  await run('B', [0, null], [], 'none', 0);
  const initial = await summary();
  assert.deepEqual(initial.engineers, { total: 2, available: 2 });
  assert.deepEqual(initial.policies, { total: 1, active: 1 });
  assert.equal(initial.simulations.averageAcknowledgementMinutes, 4);
  policy.targetMinutes = 6;
  await policy.save();
  await checkDetails();
  await run(
    'C',
    [null, 3],
    ['TARGET_BREACH', 'TIMEOUT_BUDGET_EXCEEDED', 'PRIMARY_TIMEOUT'],
    'high',
    8,
  );
  await run(
    'D',
    [null, null],
    ['UNACKNOWLEDGED', 'CONSECUTIVE_TIMEOUTS', 'TIMEOUT_BUDGET_EXCEEDED', 'PRIMARY_TIMEOUT'],
    'critical',
    null,
  );
  await Engineer.updateMany({}, { $set: { availability: 'on_leave' } });
  await run(
    'E',
    [null, null],
    [
      'UNACKNOWLEDGED',
      'ALL_LEVELS_SKIPPED',
      'TIMEOUT_BUDGET_EXCEEDED',
      'PRIMARY_SKIPPED',
      'MULTIPLE_SKIPS',
    ],
    'critical',
    null,
  );
  await Policy.updateOne({ _id: policy._id }, { isActive: false });
  const inactive = await summary();
  assert.deepEqual(inactive.engineers, { total: 2, available: 0 });
  assert.deepEqual(inactive.policies, { total: 1, active: 0 });
  await Policy.deleteOne({ _id: policy._id });
  await Engineer.deleteMany({});
  await checkDetails();

  const legacy = await Simulation.findById(reports[1]._id).lean();
  delete legacy._id;
  delete legacy.riskAnalysisVersion;
  legacy.incidentName = 'Legacy';
  const { insertedId } = await Simulation.collection.insertOne(legacy);
  assert.deepEqual((await summary()).simulations, {
    total: 6,
    compliant: 3,
    breached: 1,
    unacknowledged: 2,
    averageAcknowledgementMinutes: 4,
    risk: { critical: 2, high: 1, medium: 1, low: 0, none: 1, notAnalyzed: 1 },
  });
  const {
    body: { data },
  } = await api.get(url + '/' + insertedId).expect(200);
  assert.equal(data.summary.riskBreakdown, null);
  assert.equal(data.summary.riskAnalysisAvailable, false);
  assert.deepEqual(data.risks, []);
  const {
    body: {
      data: { simulations },
    },
  } = await api.get(url).expect(200);
  assert.equal(simulations.length, 6);
  for (const row of simulations) {
    const report = reports.find((item) => item._id === row._id);
    if (!report) assert.equal(row._id, String(insertedId));
    assert.equal(row.riskAnalysisAvailable, Boolean(report));
    assert.equal(row.overallRisk, report?.summary.overallRisk ?? null);
    assert.equal(row.riskCount, report?.summary.riskCount ?? null);
    for (const key of [
      'timeline',
      'risks',
      'riskBreakdown',
      'recommendations',
      'riskAnalysisVersion',
    ])
      assert.ok(!(key in row));
  }
  console.log('History', JSON.stringify(simulations.find((row) => row.incidentName === 'A')));
  console.log('A-E, historical isolation, legacy and compact history passed');
}

const host = '127.0.0.1';
const probe = createServer().listen(0, host);
await once(probe, 'listening');
const { port } = probe.address();
await new Promise((resolve) => probe.close(resolve));
const directory = await mkdtemp(fileURLToPath(new URL('../../risk-mongo-', import.meta.url)));
const child = spawn('mongod', ['--bind_ip', host, '--port', String(port), '--dbpath', directory], {
  windowsHide: true,
  stdio: 'ignore',
});
const closed = new Promise((resolve) => child.once('close', resolve));
try {
  await once(child, 'spawn');
  await mongoose.connect(`mongodb://${host}:${port}/risk_test`, {
    serverSelectionTimeoutMS: 15000,
    autoCreate: false,
    autoIndex: false,
  });
  const status = await mongoose.connection.db.admin().serverStatus();
  assert.equal(status.pid, child.pid);
  await verify();
} finally {
  try {
    await mongoose.disconnect();
  } finally {
    if (child.pid && child.exitCode === null) child.kill();
    await closed;
    await rm(directory, { recursive: true, force: true, maxRetries: 5 });
  }
}
