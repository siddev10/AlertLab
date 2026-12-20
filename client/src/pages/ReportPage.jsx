import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft, Play, RotateCcw, Shield, Timer, Target, Hourglass } from 'lucide-react';
import Button from '@/components/ui/Button.jsx';
import { Failure, Loading } from '@/components/ui/Panel.jsx';
import Timeline from '@/components/simulation/Timeline.jsx';
import RiskPanel from '@/components/simulation/RiskPanel.jsx';
import { Responder } from '@/components/simulation/Responders.jsx';
import useReport from '@/hooks/useReport.js';
import { risks, outcomes, reportRisk } from '@/constants/status.js';
import { formatDate, duration } from '@/utils/formatters.js';

export function Snapshot({ report }) {
  const { policySnapshot: policy, responderSnapshot, scenario } = report;
  return (
    <details className="panel p-5">
      <summary className="cursor-pointer text-base font-semibold">
        Original simulation configuration
      </summary>
      <p className="my-4">
        {policy.name} · {policy.serviceName} · {risks[policy.severity].label} ·{' '}
        {policy.targetMinutes} min target
      </p>
      <div className="form-pair">
        {policy.escalationLevels.map((level, index) => {
          const engineer = responderSnapshot.find((e) => e.engineer === level.engineerId);
          const entry = scenario.find((e) => e.engineer === level.engineerId);
          return (
            <Responder key={level.engineerId} level={{ ...level, engineer }} index={index}>
              <p className="text-[13px]">
                {entry.response === 'no_response'
                  ? 'No response'
                  : 'Acknowledge after ' + duration(entry.delayMinutes)}
              </p>
            </Responder>
          );
        })}
      </div>
    </details>
  );
}

export function Performance({ summary: s }) {
  const {
    acknowledgementMinutes: ack,
    targetMinutes: target,
    elapsedMinutes: elapsed,
    targetDeltaMinutes: delta,
  } = s;
  const risk = reportRisk(s);
  const { color } = outcomes[s.outcome];
  const end = ack ?? elapsed;
  const scale = Math.max(1, target, end);
  const position = (value) => (100 * value) / scale + '%';
  const margin =
    delta === null
      ? 'No acknowledgement received'
      : delta === 0
        ? 'Exactly at target'
        : duration(Math.abs(delta)) + (delta > 0 ? ' within target' : ' beyond target');
  return (
    <>
      <div className="metrics">
        {[
          [Target, 'Ack. target', target + ' min', 'var(--color-accent)'],
          [Timer, 'Actual acknowledgement', ack === null ? 'Unacknowledged' : ack + ' min', color],
          [
            Hourglass,
            delta < 0 ? 'Exceeded by' : 'Target margin',
            delta === null ? '—' : Math.abs(delta) + ' min',
            color,
          ],
          [Shield, 'Overall risk', risk.label, risk.color],
        ].map(([Icon, label, value, tone]) => (
          <div className="panel metric justify-between gap-3" key={label}>
            <div className="flex items-center justify-between gap-1 text-[13px] text-muted">
              {label}
              <span className="metric-icon hidden sm:grid" style={{ color: tone }}>
                <Icon size={17} />
              </span>
            </div>
            <strong
              style={{ color: tone }}
              className={value.length > 12 ? 'text-sm xl:text-xl' : 'text-xl xl:text-2xl'}
            >
              {value}
            </strong>
          </div>
        ))}
      </div>
      <section className="panel space-y-4 p-5">
        <div className="actions justify-between">
          <h2 className="text-base font-semibold">Acknowledgement performance</h2>
          <strong style={{ color }}>{margin}</strong>
        </div>
        <div className="actions justify-between text-xs text-muted">
          <span style={{ color }}>
            {ack === null ? 'Elapsed' : 'Acknowledged'} · {end} min
          </span>
          <span>Target · {target} min</span>
        </div>
        <div aria-hidden="true" className="relative mx-1 h-2 rounded-full bg-raised">
          <div
            className="h-full rounded-full"
            style={{ background: color, width: position(end) }}
          />
          {ack !== null && (
            <span
              className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-card"
              style={{ background: color, left: position(ack) }}
            />
          )}
          <span
            className="absolute -top-1.5 h-5 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: position(target) }}
          />
        </div>
        <div className="flex justify-between text-xs text-muted">
          <span>0 min</span>
          <span>{scale} min</span>
        </div>
        <dl className="flex flex-wrap justify-between gap-4 border-t border-border pt-4 text-[13px]">
          {Object.entries({
            Notified: s.engineersNotified,
            Skipped: s.engineersSkipped,
            Timeouts: s.timeouts,
            'Levels evaluated': s.levelsEvaluated,
            Elapsed: duration(elapsed),
            'Acknowledged by': s.acknowledgingEngineer?.name ?? '—',
          }).map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="mt-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

export default function ReportPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const result = useReport(id);
  const report = result.data;
  const s = report?.summary;
  const outcome = outcomes[s?.outcome];
  return (
    <div className="space-y-5 wrap-anywhere">
      <title>Simulation report · AlertLab</title>
      <Link
        className="inline-flex items-center gap-2 text-indigo hover:underline"
        to={state?.back?.startsWith('/history?') ? state.back : '/history'}
      >
        <ArrowLeft size={16} />
        Back to History
      </Link>
      {result.loading ? (
        <Loading />
      ) : result.failed ? (
        <Failure message={result.message} retry={result.retry} />
      ) : (
        <>
          <header className="flex flex-wrap justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="actions">
                <h1>{s.incidentName}</h1>
                <span className="badge" style={{ color: outcome.color }}>
                  {outcome.label}
                </span>
              </div>
              <p>
                {s.serviceName} ·{' '}
                <span style={{ color: risks[s.severity].color }}>{risks[s.severity].label}</span> ·{' '}
                {s.policyName}
              </p>
              <div className="actions text-xs text-muted">
                <span>Incident · {formatDate(s.incidentTime)} IST</span>
                <span>Executed · {formatDate(s.createdAt)} IST</span>
              </div>
            </div>
            <div className="actions">
              <Button icon={RotateCcw} to={'/simulate?from=' + id}>
                Run Again
              </Button>
              <Button primary icon={Play} to="/simulate">
                New Simulation
              </Button>
            </div>
          </header>
          <Performance summary={s} />
          <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
            <Timeline timeline={report.timeline} outcome={s.outcome} />
            <RiskPanel report={report} />
          </div>
          <Snapshot report={report} />
        </>
      )}
    </div>
  );
}
