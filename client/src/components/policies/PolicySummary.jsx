import { TriangleAlert, Timer } from 'lucide-react';
import { summarize } from '@/utils/policy.js';
export default function PolicySummary({ form }) {
  const { target, total, selected, unavailable, available, used, warnings } = summarize(form);
  return (
    <aside className="summary space-y-4">
      <section className="panel space-y-4 p-5">
        <h2 className="actions text-base font-semibold">
          <Timer size={18} className="text-accent" />
          Live summary
        </h2>
        <div className="space-y-2 border-y border-border py-4">
          <p className="text-xs text-muted">Total configured timeout</p>
          <p className="text-xl font-semibold">
            {total ?? '—'} min{' '}
            <span className="text-sm font-normal text-muted">/ {target ?? '—'} min target</span>
          </p>
          {total && target && (
            <div className="relative h-2 rounded-full bg-raised">
              <div
                className={'h-full rounded-full ' + (total > target ? 'bg-warning' : 'bg-accent')}
                style={{ width: Math.min(100, (100 * total) / target) + '%' }}
              />
              <span
                className="absolute -top-1 h-4 w-0.5 bg-foreground"
                style={{ left: Math.min(100, (100 * target) / total) + '%' }}
              />
            </div>
          )}
          <p className="text-xs text-muted">Configured wait, not simulated acknowledgement time.</p>
        </div>
        <dl className="space-y-3 text-[13px]">
          {Object.entries({
            'Escalation levels': form.escalationLevels.length,
            'Selected responders': selected,
            'Marked available': available,
            'Unavailable / on leave': unavailable,
            Channels: used.join(', '),
          }).map(([label, value]) => (
            <div className="flex justify-between gap-3" key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">
          Simulation checks shift eligibility at each notification.
        </p>
      </section>
      {warnings.length > 0 && (
        <section className="panel space-y-3 p-5">
          <h2 className="actions font-semibold text-warning">
            <TriangleAlert size={17} />
            Configuration hints
          </h2>
          <ul className="list-disc space-y-2 pl-4 text-[13px] marker:text-warning">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p className="text-xs text-muted">These warnings do not prevent saving.</p>
        </section>
      )}
    </aside>
  );
}
