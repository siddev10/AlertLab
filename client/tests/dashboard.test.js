import { afterEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { api } from '@/api/client.js';
import { health, readiness, history, summary } from '@/api/dashboard.js';
import { outcomes, risks, reportRisk } from '@/constants/status.js';
import { percentage, duration, formatDate, formatTime } from '@/utils/formatters.js';
import { connectionStatus } from '@/components/layout/AppLayout.jsx';
import { Details, RunTick } from '@/components/dashboard/AcknowledgementChart.jsx';
import RecentSimulations from '@/components/dashboard/RecentSimulations.jsx';
import Metrics from '@/components/dashboard/Metrics.jsx';
import RiskOverview from '@/components/dashboard/RiskOverview.jsx';

afterEach(() => {
  vi.restoreAllMocks();
});

const simulations = {
  total: 4,
  compliant: 2,
  breached: 1,
  unacknowledged: 1,
  averageAcknowledgementMinutes: 4,
  risk: { critical: 1, high: 1, medium: 0, low: 0, none: 1, notAnalyzed: 1 },
};
const data = {
  engineers: { total: 2, available: 1 },
  policies: { total: 1, active: 0 },
  simulations,
};

it('includes unacknowledged runs in target compliance', () => {
  const markup = renderToStaticMarkup(createElement(Metrics, { data }));
  expect(markup).toContain('50%');
  expect(markup).toContain('2 / 4 compliant');
});
it('does not conflate empty, zero and near-perfect rates', () => {
  expect(percentage(0, 0)).toBe('—');
  expect(percentage(0, 1)).toBe('0%');
  expect(percentage(1, 3)).toBe('33.3%');
  expect(percentage(9999, 10000)).toBe('>99.9%');
  expect(percentage(1, 1)).toBe('100%');
});
it.each([
  [0, '0 minutes'],
  [1, '1 minute'],
  [5.25, '5.3 minutes'],
  [null, 'Unacknowledged'],
])('formats %s acknowledgement minutes', (minutes, expected) => {
  expect(duration(minutes)).toBe(expected);
});
it('rolls UTC timestamps into the following IST day', () => {
  expect(formatDate('2026-12-31T18:30:00Z')).toBe('01 Jan 2027, 00:00');
});
it('maps outcome and severity labels independently', () => {
  expect(Object.values(outcomes).map((o) => o.label)).toEqual([
    'Compliant',
    'Breached',
    'Unacknowledged',
  ]);
  expect(Object.values(risks).map((r) => r.label)).toEqual([
    'Critical',
    'High',
    'Medium',
    'Low',
    'None',
  ]);
});
it('separates unanalyzed reports from analyzed reports with no findings', () => {
  expect(reportRisk({ riskAnalysisAvailable: false, overallRisk: null }).label).toBe(
    'Not analyzed',
  );
  expect(reportRisk({ riskAnalysisAvailable: true, overallRisk: 'none' }).label).toBe('None');
  const markup = renderToStaticMarkup(createElement(RiskOverview, { simulations }));
  expect(markup).toContain('3 analyzed');
  expect(markup.match(/33\.3%/g)).toHaveLength(3);
  expect(markup).toContain('Not analyzed: 1 legacy report');
});
it('avoids percentages for legacy-only history', () => {
  const markup = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(RiskOverview, { simulations: { total: 1, risk: { notAnalyzed: 1 } } }),
    ),
  );
  expect(markup).toContain('No risk analysis available yet');
  expect(markup).toContain('href="/simulate"');
  expect(markup).toContain('Not analyzed: 1 legacy report');
  expect(markup).not.toContain('%');
});

it('formats update times in IST including seconds', () => {
  expect(formatTime(Date.parse('2026-12-31T18:30:07Z'))).toBe('00:00:07 IST');
});

it('never presents a retained readiness result as connected after health fails', () => {
  const ready = { data: true };
  expect(connectionStatus(ready, { failed: true })).toBe('Unknown');
  expect(connectionStatus(ready, { loading: true })).toBe('Checking');
  expect(connectionStatus({ failed: true, unavailable: true }, ready)).toBe('Unavailable');
  expect(connectionStatus({ failed: true }, ready)).toBe('Unknown');
  expect(connectionStatus(ready, ready)).toBe('Connected');
});

const row = {
  _id: '000000000000000000000001',
  incidentName: 'Payment latency - abcdef-64d3f',
  createdAt: '2026-12-31T18:30:00Z',
  acknowledgementMinutes: null,
  targetMinutes: 5,
  outcome: 'unacknowledged',
  severity: 'critical',
  riskAnalysisAvailable: false,
  serviceName: 'Payments',
};

function tooltip(values) {
  return renderToStaticMarkup(
    createElement(Details, { payload: [{ payload: { ...row, ...values } }] }),
  );
}
it('distinguishes missed acknowledgements from elapsed and target minutes', () => {
  const markup = tooltip({ elapsedMinutes: 9 });
  for (const text of [
    row.incidentName,
    '01 Jan 2027, 00:00 IST',
    'Acknowledgement: None',
    'Outcome: Unacknowledged',
    'Configured target: 5 minutes',
    'Elapsed: 9 minutes',
  ])
    expect(markup).toContain(text);
  expect(markup).not.toContain('0 minutes');
});
it('renders immediate acknowledgements without inventing elapsed time', () => {
  const markup = tooltip({ acknowledgementMinutes: 0, outcome: 'compliant' });
  expect(markup).toContain('Acknowledgement: 0 minutes');
  expect(markup).not.toContain('Elapsed:');
});
it('places unacknowledged markers on categorical labels', () => {
  const markup = renderToStaticMarkup(
    createElement('svg', null, createElement(RunTick, { x: 30, y: 110, payload: { value: '3×' } })),
  );
  expect(markup).toContain('3×');
  expect(markup).toContain('var(--color-danger)');
});
it('links the complete, unmodified incident name to the report', () => {
  const markup = renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(RecentSimulations, { rows: [row] })),
  );
  expect(markup).toContain('title="' + row.incidentName + '"');
  expect(markup).toContain('href="/simulations/' + row._id + '"');
  expect(markup).toContain('Not analyzed');
});
it('does not infer readiness from process health', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: { status: 'healthy' } } });
  await expect(health()).resolves.toBe(true);
  await expect(readiness()).rejects.toThrow();
});
it.each([health, readiness, history, summary])(
  'rejects failed API envelopes without leaking details: %s',
  async (load) => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: false, message: 'internal details' },
    });
    await expect(load()).rejects.toThrow('Invalid response');
  },
);
it('rejects incomplete totals rather than showing synthetic zero values', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { ...data, engineers: { total: 2 } } },
  });
  await expect(summary()).rejects.toThrow('Invalid summary');
});
it('uses only the bounded history page and forwards cancellation', async () => {
  const get = vi
    .spyOn(api, 'get')
    .mockResolvedValue({ data: { success: true, data: { simulations: [] } } });
  const { signal } = new globalThis.AbortController();
  await expect(history(signal)).resolves.toEqual([]);
  expect(get).toHaveBeenCalledExactlyOnceWith('/simulations?limit=10', { signal });
});
