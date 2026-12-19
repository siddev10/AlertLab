import { Types } from 'mongoose';
import { expect, it } from 'vitest';
import Policy from '../src/models/Policy.js';

function level(overrides = {}) {
  return { engineerId: new Types.ObjectId(), timeoutMinutes: 1, channel: 'email', ...overrides };
}

function policy(overrides = {}) {
  return new Policy({
    name: '  API  ',
    serviceName: ' A ',
    severity: 'critical',
    targetMinutes: 1,
    escalationLevels: [level()],
    ...overrides,
  });
}

it('preserves level order, trims names and defaults to active', async () => {
  const escalationLevels = Array.from({ length: 10 }, () => level({ timeoutMinutes: 120 }));
  const doc = policy({ escalationLevels, targetMinutes: 1440 });
  await doc.validate();
  expect(doc.isActive).toBe(true);
  expect(doc.name).toBe('API');
  expect(doc.serviceName).toBe('A');
  expect(doc.escalationLevels.map((entry) => entry.engineerId)).toEqual(
    escalationLevels.map((entry) => entry.engineerId),
  );
});

it('accepts a single level and maximum length names', async () => {
  await policy({ name: 'a'.repeat(100), serviceName: 'b'.repeat(100) }).validate();
});

it.each([
  { name: 'ab' },
  { name: 'a'.repeat(101) },
  { serviceName: ' ' },
  { serviceName: 'a'.repeat(101) },
  { severity: 'unknown' },
  { targetMinutes: 0 },
  { targetMinutes: 1.5 },
  { targetMinutes: 1441 },
  { escalationLevels: [] },
  { escalationLevels: Array.from({ length: 11 }, () => level()) },
])('rejects invalid policy fields', async (fields) => {
  await expect(policy(fields).validate()).rejects.toHaveProperty(
    'errors.' + Object.keys(fields)[0],
  );
});

it.each([
  { engineerId: undefined },
  { engineerId: 'invalid' },
  { channel: 'unknown' },
  { timeoutMinutes: -1 },
  { timeoutMinutes: 0 },
  { timeoutMinutes: 1.5 },
  { timeoutMinutes: 121 },
])('rejects invalid level %o', async (fields) => {
  const doc = policy({ escalationLevels: [level(fields)] });
  const path = 'escalationLevels.0.' + Object.keys(fields)[0];
  await expect(doc.validate()).rejects.toHaveProperty(['errors', path]);
});

it('rejects distinct ObjectId instances with the same value', async () => {
  const first = level();
  const second = level({ engineerId: new Types.ObjectId(first.engineerId.toString()) });
  const doc = policy({ escalationLevels: [first, second] });
  await expect(doc.validate()).rejects.toHaveProperty('errors.escalationLevels');
});
