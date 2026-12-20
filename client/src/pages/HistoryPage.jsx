import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RefreshCw, Play, History, RotateCcw, Workflow, X, ArrowRight } from 'lucide-react';
import { simulations } from '@/api/simulations.js';
import useDirectory from '@/hooks/useDirectory.js';
import { Results } from '@/components/ui/Directory.jsx';
import { SearchInput } from '@/components/ui/Fields.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import Button from '@/components/ui/Button.jsx';
import PolicyPicker from '@/components/simulation/PolicyPicker.jsx';
import { outcomes, risks, reportRisk } from '@/constants/status.js';
import { formatDate } from '@/utils/formatters.js';

export function historyQuery(params) {
  const page = Number(params.get('page')),
    limit = Number(params.get('limit'));
  const outcome = params.get('outcome'),
    policyId = params.get('policyId');
  return {
    page: Number.isSafeInteger(page * 50) && Number.isInteger(page) && page > 0 ? page : 1,
    limit: [5, 10, 25, 50].includes(limit) ? limit : 10,
    search: params.get('search')?.trim().slice(0, 100) || undefined,
    outcome: Object.hasOwn(outcomes, outcome) ? outcome : undefined,
    policyId: /^[a-f\d]{24}$/i.test(policyId) ? policyId : undefined,
  };
}
const columns = [
  'Incident',
  'Service',
  'Severity',
  'Outcome',
  'Target',
  'Ack. time',
  'Risk',
  'Run time (IST)',
  'Actions',
];
export function HistoryTable({ rows, back }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label="Simulation history" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const outcome = outcomes[r.outcome],
              risk = reportRisk(r);
            const url = '/simulations/' + r._id;
            const cells = [
              r.serviceName,
              <span style={{ color: risks[r.severity].color }}>{risks[r.severity].label}</span>,
              <span className="badge" style={{ color: outcome.color }}>
                {outcome.label}
              </span>,
              r.targetMinutes + ' min',
              r.acknowledgementMinutes === null ? '—' : r.acknowledgementMinutes + ' min',
              <span style={{ color: risk.color }}>{risk.label}</span>,
              formatDate(r.createdAt),
              <div className="actions flex-nowrap justify-end">
                <Button
                  icon={RotateCcw}
                  title="Run Again"
                  aria-label={'Run again: ' + r.incidentName}
                  to={'/simulate?from=' + r._id}
                />
                <Button
                  icon={ArrowRight}
                  title="View report"
                  aria-label={'View report: ' + r.incidentName}
                  to={url}
                  state={{ back }}
                />
              </div>,
            ];
            return (
              <tr key={r._id}>
                <th scope="row">
                  <Link className="hover:underline" to={url} state={{ back }}>
                    {r.incidentName}
                  </Link>
                </th>
                {cells.map((cell, i) => (
                  <td data-label={columns[i + 1]} key={columns[i + 1]}>
                    {cell}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const [picker, setPicker] = useState(false);
  const [name, setName] = useState(params.get('policyName'));
  const d = useDirectory(simulations, 10, historyQuery(params));
  const { policyId, outcome } = d.query;
  const query = new URLSearchParams(Object.entries(d.query).filter(([, v]) => v !== undefined));
  if (policyId && name) query.set('policyName', name);
  const search = query.toString();
  useEffect(() => {
    if (params.toString() !== search) setParams(search, { replace: true });
  }, [search, params, setParams]);
  return (
    <>
      <title>Simulation History · AlertLab</title>
      <header className="actions justify-between">
        <div>
          <h1>Simulation History</h1>
          <p className="mt-1 text-muted">
            Review saved incidents and compare acknowledgement outcomes.
          </p>
        </div>
        <div className="actions">
          <Button icon={RefreshCw} onClick={d.refresh} disabled={d.loading}>
            Refresh
          </Button>
          <Button primary icon={Play} to="/simulate">
            Run Simulation
          </Button>
        </div>
      </header>
      <section className="panel directory">
        <div className="actions p-4">
          <SearchInput directory={d} label="Search incident name" />
          <select
            className="control w-auto"
            aria-label="Outcome"
            value={outcome ?? ''}
            onChange={(e) => d.change('outcome', e.target.value)}
          >
            <option value="">All outcomes</option>
            {Object.entries(outcomes).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </select>
          <Button icon={Workflow} className="button max-w-full" onClick={() => setPicker(true)}>
            <span className="max-w-52 truncate">
              {policyId ? name || policyId : 'All policies'}
            </span>
          </Button>
          <Button icon={X} onClick={d.clear} disabled={!policyId && !outcome && !d.input}>
            Clear filters
          </Button>
        </div>
        <Results
          directory={d}
          icon={History}
          filtered={policyId || outcome}
          empty="No simulation history yet."
          noMatch="No matching simulations. Try changing the filters."
        >
          {(rows) => <HistoryTable rows={rows} back={'/history?' + search} />}
        </Results>
      </section>
      {picker && (
        <Modal title="Filter by policy" onClose={() => setPicker(false)}>
          <div className="space-y-4 p-5">
            <Button
              icon={X}
              onClick={() => {
                d.change('policyId', '');
                setPicker(false);
              }}
            >
              All policies
            </Button>
            <PolicyPicker
              all
              onSelect={(p) => {
                setName(p.name);
                d.change('policyId', p._id);
                setPicker(false);
              }}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
