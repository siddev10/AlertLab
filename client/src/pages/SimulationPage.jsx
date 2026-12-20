import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Play, Workflow, RefreshCw, Radio } from 'lucide-react';
import { loadPolicy } from '@/api/management.js';
import { runSimulation, runError } from '@/api/simulations.js';
import Button from '@/components/ui/Button.jsx';
import { Field, focusInvalid } from '@/components/ui/Fields.jsx';
import { Failure, Loading } from '@/components/ui/Panel.jsx';
import Responders from '@/components/simulation/Responders.jsx';
import Preview from '@/components/simulation/Preview.jsx';
import PolicyPicker from '@/components/simulation/PolicyPicker.jsx';
import useResource from '@/hooks/useResource.js';
import useReport from '@/hooks/useReport.js';
import {
  incidentDraft,
  canRun,
  changedPolicy,
  simulationInput,
  presetResponses,
  matchResponses,
  onceWhilePending,
} from '@/utils/simulation.js';

function Configuration({ report }) {
  const navigate = useNavigate();
  const [incident, setIncident] = useState(() => incidentDraft(report));
  const [params, setParams] = useSearchParams();
  const id = params.get('policyId') || report?.policyId;
  const [version, setVersion] = useState(0);
  const [picking, setPicking] = useState(false);
  const [preset, setPreset] = useState(report ? 'custom' : 'immediate');
  const [responses, setResponses] = useState(() =>
    report
      ? Object.fromEntries(
          report.scenario.map(({ engineer, response, delayMinutes }) => [
            engineer,
            { response, delayMinutes: delayMinutes ?? 0 },
          ]),
        )
      : null,
  );
  const [previous, setPrevious] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const load = useCallback((signal) => (id ? loadPolicy(id, signal) : null), [id]);
  const current = useResource(load, id + ':' + version);
  const policy = !current.loading && !current.failed && canRun(current.data) ? current.data : null;
  if (policy && policy !== previous) {
    const retain = responses && (report || previous?._id === policy._id);
    setPrevious(policy);
    setResponses(
      retain
        ? matchResponses(policy.escalationLevels, responses)
        : presetResponses(policy.escalationLevels, 'immediate'),
    );
    setPreset(retain ? 'custom' : 'immediate');
  }
  const { payload, errors } = simulationInput(incident, policy, responses ?? {});
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [send] = useState(() => onceWhilePending(runSimulation));
  async function submit(event) {
    event.preventDefault();
    setAttempted(true);
    if (!payload) {
      focusInvalid(event.currentTarget);
      return;
    }
    setBusy(true);
    setFailure('');
    try {
      const saved = await send(payload);
      if (saved && mounted.current) navigate('/simulations/' + saved);
    } catch (error) {
      setFailure(runError(error));
      setBusy(false);
    }
  }
  function field(key, label) {
    return {
      label,
      value: incident[key],
      error: attempted && errors[key],
      required: true,
      onChange: (value) => {
        setIncident({ ...incident, [key]: value });
        setPreset('custom');
      },
    };
  }
  function refresh() {
    setVersion((v) => v + 1);
    setFailure('');
  }
  return (
    <form noValidate onSubmit={submit} className="wrap-anywhere max-lg:[&_.control]:scroll-mb-44">
      <fieldset
        disabled={busy}
        className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,34%)]"
      >
        <div className="min-w-0 space-y-5">
          {report && (
            <p role="status" className="panel p-4 text-indigo">
              Run Again · Review the current policy before saving a new simulation.{' '}
              {policy && changedPolicy(policy, report) && (
                <strong className="block text-warning">
                  Policy or responder details changed. Configure any new responders below.
                </strong>
              )}
            </p>
          )}
          <section className="panel space-y-4 p-5">
            <h2 className="actions text-base font-semibold">
              <Radio className="text-accent" size={18} />
              Incident configuration
            </h2>
            <Field
              {...field('incidentName', 'Incident name')}
              maxLength={150}
              placeholder="e.g. Payment gateway failure"
            />
            <div className="form-pair">
              <Field {...field('date', 'Occurrence date (IST)')} type="date" />
              <Field
                {...field('time', 'Occurrence time (IST)')}
                type="time"
                step={incident.time.includes('.') ? '0.001' : '1'}
              />
            </div>
            <div className="actions justify-between">
              <h3 className="font-medium">Active escalation policy</h3>
              {id && (
                <div className="actions">
                  <Button
                    icon={RefreshCw}
                    aria-label="Refresh selected policy"
                    disabled={current.loading}
                    onClick={refresh}
                  />
                  {policy && (
                    <Button icon={Workflow} onClick={() => setPicking(!picking)}>
                      {picking ? 'Close selection' : 'Change policy'}
                    </Button>
                  )}
                </div>
              )}
            </div>
            {id &&
              (current.loading ? (
                <Loading className="h-24" />
              ) : current.failed ? (
                <Failure
                  retry={refresh}
                  message={
                    [400, 404].includes(current.status)
                      ? 'Original policy not found. Choose another active policy.'
                      : current.unavailable
                        ? 'Database unavailable.'
                        : 'Could not load policy details.'
                  }
                />
              ) : !policy ? (
                <p role="alert" className="text-warning">
                  This policy is inactive or incomplete. Choose another active policy.
                </p>
              ) : (
                <p className="rounded-lg border border-border bg-sidebar px-4 py-3">
                  {policy.name} <span className="text-muted">· {policy.serviceName}</span>
                </p>
              ))}
            {(!id || picking || (!policy && !current.loading)) && (
              <PolicyPicker
                onSelect={(p) => {
                  if (id !== p._id)
                    setParams(
                      { ...Object.fromEntries(params), policyId: p._id },
                      { replace: true },
                    );
                  setPicking(false);
                  if (id === p._id) refresh();
                  else setFailure('');
                }}
              />
            )}
            {attempted && errors.policy && (
              <p role="alert" className="text-danger">
                {errors.policy}
              </p>
            )}
          </section>
          {policy && policy === previous && (
            <Responders
              levels={policy.escalationLevels}
              preset={preset}
              responses={responses}
              errors={attempted ? errors : {}}
              apply={(key) => {
                setPreset(key);
                if (key !== 'custom') setResponses(presetResponses(policy.escalationLevels, key));
              }}
              update={(key, value) => {
                setPreset('custom');
                setResponses({ ...responses, [key]: { ...responses[key], ...value } });
              }}
            />
          )}
        </div>
        <Preview policy={policy} busy={busy} failure={failure} />
      </fieldset>
    </form>
  );
}

export default function SimulationPage() {
  const [params] = useSearchParams();
  const from = params.get('from');
  const original = useReport(from);
  return (
    <>
      <title>Run Simulation · AlertLab</title>
      <header>
        <h1>Run Simulation</h1>
        <p className="mt-1 text-muted">
          Test an escalation policy against a hypothetical incident.
        </p>
      </header>
      {from && original.loading ? (
        <Loading />
      ) : from && original.failed ? (
        <>
          <Failure message={original.message} retry={original.retry} />
          <Button icon={Play} to="/simulate">
            New Simulation
          </Button>
        </>
      ) : (
        <Configuration key={from} report={from ? original.data : null} />
      )}
    </>
  );
}
