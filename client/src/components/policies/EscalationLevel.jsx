import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import { channels } from '@/utils/policy.js';
import EngineerSelector from '@/components/policies/EngineerSelector.jsx';
import { Field } from '@/components/ui/Fields.jsx';
import Button from '@/components/ui/Button.jsx';

export default function EscalationLevel({ level, levels, index, update, move, errors }) {
  const number = index + 1;
  const { key, channel, timeoutMinutes } = level;
  return (
    <>
      <div className="ml-5 flex min-h-9 items-center border-l border-indigo/60 pl-4 text-xs text-muted">
        {index > 0
          ? 'If no response after ' + timeoutMinutesLabel(levels[index - 1].timeoutMinutes)
          : null}
      </div>
      <section className="panel space-y-4 p-4 sm:p-5" aria-label={'Level ' + number}>
        <div className="actions justify-between">
          <h3 tabIndex={-1} id={'level-' + key} className="actions scroll-mt-44 font-semibold">
            <span aria-hidden="true" className="metric-icon text-indigo">
              {number}
            </span>
            Level {number}
          </h3>
          <div className="actions">
            <Button
              icon={ArrowUp}
              aria-label={'Move level ' + number + ' up'}
              disabled={!index}
              onClick={() => move(index - 1)}
            />
            <Button
              icon={ArrowDown}
              aria-label={'Move level ' + number + ' down'}
              disabled={number === levels.length}
              onClick={() => move(index + 1)}
            />
            <Button
              icon={Trash2}
              aria-label={'Remove level ' + number}
              disabled={levels.length === 1}
              onClick={() => move(null)}
            />
          </div>
        </div>
        <EngineerSelector
          {...{ level, levels }}
          onChange={update}
          error={errors['engineer' + key]}
        />
        <div className="form-pair">
          <Field
            label="Notification channel"
            options={channels}
            value={channel}
            error={errors['channel' + key]}
            onChange={(channel) => update({ channel })}
          />
          <Field
            label="Timeout"
            unit="min"
            inputMode="numeric"
            value={timeoutMinutes}
            error={errors['timeout' + key]}
            onChange={(timeoutMinutes) => update({ timeoutMinutes })}
          />
        </div>
      </section>
    </>
  );
}
function timeoutMinutesLabel(value) {
  return /^\d+$/.test(value) && value > 0 && value <= 120 ? value + ' min' : 'the timeout';
}
