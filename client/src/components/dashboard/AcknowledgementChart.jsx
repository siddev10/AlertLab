import { ChartNoAxesCombined } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { outcomes } from '@/constants/status.js';
import { Panel, Empty } from '@/components/ui/Panel.jsx';
import { duration, formatDate } from '@/utils/formatters.js';

export function Details({ payload }) {
  const row = payload?.[0]?.payload;
  if (!row) return null;
  return (
    <div className="chart-tip">
      <strong>{row.incidentName}</strong>
      <p className="mb-1 text-muted">Run: {formatDate(row.createdAt)} IST</p>
      <p>
        Acknowledgement:{' '}
        {row.acknowledgementMinutes === null ? 'None' : duration(row.acknowledgementMinutes)}
      </p>
      <p>Configured target: {duration(row.targetMinutes)}</p>
      {Number.isFinite(row.elapsedMinutes) && <p>Elapsed: {duration(row.elapsedMinutes)}</p>}
      <p style={{ color: outcomes[row.outcome].color }}>Outcome: {outcomes[row.outcome].label}</p>
    </div>
  );
}

// Missing responses belong on the categorical axis, never at a minute value.
export function RunTick({ x, y, payload }) {
  const missing = payload.value.endsWith('×');
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fill={missing ? 'var(--color-danger)' : 'var(--color-muted)'}
      fontSize={12}
    >
      {payload.value}
    </text>
  );
}

export default function AcknowledgementChart({ rows, simulations }) {
  const runs = rows.toReversed().map((row, i) => ({
    ...row,
    run: String(i + 1) + (row.acknowledgementMinutes === null ? '×' : ''),
  }));
  const hasMissing = runs.some((row) => row.acknowledgementMinutes === null);
  const average = simulations?.averageAcknowledgementMinutes;
  return (
    <Panel
      title="Acknowledgement time"
      action={
        simulations && (
          <span className="text-xs text-muted">
            All-time avg:{' '}
            <strong className="font-medium text-foreground">
              {average === null ? '—' : duration(average)}
            </strong>
          </span>
        )
      }
    >
      {runs.length ? (
        <div className="px-5 pb-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span>
              <i className="mr-1.5 inline-block w-4 border-t-2 border-indigo align-middle" />
              Actual
            </span>
            <span>
              <i className="mr-1.5 inline-block w-4 border-t-2 border-dashed border-accent align-middle" />
              Target
            </span>
            {hasMissing && (
              <span>
                <b className="mr-1 text-danger">×</b> Unacknowledged
              </span>
            )}
          </div>
          <div className="mt-2 h-42 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={runs}
                margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                aria-label="Acknowledgement and target minutes by run. Use arrow keys to inspect each run."
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--color-border)"
                  strokeDasharray="3 4"
                />
                <XAxis
                  dataKey="run"
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  tickMargin={6}
                  tick={<RunTick />}
                />
                <YAxis
                  width={54}
                  padding={{ top: 4, bottom: 4 }}
                  unit=" min"
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                />
                <Tooltip
                  content={Details}
                  isAnimationActive={false}
                  cursor={{ stroke: 'var(--color-muted)' }}
                />
                <Line
                  dataKey="targetMinutes"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 2, fill: 'var(--color-accent)' }}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="acknowledgementMinutes"
                  stroke="var(--color-indigo)"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, strokeWidth: 2, fill: 'var(--color-card)' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-xs text-muted">
            {runs.length === 1 ? 'Latest run' : 'Recent runs · Oldest to newest'}
          </p>
          <ol className="sr-only">
            {runs.map((row) => (
              <li key={row._id}>
                {row.run} {row.incidentName}, {duration(row.acknowledgementMinutes)}, target{' '}
                {duration(row.targetMinutes)}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <Empty icon={ChartNoAxesCombined}>No runs to compare with targets yet.</Empty>
      )}
    </Panel>
  );
}
