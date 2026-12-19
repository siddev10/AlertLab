import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import Engineer from '../src/models/Engineer.js';
import Policy from '../src/models/Policy.js';
import Simulation from '../src/models/Simulation.js';

const url = '/api/engineers';
const shift = { shiftStart: '22:00', shiftEnd: '06:00' };
const input = {
  name: '  Sam Lee ',
  email: ' Sam@Example.com ',
  role: 'Cloud Engineer',
  ...shift,
};
let engineer;
let path;
let state;
let save;
let query;

beforeEach(() => {
  engineer = new Engineer(input);
  path = url + '/' + engineer.id;
  state = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  save = vi.spyOn(Engineer.prototype, 'save');
  save.mockImplementation(async function () {
    await this.validate();
    return this;
  });
  vi.spyOn(Engineer, 'findById').mockResolvedValue(engineer);
  vi.spyOn(Engineer, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
  vi.spyOn(Policy, 'exists').mockResolvedValue(null);
  query = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([engineer]),
  };
  vi.spyOn(Engineer, 'find').mockReturnValue(query);
  vi.spyOn(Engineer, 'countDocuments').mockResolvedValue(1);
});

afterEach(() => vi.restoreAllMocks());

async function failure(operation, status) {
  const { body } = await operation.expect(status);
  expect(body).toEqual({ success: false, message: expect.any(String) });
  expect(body.message).not.toContain('private-marker');
  return body.message;
}

it('creates an overnight engineer with normalized fields and defaults', async () => {
  const { body } = await request(app).post(url).send(input).expect(201);
  expect(save).toHaveBeenCalledOnce();
  expect(body).toMatchObject({
    success: true,
    message: expect.any(String),
    data: {
      _id: expect.any(String),
      name: 'Sam Lee',
      email: 'sam@example.com',
      availability: 'available',
      is24x7: false,
      ...shift,
    },
  });
});

it('discards times when creating continuous coverage', async () => {
  const payload = { ...input, is24x7: true };
  const { body } = await request(app).post(url).send(payload).expect(201);
  expect(body.data.shiftStart).toBeUndefined();
  expect(body.data.shiftEnd).toBeUndefined();
});

const invalidCreates = [
  { name: ' a ' },
  { name: 'a'.repeat(81) },
  { email: 'bad' },
  { role: 'admin' },
  { availability: 'busy' },
  { is24x7: 'true' },
  { shiftStart: '24:00' },
  { shiftEnd: '6:00' },
  { shiftEnd: undefined },
  { shiftStart: shift.shiftEnd },
  { name: { $ne: null } },
  { _id: 'ignored' },
  { createdAt: '2026-01-01' },
  { $set: {} },
];

it.each(invalidCreates)('rejects invalid creation %#', async (fields) => {
  await failure(
    request(app)
      .post(url)
      .send({ ...input, ...fields }),
    400,
  );
  expect(save).not.toHaveBeenCalled();
});

it('reads by id and edits only submitted fields', async () => {
  const { body } = await request(app).get(path).expect(200);
  expect(body.data._id).toBe(engineer.id);
  expect(Engineer.findById).toHaveBeenCalledWith(engineer.id);
  const changes = { email: ' NEW@example.com ', availability: 'on_leave' };
  const result = await request(app).patch(path).send(changes).expect(200);
  expect(result.body.data).toMatchObject({
    ...shift,
    email: 'new@example.com',
    availability: 'on_leave',
  });
  expect(save).toHaveBeenCalledOnce();
});

const invalidChanges = [{}, { __v: 2 }, { $unset: {} }, { shiftStart: shift.shiftEnd }];

it.each(invalidChanges)('rejects invalid merged update %#', async (changes) => {
  await failure(request(app).patch(path).send(changes), 400);
  expect(save).not.toHaveBeenCalled();
});

it('clears shifts and requires both times to resume a schedule', async () => {
  await request(app).patch(path).send({ is24x7: true }).expect(200);
  expect(engineer.shiftStart).toBeUndefined();
  expect(engineer.shiftEnd).toBeUndefined();
  const incomplete = { is24x7: false, shiftStart: '10:00' };
  await failure(request(app).patch(path).send(incomplete), 400);
  await request(app)
    .patch(path)
    .send({ is24x7: false, ...shift })
    .expect(200);
  expect(engineer).toMatchObject(shift);
  expect(save).toHaveBeenCalledTimes(2);
});

it('lists newest first with default pagination', async () => {
  const { body } = await request(app).get(url).expect(200);
  expect(Engineer.find).toHaveBeenCalledWith({});
  expect(query.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
  expect(query.skip).toHaveBeenCalledWith(0);
  expect(query.limit).toHaveBeenCalledWith(10);
  expect(body.data.engineers[0]._id).toBe(engineer.id);
  expect(body.data.pagination).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
});

it('shares literal search and filters between count and an empty page', async () => {
  query.limit.mockResolvedValue([]);
  Engineer.countDocuments.mockResolvedValue(0);
  const filters = { role: input.role, availability: 'available' };
  const params = { ...filters, search: 'a.*[', page: 3, limit: 100 };
  const { body } = await request(app).get(url).query(params).expect(200);
  const [filter] = Engineer.find.mock.calls[0];
  expect(Engineer.countDocuments).toHaveBeenCalledWith(filter);
  expect(filter).toEqual({
    ...filters,
    $or: [{ name: /a\.\*\[/i }, { email: /a\.\*\[/i }],
  });
  expect(query.skip).toHaveBeenCalledWith(200);
  expect(query.limit).toHaveBeenCalledWith(100);
  expect(body.data).toEqual({
    engineers: [],
    pagination: { page: 3, limit: 100, total: 0, totalPages: 0 },
  });
});

const invalidQueries = [
  'role=admin',
  'availability=busy',
  'page=0',
  'page=1.5',
  'page=9007199254740991',
  'limit=101',
  'limit=1&limit=2',
  'search[$ne]=x',
  '$where=x',
  'search=' + 'x'.repeat(101),
];

it.each(invalidQueries)('rejects invalid query %s', async (queryString) => {
  await failure(request(app).get(url + '?' + queryString), 400);
  expect(Engineer.find).not.toHaveBeenCalled();
  expect(Engineer.countDocuments).not.toHaveBeenCalled();
});

it('rejects invalid ids before lookup', async () => {
  await failure(request(app).get(url + '/' + 'z'.repeat(24)), 400);
  await failure(
    request(app)
      .patch(url + '/123')
      .send(input),
    400,
  );
  await failure(request(app).delete(url + '/123'), 400);
  expect(Engineer.findById).not.toHaveBeenCalled();
  expect(Engineer.deleteOne).not.toHaveBeenCalled();
});

it('reports absent records and concurrent deletion', async () => {
  Engineer.findById.mockResolvedValue(null);
  await failure(request(app).get(path), 404);
  await failure(request(app).patch(path).send(input), 404);
  Engineer.findById.mockResolvedValue(engineer);
  Engineer.deleteOne.mockResolvedValue({ deletedCount: 0 });
  await failure(request(app).delete(path), 404);
});

it('blocks deletion for any policy, including inactive ones', async () => {
  Policy.exists.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
  await failure(request(app).delete(path), 409);
  expect(Policy.exists).toHaveBeenCalledWith({
    'escalationLevels.engineerId': engineer.id,
  });
  expect(Engineer.deleteOne).not.toHaveBeenCalled();
});

it('deletes only the engineer and leaves historical snapshots alone', async () => {
  const update = vi.spyOn(Simulation, 'updateMany').mockResolvedValue({});
  const remove = vi.spyOn(Simulation, 'deleteMany').mockResolvedValue({});
  await request(app).patch(path).send({ name: 'Alex' }).expect(200);
  const { body } = await request(app).delete(path).expect(200);
  expect(body.data).toEqual({ _id: engineer.id });
  expect(Engineer.deleteOne).toHaveBeenCalledWith({ _id: engineer.id });
  expect(update).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it('sanitizes both duplicate writes', async () => {
  save.mockRejectedValue(Object.assign(new Error('private-marker'), { code: 11000 }));
  await failure(request(app).post(url).send(input), 409);
  await failure(request(app).patch(path).send(input), 409);
});

it('guards database access and preserves process health', async () => {
  state.mockReturnValue(0);
  await failure(request(app).get(path), 503);
  await failure(request(app).post(url).send(input), 503);
  expect(Engineer.findById).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  await request(app).get('/api/health').expect(200);
});

it('handles network loss and ignores untrusted error statuses', async () => {
  const networkError = new mongoose.mongo.MongoNetworkError('private-marker');
  Engineer.findById.mockRejectedValueOnce(networkError);
  await failure(request(app).get(path), 503);
  const error = Object.assign(new Error('private-marker'), { status: 409 });
  Engineer.findById.mockRejectedValueOnce(error);
  expect(await failure(request(app).get(path), 500)).toBe('Internal server error');
});
