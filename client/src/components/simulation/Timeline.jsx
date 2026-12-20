import { BellRing, CheckCheck, Flag, Radio, TimerOff, UserRoundMinus, CircleX } from 'lucide-react';
import { outcomes } from '@/constants/status.js';
import { formatDate } from '@/utils/formatters.js';
import { channels } from '@/utils/policy.js';

const skip = [UserRoundMinus, 'Responder skipped', 'var(--color-warning)'];
const events = {
  incident_triggered: [Radio, 'Incident triggered', 'var(--color-indigo)'],
  notified: [BellRing, 'Notification sent', 'var(--color-accent)'],
  skipped_unavailable: skip,
  skipped_on_leave: skip,
  skipped_off_shift: skip,
  timeout: [TimerOff, 'Response timeout', '#ff9966'],
  acknowledged: [CheckCheck, 'Acknowledged', 'var(--color-success)'],
};
export default function Timeline({ timeline, outcome }) {
  const result = outcomes[outcome];
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Escalation timeline</h2>
        <span className="text-xs text-muted">{timeline.length} events · IST</span>
      </div>
      <ol className="px-4 pt-2 sm:px-5">
        {timeline.map((event, i) => {
          const { type, level, engineerName, channel, timestamp, elapsedMinutes, description } =
            event;
          const [Icon, title, color] =
            events[type] ??
            (type === 'outcome'
              ? [
                  outcome === 'unacknowledged' ? CircleX : Flag,
                  'Final result · ' + result.label,
                  result.color,
                ]
              : [Flag, type.replaceAll('_', ' '), 'var(--color-muted)']);
          return (
            <li key={i} className="group relative flex gap-3 pb-6 sm:gap-4">
              <div className="absolute top-8 bottom-0 left-4.5 border-l border-border group-last:hidden" />
              <div
                style={{ color }}
                className="relative grid size-9 shrink-0 place-items-center bg-current/10 rounded-full border border-current/20 ring-4 ring-card"
              >
                <Icon size={17} />
              </div>
              <div className="min-w-0 grow">
                <div className="actions justify-between gap-1">
                  <h3 className="font-semibold" style={{ color }}>
                    {title}
                  </h3>
                  <span className="rounded-md bg-raised px-2 py-1 font-mono text-xs">
                    +{elapsedMinutes} min
                  </span>
                </div>
                <time className="text-xs text-muted" dateTime={timestamp}>
                  {formatDate(timestamp)} IST
                </time>
                {level && (
                  <div className="actions mt-2 gap-2 text-[13px]">
                    <span className="rounded border border-border px-1.5 text-xs text-indigo">
                      L{level}
                    </span>
                    <strong>{engineerName}</strong>
                    <span className="text-muted">· {channels[channel]}</span>
                  </div>
                )}
                <p className="mt-1 text-[13px] leading-5 text-muted">{description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
