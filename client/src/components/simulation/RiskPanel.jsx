import { ShieldCheck, ShieldQuestion, Lightbulb } from 'lucide-react';
import { risks, reportRisk } from '@/constants/status.js';
import { Panel, Empty } from '@/components/ui/Panel.jsx';

const headings = {
  UNACKNOWLEDGED: 'No acknowledgement received',
  TARGET_BREACH: 'Acknowledgement target exceeded',
  ALL_LEVELS_SKIPPED: 'All levels skipped',
  SINGLE_LEVEL: 'No backup level',
  TIMEOUT_BUDGET_EXCEEDED: 'Timeout budget exceeds target',
  PRIMARY_SKIPPED: 'Primary responder skipped',
  MULTIPLE_SKIPS: 'Multiple responders skipped',
  NEAR_TARGET: 'Close to the target',
  PRIMARY_TIMEOUT: 'Primary responder timed out',
  CONSECUTIVE_TIMEOUTS: 'Consecutive timeouts',
};

export default function RiskPanel({ report }) {
  const { summary, risks: findings, recommendations } = report;
  const overall = reportRisk(summary);
  return (
    <div className="min-w-0 space-y-5">
      <Panel
        title="Risk analysis"
        action={
          <span className="badge" style={{ color: overall.color }}>
            {overall.label}
          </span>
        }
      >
        {!summary.riskAnalysisAvailable ? (
          <Empty icon={ShieldQuestion}>
            <strong>Risk analysis unavailable</strong>This report predates risk analysis.
          </Empty>
        ) : (
          <>
            <div className="actions border-b border-border px-5 pb-4 text-xs">
              <strong>
                {summary.riskCount} {summary.riskCount === 1 ? 'finding' : 'findings'}
              </strong>
              {Object.entries(summary.riskBreakdown).map(([key, n]) => (
                <span key={key} style={{ color: risks[key].color }}>
                  {risks[key].label} {n}
                </span>
              ))}
            </div>
            {!findings.length ? (
              <Empty icon={ShieldCheck}>
                <strong className="text-success">No findings for this scenario</strong>Other
                incident times or response patterns may expose risks.
              </Empty>
            ) : (
              <ul className="divide-y divide-border">
                {findings.map(({ code, severity, message }) => (
                  <li key={code} className="p-5">
                    <div className="actions justify-between">
                      <h3 className="font-semibold">
                        {headings[code] ?? code.replaceAll('_', ' ')}
                      </h3>
                      <span className="badge" style={{ color: risks[severity].color }}>
                        {risks[severity].label}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] leading-5 text-muted">{message}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>
      {summary.riskAnalysisAvailable && recommendations.length > 0 && (
        <Panel title="Recommendations" action={<Lightbulb size={18} className="text-accent" />}>
          <ol className="list-decimal space-y-3 pr-5 pb-5 pl-10 text-[13px] leading-5 marker:text-accent">
            {recommendations.map((text) => (
              <li key={text} className="pl-1">
                {text}
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );
}
