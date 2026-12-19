import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import Engineer from '../src/models/Engineer.js';
import Policy from '../src/models/Policy.js';
import Simulation from '../src/models/Simulation.js';

const url = '/api/policies';
const first = 'abcdef123456789012345678';
const second = '123456789012345678abcdef';
const primary = { engineerId: first, timeoutMinutes: 5, channel: 'slack' };
const backup = { engineerId: second, timeoutMinutes: 3, channel: 'phone' };
const input = {
  name: 'Payment Response',
  serviceName: 'Payment Gateway',
  severity: 'critical',
  targetMinutes: 10,
  escalationLevels: [primary],
};
const engineers = [
  {
    _id: new mongoose.Types.ObjectId(second),
    name: 'Lee',
    role: 'Cloud Engineer',
    availability: 'on_leave',
  },
  {
    _id: new mongoose.Types.ObjectId(first),
    name: 'Sam',
    role: 'Backend Engineer',
    availability: 'unavailable',
  },
];
let policy;
let path;
let state;
let insert;
let update;
let find;
let display;

beforeEach(() => {
  policy = new Policy({ ...input, escalationLevels: [primary, backup] }).toObject();
  path = url + '/' + policy._id;
  state = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  // Mock below Mongoose so casting, validation, projections and updates still run.
  insert = vi.spyOn(Policy.collection, 'insertOne').mockResolvedValue({ acknowledged: true });
  update = vi.spyOn(Policy.collection, 'updateOne').mockResolvedValue({ matchedCount: 1 });
  vi.spyOn(Policy.collection, 'findOne').mockImplementation(async () => ({ ...policy }));
  find = vi.spyOn(Policy.collection, 'find').mockReturnValue({ toArray: async () => [policy] });
  vi.spyOn(Policy.collection, 'countDocuments').mockResolvedValue(1);
  vi.spyOn(Policy.collection, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
  display = vi
    .spyOn(Engineer.collection, 'find')
    .mockReturnValue({ toArray: async () => engineers });
  vi.spyOn(Engineer, 'countDocuments').mockImplementation(
    async ({ _id }) =>
      engineers.filter((engineer) => _id.$in.includes(String(engineer._id))).length,
  );
  vi.spyOn(Engineer, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
});

afterEach(() => vi.restoreAllMocks());

async function failure(operation, status, message = 'Invalid policy request') {
  const { body } = await operation.expect(status);
  expect(body).toEqual({ success: false, message });
}

it('creates a trimmed one-level policy with active default', async () => {
  const { body } = await request(app)
    .post(url)
    .send({ ...input, name: ' Payment Response ' })
    .expect(201);
  expect(body).toMatchObject({
    success: true,
    message: 'Policy created',
    data: { ...input, isActive: true, _id: expect.any(String) },
  });
  expect(insert).toHaveBeenCalledOnce();
  expect(Engineer.countDocuments).toHaveBeenCalledWith({ _id: { $in: [first] } });
});

it('accepts unavailable and on-leave engineers in order despite exceeding the target', async () => {
  const values = {
    ...input,
    escalationLevels: [primary, backup],
    targetMinutes: 1,
    isActive: false,
  };
  const { body } = await request(app).post(url).send(values).expect(201);
  expect(body.data).toMatchObject(values);
  expect(Engineer.countDocuments).toHaveBeenCalledOnce();
  expect(Engineer.countDocuments).toHaveBeenCalledWith({ _id: { $in: [first, second] } });
  expect(display).not.toHaveBeenCalled();
});

const duplicates = [primary, { ...backup, engineerId: first.toUpperCase() }];
const invalidLevels = [
  { engineerId: 'invalid' },
  { engineerId: undefined },
  { timeoutMinutes: 0 },
  { timeoutMinutes: 121 },
  { timeoutMinutes: 1.5 },
  { timeoutMinutes: '1' },
  { channel: 'pager' },
  { engineer: {} },
  { _id: first },
];

it.each([
  { name: undefined },
  { name: ' ab ' },
  { name: 'a'.repeat(101) },
  { serviceName: undefined },
  { serviceName: ' ' },
  { serviceName: 'a'.repeat(101) },
  { severity: 'urgent' },
  { targetMinutes: 0 },
  { targetMinutes: 1441 },
  { targetMinutes: 1.1 },
  { isActive: 'false' },
  { extra: true },
  { $set: {} },
  { escalationLevels: undefined },
  { escalationLevels: [] },
  { escalationLevels: duplicates },
  {
    escalationLevels: Array.from({ length: 11 }, () => ({
      ...primary,
      engineerId: new mongoose.Types.ObjectId().toString(),
    })),
  },
  ...invalidLevels.map((fields) => ({ escalationLevels: [{ ...primary, ...fields }] })),
])('rejects invalid creation %# before database access', async (changes) => {
  await failure(
    request(app)
      .post(url)
      .send({ ...input, ...changes }),
    400,
  );
  expect(Engineer.countDocuments).not.toHaveBeenCalled();
  expect(insert).not.toHaveBeenCalled();
});

it('rejects a missing engineer anywhere in the batch on create and replacement', async () => {
  const escalationLevels = [primary, { ...backup, engineerId: 'a'.repeat(24) }];
  const message = 'One or more referenced engineers do not exist';
  await failure(
    request(app)
      .post(url)
      .send({ ...input, escalationLevels }),
    400,
    message,
  );
  await failure(request(app).patch(path).send({ escalationLevels }), 400, message);
  expect(insert).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it('lists newest first with a single projected engineer query across the page', async () => {
  const other = new Policy(input).toObject();
  find.mockReturnValue({ toArray: async () => [policy, other] });
  Policy.collection.countDocuments.mockResolvedValue(2);
  const { body } = await request(app).get(url).expect(200);
  expect(find.mock.calls[0][0]).toEqual({});
  expect(find.mock.calls[0][1]).toMatchObject({
    sort: { createdAt: -1, _id: -1 },
    skip: 0,
    limit: 10,
  });
  expect(body.data.pagination).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
  expect(body.data.policies).toHaveLength(2);
  expect(body.data.policies[1].escalationLevels[0].engineer.name).toBe('Sam');
  expect(display).toHaveBeenCalledOnce();
  expect(display.mock.calls[0][0]._id.$in.map(String)).toEqual([first, second]);
  expect(display.mock.calls[0][1].projection).toEqual({ name: 1, role: 1, availability: 1 });
});

it.each(['true', 'false'])(
  'uses literal name/service search, severity and isActive=%s for page and count',
  async (isActive) => {
    const query = { search: 'Pay.*[', severity: 'high', isActive, page: 3, limit: 100 };
    find.mockReturnValue({ toArray: async () => [] });
    Policy.collection.countDocuments.mockResolvedValue(0);
    const { body } = await request(app).get(url).query(query).expect(200);
    const filter = {
      severity: 'high',
      isActive: isActive === 'true',
      $or: [{ name: /Pay\.\*\[/i }, { serviceName: /Pay\.\*\[/i }],
    };
    expect(find.mock.calls[0][0]).toEqual(filter);
    expect(Policy.collection.countDocuments.mock.calls[0][0]).toEqual(filter);
    expect(find.mock.calls[0][1]).toMatchObject({ skip: 200, limit: 100 });
    expect(body.data).toEqual({
      policies: [],
      pagination: { page: 3, limit: 100, total: 0, totalPages: 0 },
    });
    expect(display).not.toHaveBeenCalled();
  },
);

it.each([
  'isActive=1',
  'isActive=False',
  'isActive=',
  'isActive=true&isActive=false',
  'severity=urgent',
  'limit=101',
  'limit=0',
  'page=-1',
  'page=1.5',
  'page=9007199254740991',
  'page=1&page=2',
  'search[$ne]=x',
  'search=%00',
  'search=' + 'x'.repeat(101),
  '$where=x',
])('rejects invalid query %s', async (query) => {
  await failure(request(app).get(url + '?' + query), 400);
  expect(find).not.toHaveBeenCalled();
});

it('returns display details in policy order rather than query order', async () => {
  const { body } = await request(app).get(path).expect(200);
  expect(body.data._id).toBe(String(policy._id));
  expect(body.data.escalationLevels).toEqual([
    { ...primary, engineer: { ...engineers[1], _id: first } },
    { ...backup, engineer: { ...engineers[0], _id: second } },
  ]);
});

it('keeps the original id and position when an engineer is missing', async () => {
  display.mockReturnValue({ toArray: async () => [engineers[0]] });
  const { body } = await request(app).get(path).expect(200);
  expect(body.data.escalationLevels[0]).toEqual({ ...primary, engineer: null });
  expect(body.data.escalationLevels[1].engineer.name).toBe('Lee');
});

it('edits metadata without rechecking or rewriting existing levels', async () => {
  const changes = { name: 'New name', serviceName: 'Orders', severity: 'medium', targetMinutes: 2 };
  const { body } = await request(app).patch(path).send(changes).expect(200);
  expect(body.data).toMatchObject({
    ...changes,
    isActive: true,
    escalationLevels: [primary, backup],
  });
  expect(update.mock.calls[0][1].$set).not.toHaveProperty('escalationLevels');
  expect(Engineer.countDocuments).not.toHaveBeenCalled();
});

it.each([true, false])('switches active status to %s', async (isActive) => {
  policy.isActive = !isActive;
  const { body } = await request(app).patch(path).send({ isActive }).expect(200);
  expect(body.data.isActive).toBe(isActive);
});

it('validates a reordered replacement in one batch', async () => {
  const escalationLevels = [backup, primary];
  const { body } = await request(app).patch(path).send({ escalationLevels }).expect(200);
  expect(body.data.escalationLevels).toEqual(escalationLevels);
  expect(Engineer.countDocuments).toHaveBeenCalledOnce();
  expect(Engineer.countDocuments).toHaveBeenCalledWith({ _id: { $in: [second, first] } });
});

it.each([
  {},
  { __v: 1 },
  { createdAt: 'now' },
  { _id: first },
  { $unset: {} },
  { extra: true },
  { escalationLevels: duplicates },
  { escalationLevels: [] },
])('rejects invalid patch %#', async (changes) => {
  await failure(request(app).patch(path).send(changes), 400);
  expect(update).not.toHaveBeenCalled();
});

it('validates untouched fields in the merged policy', async () => {
  policy.targetMinutes = 0;
  await failure(request(app).patch(path).send({ isActive: false }), 400);
  expect(update).not.toHaveBeenCalled();
});

it('rejects malformed ids before lookup or deletion', async () => {
  const invalid = url + '/not-an-id';
  await failure(request(app).get(invalid), 400);
  await failure(request(app).patch(invalid).send(input), 400);
  await failure(request(app).delete(invalid), 400);
  expect(Policy.collection.findOne).not.toHaveBeenCalled();
  expect(Policy.collection.deleteOne).not.toHaveBeenCalled();
});

it('reports missing policies for reads, updates and deletes', async () => {
  Policy.collection.findOne.mockResolvedValue(null);
  Policy.collection.deleteOne.mockResolvedValue({ deletedCount: 0 });
  await failure(request(app).get(path), 404, 'Policy not found');
  await failure(request(app).patch(path).send(input), 404, 'Policy not found');
  await failure(request(app).delete(path), 404, 'Policy not found');
});

it.each([
  ['DocumentNotFoundError', 404, 'Policy not found'],
  ['VersionError', 409, 'Policy changed; reload and retry'],
])('sanitizes a concurrent save failure: %s', async (name, status, message) => {
  update.mockRejectedValueOnce(Object.assign(new Error('private-marker'), { name }));
  await failure(request(app).patch(path).send({ name: 'New name' }), status, message);
});

it('updates and deletes only the policy without cascading to engineers or snapshots', async () => {
  const rewrite = vi.spyOn(Simulation.collection, 'updateMany').mockResolvedValue({});
  const remove = vi.spyOn(Simulation.collection, 'deleteMany').mockResolvedValue({});
  await request(app).patch(path).send({ name: 'New policy' }).expect(200);
  const { body } = await request(app).delete(path).expect(200);
  expect(body).toEqual({
    success: true,
    message: 'Policy deleted',
    data: { _id: String(policy._id) },
  });
  expect(Policy.collection.deleteOne.mock.calls[0][0]).toEqual({ _id: policy._id });
  expect(Engineer.deleteOne).not.toHaveBeenCalled();
  expect(rewrite).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it.each([true, false])(
  'protects engineers for isActive=%s until replacement or policy deletion',
  async (isActive) => {
    policy.isActive = isActive;
    vi.spyOn(Engineer, 'findById').mockImplementation(async (id) =>
      engineers.find((engineer) => String(engineer._id) === id),
    );
    const primaryPath = '/api/engineers/' + first;
    const backupPath = '/api/engineers/' + second;
    const conflict = 'Engineer is referenced by a policy';
    // Use the actual replacement and deletion issued by the policy service as the fixture state.
    vi.spyOn(Policy, 'exists').mockImplementation(async (filter) => {
      expect(Object.keys(filter)).toEqual(['escalationLevels.engineerId']);
      if (Policy.collection.deleteOne.mock.calls.length) return null;
      const levels = update.mock.calls[0]?.[1].$set.escalationLevels ?? policy.escalationLevels;
      return levels.some(
        (level) => String(level.engineerId) === filter['escalationLevels.engineerId'],
      )
        ? policy
        : null;
    });
    await failure(request(app).delete(primaryPath), 409, conflict);
    expect(Engineer.deleteOne).not.toHaveBeenCalled();
    await request(app)
      .patch(path)
      .send({ escalationLevels: [backup] })
      .expect(200);
    await request(app).delete(primaryPath).expect(200);
    await failure(request(app).delete(backupPath), 409, conflict);
    await request(app).delete(path).expect(200);
    await request(app).delete(backupPath).expect(200);
    expect(Engineer.deleteOne).toHaveBeenCalledTimes(2);
  },
);

it('guards disconnected requests before any database operation', async () => {
  state.mockReturnValue(0);
  await failure(request(app).get(url), 503, 'Database unavailable');
  await failure(request(app).post(url).send(input), 503, 'Database unavailable');
  expect(find).not.toHaveBeenCalled();
  expect(Engineer.countDocuments).not.toHaveBeenCalled();
});

it('sanitizes network and unexpected database errors', async () => {
  Engineer.countDocuments.mockRejectedValueOnce(
    new mongoose.mongo.MongoNetworkError('private-marker'),
  );
  await failure(request(app).post(url).send(input), 503, 'Database unavailable');
  Policy.collection.findOne.mockRejectedValueOnce(
    Object.assign(new Error('private-marker'), { status: 409 }),
  );
  await failure(request(app).get(path), 500, 'Internal server error');
});
