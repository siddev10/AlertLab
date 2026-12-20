import { Link } from 'react-router';
import { ArrowRight, ChevronRight, History } from 'lucide-react';
import { outcomes, risks, reportRisk } from '@/constants/status.js';
import { Panel, Empty } from '@/components/ui/Panel.jsx';
import { duration, formatDate } from '@/utils/formatters.js';

function Badge({ status: { label, color }, plain = false }) {
  return (
    <span className={plain ? 'inline-flex items-center gap-2' : 'badge'} style={{ color }}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export default function RecentSimulations({ rows }) {
  return (
    <Panel
      title="Recent simulations"
      action={
        <Link
          to="/history"
          className="inline-flex items-center gap-1 text-[13px] font-medium text-indigo hover:underline"
        >
          View all history <ArrowRight size={15} />
        </Link>
      }
    >
      {rows.length ? (
        <div
          className="overflow-x-auto rounded-b-xl"
          role="region"
          aria-label="Recent simulations"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[
                  'Incident name',
                  'Service',
                  'Severity',
                  'Outcome',
                  'Ack. time',
                  'Risk',
                  'Run time (IST)',
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
                <th scope="col" className="relative">
                  <span className="sr-only">Report</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((row) => (
                <tr key={row._id} className="relative">
                  <th scope="row">
                    <Link
                      className="report-link"
                      title={row.incidentName}
                      to={'/simulations/' + row._id}
                    >
                      <span className="sr-only">View report for </span>
                      <span className="incident-name">{row.incidentName}</span>
                    </Link>
                  </th>
                  <td>{row.serviceName}</td>
                  <td>
                    <Badge plain status={risks[row.severity]} />
                  </td>
                  <td>
                    <Badge status={outcomes[row.outcome]} />
                  </td>
                  <td className="tabular-nums">
                    {row.acknowledgementMinutes === null ? (
                      <span aria-label="Unacknowledged" title="Unacknowledged">
                        —
                      </span>
                    ) : (
                      duration(row.acknowledgementMinutes)
                    )}
                  </td>
                  <td>
                    <Badge plain status={reportRisk(row)} />
                  </td>
                  <td>
                    <time dateTime={row.createdAt}>{formatDate(row.createdAt)}</time>
                  </td>
                  <td>
                    <ChevronRight aria-hidden="true" size={17} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty icon={History}>No simulation history yet.</Empty>
      )}
    </Panel>
  );
}
