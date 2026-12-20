import { useCallback, useContext, useRef, useState } from 'react';
import { useNavigate, useParams, useBlocker } from 'react-router';
import { ArrowLeft, Save, X, Plus, BellRing } from 'lucide-react';
import { engineers, policies, publicError } from '@/api/management.js';
import useResource from '@/hooks/useResource.js';
import Button from '@/components/ui/Button.jsx';
import { Field, Toggle, focusInvalid } from '@/components/ui/Fields.jsx';
import { Failure, Loading } from '@/components/ui/Panel.jsx';
import { ConfirmDialog } from '@/components/ui/Modal.jsx';
import { Notify } from '@/components/ui/Toast.jsx';
import PolicySummary from '@/components/policies/PolicySummary.jsx';
import EscalationLevel from '@/components/policies/EscalationLevel.jsx';
import {
  maxLevels,
  policyDraft,
  policyPayload,
  policyErrors,
  newLevel,
  changeOrder,
  severities,
} from '@/utils/policy.js';

async function loadPolicy(id, signal) {
  const policy = await policies.get(id, signal);
  await Promise.all(
    policy.escalationLevels.map(async (level) => {
      if (!level.engineer) return;
      try {
        level.engineer = await engineers.get(level.engineerId, signal);
      } catch (err) {
        if (err.response?.status === 404) level.engineer = null;
        else throw err;
      }
    }),
  );
  return policy;
}
function Editor({ policy }) {
  const [form, setForm] = useState(() => policyDraft(policy));
  const [dirty, setDirty] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const nextKey = useRef(form.escalationLevels.length);
  const saved = useRef(false);
  const blocker = useBlocker(() => (dirty || busy) && !saved.current);
  const navigate = useNavigate();
  const notify = useContext(Notify);
  const levels = form.escalationLevels;
  const errors = attempted ? policyErrors(form) : {};
  function change(key, value) {
    setDirty(true);
    setFailure('');
    setForm({ ...form, [key]: value });
  }
  function bind(key) {
    return { value: form[key], error: errors[key], onChange: (value) => change(key, value) };
  }
  function setLevels(next, index) {
    change('escalationLevels', next);
    const focusKey = next[Math.min(index, next.length - 1)].key;
    requestAnimationFrame(() => document.getElementById('level-' + focusKey)?.focus());
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setAttempted(true);
    if (Object.keys(policyErrors(form)).length) {
      focusInvalid(event.currentTarget);
      return;
    }
    setBusy(true);
    setFailure('');
    try {
      await policies.save(policy?._id, policyPayload(form));
      saved.current = true;
      notify(policy ? 'Policy updated.' : 'Policy created.');
      navigate('/policies', { replace: true });
    } catch (error) {
      setFailure(publicError(error, 'policy'));
      setBusy(false);
    }
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <header className="editor-heading sticky top-0 z-10 space-y-2 bg-background py-3">
        <div className="actions justify-between">
          <h1>{policy ? 'Edit Policy' : 'Create Policy'}</h1>
          <div className="actions">
            <Button icon={X} disabled={busy} onClick={() => navigate('/policies')}>
              Cancel
            </Button>
            <Button primary icon={Save} disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Save Policy'}
            </Button>
          </div>
        </div>
        {(failure || Object.keys(errors).length > 0) && (
          <p role="alert" className="text-danger">
            {failure || errors.levels || 'Correct the highlighted fields before saving.'}
          </p>
        )}
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <fieldset disabled={busy} className="min-w-0">
          <section className="panel space-y-4 p-4 sm:p-5">
            <h2 className="text-base font-semibold">Policy configuration</h2>
            <div className="form-pair">
              <Field label="Policy name" {...bind('name')} />
              <Field label="Service name" {...bind('serviceName')} />
            </div>
            <div className="form-pair">
              <Field label="Severity" options={severities} {...bind('severity')} />
              <Field
                label="Acknowledgement target"
                unit="min"
                inputMode="numeric"
                {...bind('targetMinutes')}
              />
            </div>
            <Toggle
              label={form.isActive ? 'Active' : 'Inactive'}
              checked={form.isActive}
              onChange={bind('isActive').onChange}
            />
          </section>
          <h2 className="mt-7 mb-4 text-base font-semibold">Escalation workflow</h2>
          <div className="actions pl-0.5 font-medium text-accent">
            <span className="metric-icon">
              <BellRing size={17} />
            </span>
            Incident triggered
          </div>
          {levels.map((level, index) => (
            <EscalationLevel
              key={level.key}
              {...{ level, levels, index, errors }}
              update={(patch) =>
                change(
                  'escalationLevels',
                  levels.map((item) => (item === level ? { ...item, ...patch } : item)),
                )
              }
              move={(destination) =>
                setLevels(changeOrder(levels, index, destination), destination ?? index)
              }
            />
          ))}
          <div className="actions mt-4 justify-between">
            <Button
              icon={Plus}
              disabled={levels.length >= maxLevels}
              onClick={() => setLevels([...levels, newLevel(nextKey.current++)], levels.length)}
            >
              Add escalation level
            </Button>
            <span className="text-xs text-muted">
              {levels.length} of {maxLevels} levels maximum
            </span>
          </div>
        </fieldset>
        <PolicySummary form={form} />
      </div>
      {blocker.state === 'blocked' && !busy && (
        <ConfirmDialog
          title="Discard changes?"
          action="Discard"
          onClose={blocker.reset}
          onConfirm={blocker.proceed}
        >
          Unsaved policy changes will be lost.
        </ConfirmDialog>
      )}
    </form>
  );
}
export default function PolicyEditorPage() {
  const { id } = useParams();
  const [attempt, setAttempt] = useState(0);
  const fetch = useCallback((signal) => (id ? loadPolicy(id, signal) : null), [id]);
  const result = useResource(fetch, id + ':' + attempt);
  return (
    <>
      <title>{(id ? 'Edit' : 'Create') + ' policy · AlertLab'}</title>
      <Button to="/policies" icon={ArrowLeft}>
        Back to policies
      </Button>
      {result.loading ? (
        <Loading />
      ) : result.failed ? (
        <Failure
          message={
            result.unavailable
              ? 'Database unavailable.'
              : result.status === 404
                ? 'Policy not found.'
                : 'Could not load the policy and its responders.'
          }
          retry={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <Editor key={id} policy={result.data} />
      )}
    </>
  );
}
