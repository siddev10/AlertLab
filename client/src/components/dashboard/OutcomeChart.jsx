import { ChartPie } from 'lucide-react';
import { Pie, PieChart, Tooltip, ResponsiveContainer } from 'recharts';
import { Panel, Empty } from '@/components/ui/Panel.jsx';
import { outcomes } from '@/constants/status.js';
import { number, percentage } from '@/utils/formatters.js';

export default function OutcomeChart({ simulations }) {
  const { total } = simulations;
  const data = Object.entries(outcomes).map(([key, { label, color }]) => ({
    name: label,
    fill: color,
    value: simulations[key],
  }));
  return (
    <Panel title="Outcome distribution">
      {total ? (
        <div className="outcomes">
          <div className="relative size-44 shrink-0" aria-hidden="true">
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <strong className="text-2xl font-semibold">{number(total)}</strong>
              <span className="text-xs text-muted">Total runs</span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart accessibilityLayer={false}>
                <Pie
                  data={data.filter((item) => item.value)}
                  dataKey="value"
                  innerRadius="72%"
                  outerRadius="98%"
                  stroke="var(--color-card)"
                  strokeWidth={3}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                />
                <Tooltip
                  isAnimationActive={false}
                  content={({ payload }) =>
                    payload?.length ? (
                      <div className="chart-tip">
                        {payload[0].name}: {number(payload[0].value)} (
                        {percentage(payload[0].value, total)})
                      </div>
                    ) : null
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grow">
            <span className="sr-only">{total} total simulations</span>
            <ul>
              {data.map(({ name, value, fill }) => (
                <li
                  key={name}
                  className="flex items-center gap-2 border-b border-border/75 py-3 text-[13px] last:border-none"
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: fill }} />
                  {name}
                  <strong className="ml-auto font-semibold">{number(value)}</strong>
                  <span className="min-w-12 text-right text-muted">{percentage(value, total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <Empty icon={ChartPie}>Outcomes will appear after the first simulation.</Empty>
      )}
    </Panel>
  );
}
