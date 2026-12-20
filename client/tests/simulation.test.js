import { afterEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { History } from 'lucide-react';
import { api } from '@/api/client.js';
import { loadPolicy, policies, engineers } from '@/api/management.js';
import { runSimulation, runError, simulations } from '@/api/simulations.js';
import {
  incidentDraft,
  canRun,
  changedPolicy,
  simulationInput,
  presetResponses,
  matchResponses,
  onceWhilePending,
} from '@/utils/simulation.js';
import { Performance, Snapshot } from '@/pages/ReportPage.jsx';
import { HistoryTable, historyQuery } from '@/pages/HistoryPage.jsx';
import { Results } from '@/components/ui/Directory.jsx';
import Responders from '@/components/simulation/Responders.jsx';
import Timeline from '@/components/simulation/Timeline.jsx';
import RiskPanel from '@/components/simulation/RiskPanel.jsx';

afterEach(() => vi.restoreAllMocks());
const id = 'a'.repeat(24);
const people = ['First', 'Backup'].map((name, i) => ({
  name,
  engineer: String(i + 1).repeat(24),
  role: 'Cloud Engineer',
  availability: 'available',
  is24x7: true,
}));
const levels = people.map((engineer) => ({
  engineerId: engineer.engineer,
  engineer,
  channel: 'sms',
  timeoutMinutes: 4,
}));
const policy = {
  _id: id,
  name: 'Original policy',
  serviceName: 'API',
  severity: 'critical',
  targetMinutes: 10,
  isActive: true,
  escalationLevels: levels,
};
const incident = { incidentName: ' Test ', date: '2026-12-31', time: '23:59' };
const primary = people[0].engineer;
const backup = people[1].engineer;
const immediate = presetResponses(levels, 'immediate');
const input = simulationInput(incident, policy, immediate).payload;
const report = {
  policyId: id,
  policySnapshot: policy,
  responderSnapshot: people,
  scenario: input.scenario,
};
function render(component, props) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(component, props)));
}
it.each(['', '   ', 'a'.repeat(151)])('rejects invalid incident name %s', (incidentName) => {
  expect(
    simulationInput({ ...incident, incidentName }, policy, immediate).errors.incidentName,
  ).toBeTruthy();
});
it('accepts a trimmed 150-character name', () => {
  expect(
    simulationInput({ ...incident, incidentName: ' ' + 'x'.repeat(150) }, policy, immediate).payload
      .incidentName,
  ).toHaveLength(150);
});
it('uses IST at midnight across the year boundary regardless of system timezone', () => {
  const now = '2026-12-31T18:30:00Z';
  expect(incidentDraft(null, now)).toEqual({ incidentName: '', date: '2027-01-01', time: '00:00' });
  const draft = incidentDraft({ incidentTime: '2026-12-31T18:30:47Z', incidentName: 'Rerun' });
  expect(simulationInput(draft, policy, immediate).payload.incidentTime).toBe(
    '2027-01-01T00:00:47+05:30',
  );
});
it.each([{ time: '24:00' }, { date: '2026-02-29' }, { date: '' }, { time: '' }])(
  'rejects invalid occurrence %o',
  (fields) => {
    expect(simulationInput({ ...incident, ...fields }, policy, immediate).payload).toBeNull();
  },
);
it('serializes only contract fields and retains immediate responses', () => {
  expect(input).toEqual({
    incidentName: 'Test',
    incidentTime: '2026-12-31T23:59:00+05:30',
    policyId: id,
    scenario: people.map(({ engineer }) => ({
      engineer,
      response: 'acknowledge',
      delayMinutes: 0,
    })),
  });
});
it.each([-1, 0.5, '1.3', '', 1441])('rejects delay %s', (delayMinutes) => {
  expect(
    simulationInput(incident, policy, {
      ...immediate,
      [primary]: { response: 'acknowledge', delayMinutes },
    }).errors[primary],
  ).toBeTruthy();
});
it('allows late responses including the maximum and shows the escalation hint', () => {
  const responses = { ...immediate, [primary]: { response: 'acknowledge', delayMinutes: '1440' } };
  expect(simulationInput(incident, policy, responses).payload.scenario[0].delayMinutes).toBe(1440);
  expect(render(Responders, { levels, responses, preset: 'custom', errors: {} })).toContain(
    'Escalation will continue',
  );
});
it('omits delay for no response and gives the backup a short valid delay', () => {
  const responses = presetResponses(levels, 'primary');
  expect(simulationInput(incident, policy, responses).payload.scenario).toEqual([
    { engineer: primary, response: 'no_response' },
    { engineer: backup, response: 'acknowledge', delayMinutes: 1 },
  ]);
});
it('all-fail hides delays and omits them from the body', () => {
  const responses = presetResponses(levels, 'fail');
  expect(render(Responders, { levels, responses, errors: {} })).not.toContain('Delay (minutes)');
  expect(simulationInput(incident, policy, responses).payload.scenario).toEqual(
    people.map(({ engineer }) => ({ engineer, response: 'no_response' })),
  );
});
it.each([
  null,
  { ...policy, isActive: false },
  { ...policy, escalationLevels: [] },
  { ...policy, escalationLevels: [levels[0], levels[0]] },
  { ...policy, escalationLevels: [{ engineer: null }] },
])('blocks missing, inactive or incomplete policy %#', (value) => {
  expect(canRun(value)).toBe(false);
  expect(simulationInput(incident, value, immediate).payload).toBeNull();
});
it('loads current shifts for an active policy', async () => {
  vi.spyOn(policies, 'get').mockResolvedValue(globalThis.structuredClone(policy));
  vi.spyOn(engineers, 'get').mockResolvedValue({
    ...people[0],
    is24x7: false,
    shiftStart: '22:00',
    shiftEnd: '05:00',
  });
  const fresh = await loadPolicy(id);
  expect(canRun(fresh)).toBe(true);
  expect(fresh.escalationLevels[0].engineer.shiftStart).toBe('22:00');
  expect(changedPolicy(fresh, report)).toBe(true);
});
it('propagates a deleted policy without querying old engineers', async () => {
  vi.spyOn(policies, 'get').mockRejectedValue({ response: { status: 404 } });
  const get = vi.spyOn(engineers, 'get');
  await expect(loadPolicy(id)).rejects.toMatchObject({ response: { status: 404 } });
  expect(get).not.toHaveBeenCalled();
});
it('detects changes in order and target but ignores metadata', () => {
  expect(changedPolicy({ ...policy, updatedAt: 'later' }, report)).toBe(false);
  expect(changedPolicy({ ...policy, targetMinutes: 8 }, report)).toBe(true);
  expect(changedPolicy({ ...policy, escalationLevels: [...levels].reverse() }, report)).toBe(true);
});
it('retains settings by ID, drops removed entries and requires new responders', () => {
  const replacement = [levels[1], { ...levels[0], engineerId: 'new' }];
  const draft = matchResponses(replacement, immediate);
  expect(draft[backup]).toEqual(immediate[backup]);
  expect(draft).not.toHaveProperty(primary);
  expect(
    simulationInput(incident, { ...policy, escalationLevels: replacement }, draft).errors.new,
  ).toBeTruthy();
});
it('prevents duplicate submissions while pending and permits a retry', async () => {
  const call = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(id);
  const send = onceWhilePending(call);
  const first = send(input);
  const second = send(input);
  await expect(first).rejects.toThrow('offline');
  expect(await second).toBeUndefined();
  expect(call).toHaveBeenCalledTimes(1);
  expect(await send(input)).toBe(id);
});
it('uses only a saved 201 response ID', async () => {
  const post = vi
    .spyOn(api, 'post')
    .mockResolvedValue({ status: 201, data: { success: true, data: { _id: id } } });
  expect(await runSimulation(input)).toBe(id);
  expect(post).toHaveBeenCalledWith('/simulations/run', input);
  post.mockResolvedValue({ status: 200, data: { success: true, data: { _id: id } } });
  await expect(runSimulation(input)).rejects.toThrow();
});
it.each([
  [400, 'incident fields'],
  [404, 'no longer exists'],
  [409, 'inactive'],
  [503, 'Database unavailable'],
  [500, 'server'],
])('provides safe run feedback for %i', (status, phrase) => {
  expect(runError({ response: { status } })).toContain(phrase);
});

const analyzed = {
  riskAnalysisAvailable: true,
  riskBreakdown: { critical: 0, high: 0, medium: 0, low: 0 },
  overallRisk: 'none',
  riskCount: 0,
};
it.each([
  ['compliant', 0, 10, 0, '10 minutes within target'],
  ['compliant', 8, 2, 8, '2 minutes within target'],
  ['compliant', 10, 0, 10, 'Exactly at target'],
  ['breached', 13, -3, 13, '3 minutes beyond target'],
  ['unacknowledged', null, null, 0, 'No acknowledgement received'],
  ['unacknowledged', null, null, 15, 'No acknowledgement received'],
])(
  'renders %s acknowledgement %s with margin %s and elapsed %s',
  (outcome, ack, delta, elapsed, phrase) => {
    const markup = render(Performance, {
      summary: {
        ...analyzed,
        outcome,
        acknowledgementMinutes: ack,
        targetDeltaMinutes: delta,
        targetMinutes: 10,
        elapsedMinutes: elapsed,
      },
    });
    expect(markup).toContain(phrase);
    expect(markup).toContain(
      ack === null ? 'Elapsed · ' + elapsed + ' min' : 'Acknowledged · ' + ack + ' min',
    );
    expect(markup).not.toMatch(/NaN|Infinity/);
    if (ack === null) {
      expect(markup).toContain('Unacknowledged');
      expect(markup).not.toContain('Acknowledged ·');
    }
    if (ack === 8) expect(markup).toContain('width:80%');
    if (ack === 13) expect(markup).toContain('left:76.923');
  },
);
it('renders every stored event in order across midnight, including tied timestamps', () => {
  const types = ['incident_triggered', 'skipped_on_leave', 'notified', 'timeout', 'outcome'];
  const timeline = types.map((type, i) => ({
    type,
    description: 'evidence ' + i,
    elapsedMinutes: i < 3 ? 0 : 1,
    timestamp: i < 3 ? '2026-12-20T18:29:00Z' : '2026-12-20T18:30:00Z',
  }));
  const html = render(Timeline, { timeline, outcome: 'unacknowledged' });
  expect(html.match(/evidence \d/g)).toEqual(timeline.map((e) => e.description));
  for (const text of [
    'Responder skipped',
    'Response timeout',
    '20 Dec 2026, 23:59 IST',
    '21 Dec 2026, 00:00 IST',
    'Final result · Unacknowledged',
  ])
    expect(html).toContain(text);
});
it('distinguishes legacy analysis from zero findings', () => {
  const legacy = render(RiskPanel, { report: { summary: { riskAnalysisAvailable: false } } });
  expect(legacy).toContain('Risk analysis unavailable');
  expect(legacy).not.toContain('No findings');
  const current = render(RiskPanel, {
    report: { summary: analyzed, risks: [], recommendations: [] },
  });
  expect(current).toContain('No findings for this scenario');
});
it('shows critical findings and separate deduplicated advice from storage', () => {
  const html = render(RiskPanel, {
    report: {
      summary: {
        ...analyzed,
        overallRisk: 'critical',
        riskCount: 2,
        riskBreakdown: { ...analyzed.riskBreakdown, critical: 2 },
      },
      risks: ['UNACKNOWLEDGED', 'ALL_LEVELS_SKIPPED'].map((code) => ({
        code,
        severity: 'critical',
        message: 'Stored finding',
      })),
      recommendations: ['Review coverage.'],
    },
  });
  expect(html).toContain('Critical 2');
  expect(html).toContain('All levels skipped');
  expect(html.match(/Stored finding/g)).toHaveLength(2);
  expect(html.match(/Review coverage\./g)).toHaveLength(1);
});
it('uses historical shifts and settings even when snapshot arrays differ in order', () => {
  const html = render(Snapshot, {
    report: {
      ...report,
      responderSnapshot: [
        people[1],
        {
          ...people[0],
          name: 'Past engineer',
          availability: 'on_leave',
          is24x7: false,
          shiftStart: '21:00',
          shiftEnd: '06:00',
        },
      ],
    },
  });
  for (const text of [
    'Original policy',
    'Past engineer',
    'On leave',
    'Overnight',
    'Acknowledge after 0 minutes',
    'SMS',
    '4 min timeout',
  ])
    expect(html).toContain(text);
  expect(html.indexOf('Past engineer')).toBeLessThan(html.indexOf('Backup'));
});
it('sends search, outcome, policy and pagination to history, excluding UI metadata', async () => {
  const params = historyQuery(
    new globalThis.URLSearchParams(
      'search=+jobs+&outcome=breached&page=2&limit=5&policyName=Old&policyId=' + id,
    ),
  );
  expect(params).toEqual({ search: 'jobs', outcome: 'breached', policyId: id, page: 2, limit: 5 });
  const request = vi.spyOn(api, 'request').mockResolvedValue({
    data: { success: true, data: { simulations: [], pagination: { total: 7, totalPages: 2 } } },
  });
  const signal = new globalThis.AbortController().signal;
  const result = await simulations.list(params, signal);
  expect(request).toHaveBeenCalledWith({ method: 'get', url: '/simulations', params, signal });
  expect(result.pagination.totalPages).toBe(2);
});
it('normalizes invalid history filters and page bounds', () => {
  expect(
    historyQuery(new globalThis.URLSearchParams('limit=900&page=-1&policyId=bad&outcome=other')),
  ).toEqual({ page: 1, limit: 10 });
});
it.each([
  [{ failed: true }, 'Could not load records'],
  [{ failed: true, unavailable: true }, 'Database unavailable'],
  [{ query: { search: 'jobs' } }, 'No matching simulations'],
  [{ query: {} }, 'Empty history'],
])('renders history empty or failure state %#', (state, text) => {
  const directory = { ...state, data: { rows: [], pagination: {} } };
  expect(
    render(Results, {
      directory,
      icon: History,
      empty: 'Empty history',
      noMatch: 'No matching simulations',
    }),
  ).toContain(text);
});
it('links directly to reports and reruns, showing legacy risk and zero acknowledgement', () => {
  const row = {
    _id: id,
    incidentName: 'Legacy',
    severity: 'high',
    serviceName: 'Jobs',
    outcome: 'compliant',
    acknowledgementMinutes: 0,
    targetMinutes: 10,
    riskAnalysisAvailable: false,
    createdAt: '2026-12-01T18:30:00Z',
  };
  const html = render(HistoryTable, { rows: [row] });
  for (const text of [
    'href="/simulations/' + id + '"',
    'href="/simulate?from=' + id + '"',
    'Not analyzed',
    '>0 min<',
    '02 Dec 2026, 00:00',
  ])
    expect(html).toContain(text);
});
