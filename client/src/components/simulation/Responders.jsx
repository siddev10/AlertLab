import { Users } from 'lucide-react';
import { Field } from '@/components/ui/Fields.jsx';
import { availability, shift, tones } from '@/utils/engineer.js';
import { channels } from '@/utils/policy.js';
import { presets } from '@/utils/simulation.js';

export function Responder({ level, index, children }) {
  const { engineer, channel, timeoutMinutes } = level;
  return (
    <div className="space-y-3 rounded-lg border border-border bg-sidebar/50 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo/10 text-indigo">
          L{index + 1}
        </span>
        <div className="min-w-0 grow">
          <div className="actions">
            <strong>{engineer.name}</strong>
            <span className={'badge ' + tones[engineer.availability]}>
              {availability[engineer.availability]}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">
            {engineer.role} · {shift(engineer)} IST
          </p>
          <p className="text-xs leading-5 text-accent">
            {channels[channel]} · {timeoutMinutes} min timeout
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}
export default function Responders({ levels, responses, preset, apply, update, errors }) {
  return (
    <section className="panel space-y-4 p-5">
      <h2 className="actions text-base font-semibold">
        <Users size={18} className="text-accent" />
        Responder behaviour
      </h2>
      <p className="text-[13px] text-muted">
        Availability and shift eligibility are evaluated at each virtual notification time.
      </p>
      <div className="actions" role="group" aria-label="Scenario presets">
        {Object.entries(presets).map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={key === preset}
            className="button min-h-9 px-3 text-xs aria-pressed:border-indigo aria-pressed:bg-primary/20 aria-pressed:text-indigo"
            onClick={() => apply(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {levels.map((level, index) => {
        const id = level.engineerId;
        const { response, delayMinutes } = responses[id];
        const ack = response === 'acknowledge';
        return (
          <Responder key={id} level={level} index={index}>
            <div className="form-pair">
              <Field
                label="Response"
                aria-label={'Response for ' + level.engineer.name}
                options={{
                  '': 'Choose response',
                  acknowledge: 'Acknowledge after a delay',
                  no_response: 'No response',
                }}
                value={response}
                error={!ack && errors[id]}
                onChange={(value) => update(id, { response: value })}
              />
              {ack && (
                <Field
                  label="Delay (minutes)"
                  aria-label={'Delay for ' + level.engineer.name}
                  type="number"
                  min="0"
                  max="1440"
                  step="1"
                  value={delayMinutes}
                  error={errors[id]}
                  onChange={(value) => update(id, { delayMinutes: value })}
                />
              )}
            </div>
            {ack && Number(delayMinutes) > level.timeoutMinutes && (
              <p className="text-xs text-warning">
                Escalation will continue before this late acknowledgement arrives.
              </p>
            )}
          </Responder>
        );
      })}
    </section>
  );
}
