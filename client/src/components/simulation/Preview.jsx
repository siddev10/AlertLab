import { Workflow, Clock3, Play } from 'lucide-react';
import Button from '@/components/ui/Button.jsx';
import { Empty } from '@/components/ui/Panel.jsx';
import { risks } from '@/constants/status.js';
import { availability, tones } from '@/utils/engineer.js';
import { channels, summarize } from '@/utils/policy.js';

function WorkflowList({ policy }) {
  if (!policy)
    return (
      <Empty icon={Workflow}>Select an active policy to preview the escalation workflow.</Empty>
    );
  const { total, used } = summarize(policy);
  return (
    <>
      <div className="actions justify-between">
        <strong>{policy.name}</strong>
        <span className="badge" style={{ color: risks[policy.severity].color }}>
          {risks[policy.severity].label}
        </span>
      </div>
      <p className="text-muted">
        {policy.serviceName} · {policy.escalationLevels.length} levels
      </p>
      <div className="grid grid-cols-2 gap-3 border-y border-border py-4 text-xs text-muted">
        <div>
          Acknowledgement target
          <p className="mt-1 text-xl font-semibold text-accent">{policy.targetMinutes} min</p>
        </div>
        <div>
          Total timeout<p className="mt-1 text-xl font-semibold text-foreground">{total} min</p>
        </div>
      </div>
      <p className="text-xs text-muted">Channels · {used.join(', ')}</p>
      <ol>
        {policy.escalationLevels.map(({ engineerId, engineer, channel, timeoutMinutes }, i) => (
          <li
            className="relative flex gap-3 pb-5 last:pb-0 not-last:before:absolute not-last:before:top-4 not-last:before:left-4 not-last:before:h-full not-last:before:border-l not-last:before:border-border"
            key={engineerId}
          >
            <span className="relative grid size-8 shrink-0 place-items-center rounded-full border border-border bg-raised text-xs text-indigo">
              L{i + 1}
            </span>
            <div className="min-w-0 grow">
              <p className="font-medium">{engineer.name}</p>
              <p className="text-xs text-muted">
                <span className={tones[engineer.availability]}>
                  {availability[engineer.availability]}
                </span>{' '}
                · {channels[channel]}
              </p>
            </div>
            <span className="shrink-0 text-xs text-muted">{timeoutMinutes} min</span>
          </li>
        ))}
      </ol>
    </>
  );
}
export default function Preview({ policy, failure, busy }) {
  return (
    <aside className="panel min-w-0 max-lg:contents lg:sticky lg:top-5 lg:flex lg:max-h-[calc(100dvh-2.5rem)] lg:flex-col">
      <div className="space-y-4 p-5 max-lg:rounded-xl max-lg:border max-lg:border-border max-lg:bg-card lg:overflow-y-auto">
        <h2 className="actions text-base font-semibold">
          <Workflow size={18} className="text-accent" />
          Escalation preview
        </h2>
        <WorkflowList policy={policy} />
      </div>
      <div className="space-y-4 border-t border-border bg-card p-5 max-lg:sticky max-lg:bottom-0 max-lg:rounded-xl max-lg:border lg:rounded-b-xl">
        <p className="flex gap-2 text-[13px] text-muted">
          <Clock3 size={16} />
          This simulation uses virtual time. No real notifications will be sent.
        </p>
        {failure && (
          <p role="alert" className="text-danger">
            {failure}
          </p>
        )}
        <Button
          className="button primary w-full"
          type="submit"
          icon={Play}
          disabled={!policy || busy}
        >
          {busy ? 'Running…' : 'Run Simulation'}
        </Button>
      </div>
    </aside>
  );
}
