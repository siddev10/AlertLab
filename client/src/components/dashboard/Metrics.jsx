import { Users, Workflow, FlaskConical, Target } from 'lucide-react';
import { number, percentage } from '@/utils/formatters.js';

function Metric({ icon: Icon, label, value, tone, children }) {
  return (
    <section className="panel metric">
      <div className="flex items-start justify-between gap-1">
        <h2 className="pt-1 font-medium text-muted">{label}</h2>
        <span className="metric-icon" style={{ color: tone }}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="my-1 text-[clamp(1.5rem,2.3vw,2rem)] leading-tight font-semibold tracking-tight">
        {value}
      </p>
      <p className="mt-auto pt-1.5 text-xs text-muted sm:text-[13px]">{children}</p>
    </section>
  );
}
export default function Metrics({ data }) {
  const { engineers, policies, simulations: s } = data;
  return (
    <div className="metrics">
      <Metric
        icon={Users}
        tone="var(--color-indigo)"
        label="Total engineers"
        value={number(engineers.total)}
      >
        <span className="text-success">{number(engineers.available)}</span> available
      </Metric>
      <Metric
        icon={Workflow}
        tone="var(--color-accent)"
        label="Active policies"
        value={number(policies.active)}
      >
        {number(policies.total)} total {policies.total === 1 ? 'policy' : 'policies'}
      </Metric>
      <Metric icon={FlaskConical} tone="#bc9aff" label="Simulations run" value={number(s.total)}>
        <span className={s.unacknowledged ? 'text-danger' : ''}>{number(s.unacknowledged)}</span>{' '}
        unacknowledged
      </Metric>
      <Metric
        icon={Target}
        tone="var(--color-success)"
        label="Target compliance"
        value={percentage(s.compliant, s.total)}
      >
        {s.total ? number(s.compliant) + ' / ' + number(s.total) + ' compliant' : 'No simulations'}
      </Metric>
    </div>
  );
}
