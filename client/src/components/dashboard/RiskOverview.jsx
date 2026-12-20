import { ShieldQuestion, Play } from 'lucide-react';
import { risks } from '@/constants/status.js';
import { number, percentage } from '@/utils/formatters.js';
import { Panel } from '@/components/ui/Panel.jsx';
import Button from '@/components/ui/Button.jsx';

export default function RiskOverview({ simulations: { risk, total } }) {
  const analyzed = total - risk.notAnalyzed;
  return (
    <Panel
      title="Risk overview"
      action={<span className="text-xs text-muted">{number(analyzed)} analyzed</span>}
    >
      {analyzed ? (
        <ul className="grid gap-5 px-5 pb-5 sm:grid-cols-5">
          {Object.entries(risks).map(([key, { color, label }]) => (
            <li key={key}>
              <div className="flex items-center justify-between gap-1 text-[13px]">
                <span>{label}</span>
                <span>
                  {number(risk[key])}{' '}
                  <span className="text-muted">({percentage(risk[key], analyzed)})</span>
                </span>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded bg-border">
                <div
                  className="h-full rounded"
                  style={{ background: color, width: (risk[key] / analyzed) * 100 + '%' }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center gap-4 px-5 pb-5">
          <ShieldQuestion aria-hidden="true" className="text-indigo" size={26} />
          <div className="flex-1 basis-64">
            <h3 className="font-semibold">No risk analysis available yet</h3>
            <p className="mt-1 text-[13px] text-muted">
              Run a new simulation to identify escalation risks and receive actionable
              recommendations.
            </p>
          </div>
          <Button icon={Play} to="/simulate">
            Run Simulation
          </Button>
        </div>
      )}
      {risk.notAnalyzed > 0 && (
        <p className="border-t border-border px-5 py-3 text-xs text-muted">
          Not analyzed: {number(risk.notAnalyzed)} legacy{' '}
          {risk.notAnalyzed === 1 ? 'report' : 'reports'} excluded from this distribution.
        </p>
      )}
    </Panel>
  );
}
