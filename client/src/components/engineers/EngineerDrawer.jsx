import { useState } from 'react';
import { useBlocker } from 'react-router';
import { Save, X, Moon } from 'lucide-react';
import { engineers, publicError } from '@/api/management.js';
import { Modal, ConfirmDialog } from '@/components/ui/Modal.jsx';
import { Field, Toggle, focusInvalid } from '@/components/ui/Fields.jsx';
import Button from '@/components/ui/Button.jsx';
import {
  roles,
  availability,
  blankEngineer,
  engineerErrors,
  engineerPayload,
} from '@/utils/engineer.js';

function NavigationGuard({ dirty, busy }) {
  const blocker = useBlocker(dirty || busy);
  if (blocker.state !== 'blocked' || busy) return null;
  return (
    <ConfirmDialog
      title="Discard changes?"
      action="Discard"
      onClose={blocker.reset}
      onConfirm={blocker.proceed}
    >
      Unsaved engineer changes will be lost.
    </ConfirmDialog>
  );
}
export default function EngineerDrawer({ original, onClose, onSaved, embedded = false }) {
  const [form, setForm] = useState({ ...blankEngineer, ...original });
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const errors = attempted ? engineerErrors(form) : {};
  if (failure?.duplicate) errors.email = failure.message;
  const dirty = Object.keys(engineerPayload(form, original ?? blankEngineer)).length > 0;
  function close() {
    if (dirty) setConfirm(true);
    else onClose();
  }
  function bind(key) {
    return {
      value: form[key],
      error: errors[key],
      onChange: (value) => {
        setFailure(null);
        setForm({ ...form, [key]: value });
      },
    };
  }
  async function submit(event) {
    event.preventDefault();
    const element = event.currentTarget;
    setAttempted(true);
    if (Object.keys(engineerErrors(form)).length) {
      focusInvalid(element);
      return;
    }
    if (busy || (original && !dirty)) return;
    setBusy(true);
    try {
      const saved = await engineers.save(original?._id, engineerPayload(form, original));
      onSaved(saved);
    } catch (err) {
      setFailure({
        duplicate: err.response?.status === 409,
        message: publicError(err, 'engineer'),
      });
      setBusy(false);
      focusInvalid(element);
    }
  }
  return (
    <Modal drawer title={original ? 'Edit Engineer' : 'Add Engineer'} busy={busy} onClose={close}>
      <form noValidate onSubmit={submit} className="flex grow flex-col">
        <fieldset disabled={busy} className="grow space-y-5 p-5">
          <Field label="Full name" autoComplete="name" {...bind('name')} />
          <Field label="Email address" type="email" autoComplete="email" {...bind('email')} />
          <Field label="Role" options={{ '': 'Select role', ...roles }} {...bind('role')} />
          <Field label="Availability" options={availability} {...bind('availability')} />
          <div className="space-y-4 border-t border-border pt-4">
            <h3 className="font-semibold">Working shift · IST</h3>
            <Toggle
              label="24×7 coverage"
              checked={form.is24x7}
              onChange={bind('is24x7').onChange}
            />
            {!form.is24x7 && (
              <>
                <div className="form-pair">
                  <Field label="Shift start" type="time" {...bind('shiftStart')} />
                  <Field label="Shift end" type="time" {...bind('shiftEnd')} />
                </div>
                {form.shiftEnd && form.shiftStart > form.shiftEnd && (
                  <p className="actions text-accent">
                    <Moon size={15} /> Overnight · ends the following day
                  </p>
                )}
              </>
            )}
          </div>
        </fieldset>
        <footer className="sticky bottom-0 space-y-3 border-t border-border bg-card p-5">
          {failure && (
            <p role="alert" className="text-danger">
              {failure.duplicate ? 'Check the email address.' : failure.message}
            </p>
          )}
          <div className="actions justify-end">
            <Button icon={X} disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button primary icon={Save} type="submit" disabled={busy || (!!original && !dirty)}>
              {busy ? 'Saving…' : 'Save Engineer'}
            </Button>
          </div>
        </footer>
      </form>
      {confirm && (
        <ConfirmDialog
          title="Discard changes?"
          action="Discard"
          onClose={() => setConfirm(false)}
          onConfirm={onClose}
        >
          Unsaved engineer changes will be lost.
        </ConfirmDialog>
      )}
      {!embedded && <NavigationGuard dirty={dirty} busy={busy} />}
    </Modal>
  );
}
