import { expect, it } from 'vitest';
import Engineer from '../src/models/Engineer.js';

function engineer(overrides = {}) {
  return new Engineer({
    name: '  Asha  ',
    email: '  ASHA@Example.org ',
    role: 'Site Reliability Engineer',
    shiftStart: '09:00',
    shiftEnd: '18:00',
    ...overrides,
  });
}

it('normalizes identity and applies availability defaults', async () => {
  const doc = engineer();
  await doc.validate();
  expect(doc.name).toBe('Asha');
  expect(doc.email).toBe('asha@example.org');
  expect(doc.availability).toBe('available');
  expect(doc.is24x7).toBe(false);
  expect(Engineer.schema.indexes()).toContainEqual([
    { email: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});

it('requires both shift boundaries when is24x7 is omitted', async () => {
  const doc = engineer({ shiftStart: undefined, shiftEnd: undefined });
  expect(doc.is24x7).toBe(false);
  await expect(doc.validate()).rejects.toMatchObject({
    errors: { shiftStart: { kind: 'required' }, shiftEnd: { kind: 'required' } },
  });
});

it('validates shift times when is24x7 is omitted', async () => {
  await expect(engineer({ shiftStart: '24:00' }).validate()).rejects.toHaveProperty(
    'errors.shiftStart',
  );
});

it('allows explicit 24x7 coverage without shift boundaries', async () => {
  await engineer({ is24x7: true, shiftStart: undefined, shiftEnd: undefined }).validate();
});

it.each([
  'DevOps Engineer',
  'Site Reliability Engineer',
  'Cloud Engineer',
  'Backend Engineer',
  'Engineering Manager',
])('accepts the role %s', async (role) => {
  await engineer({ role }).validate();
});

it.each(['SRE', 'DevOps', 'Backend', 'Frontend', 'Manager'])(
  'rejects obsolete role %s',
  async (role) => {
    await expect(engineer({ role }).validate()).rejects.toHaveProperty('errors.role');
  },
);

it.each([undefined, ' ', 'X', 'x'.repeat(81)])('rejects invalid names', async (name) => {
  await expect(engineer({ name }).validate()).rejects.toHaveProperty('errors.name');
});

it.each(['ab', 'x'.repeat(80)])('accepts name boundaries', async (name) => {
  await engineer({ name }).validate();
});

it.each([{ email: 'invalid' }, { email: '' }, { role: 'unknown' }, { availability: 'unknown' }])(
  'rejects invalid identity or availability %o',
  async (fields) => {
    const field = Object.keys(fields)[0];
    await expect(engineer(fields).validate()).rejects.toHaveProperty('errors.' + field);
  },
);

it.each([
  [undefined, '18:00'],
  ['09:00', undefined],
  ['9:00', '18:00'],
  ['09:00', '24:00'],
  ['22:60', '06:00'],
  ['08:00', '08:00'],
])('rejects invalid scheduled shifts %s to %s', async (shiftStart, shiftEnd) => {
  await expect(engineer({ is24x7: false, shiftStart, shiftEnd }).validate()).rejects.toThrow();
});

it.each([
  ['00:00', '23:59'],
  ['22:00', '06:00'],
])('allows shifts from %s to %s', async (shiftStart, shiftEnd) => {
  await engineer({ is24x7: false, shiftStart, shiftEnd }).validate();
});
