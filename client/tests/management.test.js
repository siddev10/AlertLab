import { afterEach, expect, it, vi } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { api } from '@/api/client.js';
import { engineers, policies, publicError } from '@/api/management.js';
import { blankEngineer, engineerErrors, engineerPayload, shift } from '@/utils/engineer.js';
import {
  policyDraft,
  policyErrors,
  policyPayload,
  summarize,
  changeOrder,
  newLevel,
} from '@/utils/policy.js';
import { lastPage } from '@/hooks/useDirectory.js';
import { Results } from '@/components/ui/Directory.jsx';
import PolicySummary from '@/components/policies/PolicySummary.jsx';
import { Users } from 'lucide-react';

afterEach(() => vi.restoreAllMocks());
const responder = {
  ...blankEngineer,
  _id: 'a'.repeat(24),
  name: 'Taylor Lee',
  role: 'Cloud Engineer',
  email: 'lee@example.org',
  shiftStart: '09:00',
  shiftEnd: '18:00',
};
it('accepts regular shifts and normalizes a create request without metadata', () => {
  expect(engineerErrors(responder)).toEqual({});
  expect(shift(responder)).toBe('09:00–18:00');
  expect(engineerPayload({ ...responder, email: ' LEE@example.org ' })).toEqual({
    name: responder.name,
    email: responder.email,
    role: responder.role,
    availability: 'available',
    is24x7: false,
    shiftStart: '09:00',
    shiftEnd: '18:00',
  });
});
it('requires identity, role and both scheduled boundaries', () => {
  expect(Object.keys(engineerErrors(blankEngineer)).sort()).toEqual([
    'email',
    'name',
    'role',
    'shiftEnd',
    'shiftStart',
  ]);
});
it.each(['a@localhost', 'a..b@example.org', 'x y@example.org'])('rejects %s', (email) =>
  expect(engineerErrors({ ...responder, email }).email).toBeTruthy(),
);
it('allows overnight but not equal boundaries', () => {
  const night = { ...responder, shiftStart: '22:00', shiftEnd: '06:00' };
  expect(engineerErrors(night)).toEqual({});
  expect(shift(night)).toContain('Overnight');
  expect(engineerErrors({ ...night, shiftEnd: '22:00' }).shiftEnd).toBeTruthy();
});
it('switches coverage both ways without conflicting times', () => {
  const allDay = engineerPayload({ ...responder, is24x7: true });
  expect(engineerErrors(allDay)).toEqual({});
  expect(shift(allDay)).toBe('24×7');
  expect(engineerPayload(allDay, responder)).toEqual({ is24x7: true });
  expect(engineerPayload(responder, allDay)).toEqual({
    is24x7: false,
    shiftStart: '09:00',
    shiftEnd: '18:00',
  });
});
it('only sends changed fields', () =>
  expect(engineerPayload({ ...responder, name: ' Kai ' }, responder)).toEqual({ name: 'Kai' }));
it.each([
  [409, 'engineer', 'email is already in use'],
  [409, 'deleteEngineer', 'Remove the engineer'],
  [404, 'policy', 'no longer exists'],
  [503, 'engineer', 'Database unavailable'],
  [500, 'policy', 'Request failed'],
])('maps %i for %s without exposing raw messages', (status, op, text) => {
  const result = publicError({ response: { status, data: { message: 'private details' } } }, op);
  expect(result).toContain(text);
  expect(result).not.toContain('private');
});
it.each([
  [3, 2, 2],
  [1, 0, 1],
  [2, 4, 2],
])('keeps page %i within %i pages after deletion', (page, total, expected) =>
  expect(lastPage(page, total)).toBe(expected),
);
function draft(count = 1) {
  return {
    ...policyDraft(),
    name: 'API paging',
    serviceName: 'Gateway',
    escalationLevels: Array.from({ length: count }, (_, key) => {
      const engineerId = (key + 10).toString(16).padStart(24, '0');
      return { ...newLevel(key), engineerId, engineer: { ...responder, _id: engineerId } };
    }),
  };
}
it.each([1, 3, 10])('accepts %i levels', (n) => expect(policyErrors(draft(n))).toEqual({}));
it.each([0, 11])('rejects %i levels', (n) => expect(policyErrors(draft(n)).levels).toBeTruthy());
it('blocks duplicate ids regardless of case', () => {
  const form = draft(2);
  form.escalationLevels[1].engineerId = form.escalationLevels[0].engineerId.toUpperCase();
  expect(policyErrors(form).engineer1).toBeTruthy();
});
it('requires a resolved responder', () => {
  const form = draft();
  form.escalationLevels[0].engineer = null;
  expect(policyErrors(form).engineer0).toBeTruthy();
});
it.each(['', 0, -1, '1.2', '1e1', 1441])('rejects invalid target %s', (targetMinutes) =>
  expect(policyErrors({ ...draft(), targetMinutes }).targetMinutes).toBeTruthy(),
);
it.each(['', 0, -1, 1.5, 121])('rejects invalid timeout %s', (value) => {
  const form = draft();
  form.escalationLevels[0].timeoutMinutes = value;
  expect(policyErrors(form).timeout0).toBeTruthy();
});
it('moves the entire assignment, removes a level and protects the last one', () => {
  const levels = draft(3).escalationLevels;
  const [a, b, c] = levels;
  const reordered = changeOrder(levels, 2, 0);
  expect(reordered).toEqual([c, a, b]);
  expect(changeOrder(reordered, 1, null)).toEqual([c, b]);
  expect(changeOrder([a], 0, null)).toEqual([a]);
  expect(levels).toEqual([a, b, c]);
});
it('round-trips an edited policy and sends only ordered writable fields', async () => {
  const stored = { ...draft(2), _id: 'f'.repeat(24), isActive: false, __v: 2 };
  stored.escalationLevels[1].channel = 'sms';
  const form = policyDraft(stored);
  form.escalationLevels = changeOrder(form.escalationLevels, 1, 0);
  const request = vi
    .spyOn(api, 'request')
    .mockResolvedValue({ data: { success: true, data: stored } });
  await policies.save(stored._id, policyPayload(form));
  expect(request).toHaveBeenCalledWith({
    method: 'patch',
    url: '/policies/' + stored._id,
    data: {
      name: 'API paging',
      serviceName: 'Gateway',
      severity: 'high',
      targetMinutes: 15,
      isActive: false,
      escalationLevels: [
        { engineerId: stored.escalationLevels[1].engineerId, channel: 'sms', timeoutMinutes: 5 },
        { engineerId: stored.escalationLevels[0].engineerId, channel: 'slack', timeoutMinutes: 5 },
      ],
    },
  });
});
it('shows missing backup and unavailable primary without blocking save', () => {
  const form = draft();
  form.escalationLevels[0].engineer.availability = 'on_leave';
  const html = render(h(PolicySummary, { form }));
  expect(html).toContain('no backup');
  expect(html).toContain('primary responder');
  expect(html).toContain('No selected responder');
  expect(policyErrors(form)).toEqual({});
});
it('adds timeouts, warns strictly over target and counts statuses independently', () => {
  const form = draft(3);
  expect(summarize(form)).toMatchObject({ total: 15, warnings: [] });
  form.escalationLevels[2].timeoutMinutes = '6';
  for (const level of form.escalationLevels.slice(1)) level.engineer.availability = 'unavailable';
  expect(summarize(form)).toMatchObject({
    available: 1,
    unavailable: 2,
    total: 16,
    warnings: [expect.stringContaining('exceeds'), expect.stringContaining('Multiple')],
  });
  expect(policyErrors(form)).toEqual({});
});
it('passes search, filters, paging and cancellation through to the API', async () => {
  const pagination = { page: 2, limit: 5, total: 6, totalPages: 2 };
  const params = {
    page: 2,
    limit: 5,
    role: responder.role,
    availability: 'available',
    search: 'lee',
  };
  const signal = new globalThis.AbortController().signal;
  const spy = vi
    .spyOn(api, 'request')
    .mockResolvedValue({ data: { success: true, data: { engineers: [responder], pagination } } });
  expect(await engineers.list(params, signal)).toEqual({ rows: [responder], pagination });
  expect(spy).toHaveBeenCalledWith({ method: 'get', url: '/engineers', params, signal });
});
it('rejects failure envelopes instead of signalling a successful save', async () => {
  vi.spyOn(api, 'request').mockResolvedValue({ data: { success: false, message: 'internals' } });
  await expect(engineers.save(null, engineerPayload(responder))).rejects.toThrow(
    'Invalid response',
  );
});
it.each([
  [{ loading: true }, 'Loading data'],
  [{ failed: true }, 'Retry'],
  [{ failed: true, unavailable: true }, 'Database unavailable'],
  [{ query: {}, data: { rows: [], pagination: {} } }, 'Add engineer'],
  [{ query: { search: 'Lee' }, data: { rows: [], pagination: {} } }, 'No matches'],
])('renders picker feedback for %o', (directory, text) => {
  expect(
    render(h(Results, { directory, icon: Users, empty: 'Add engineer', noMatch: 'No matches' })),
  ).toContain(text);
});
