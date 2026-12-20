import { useOutletContext } from 'react-router';
import { Play, RefreshCw } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { formatTime } from '@/utils/formatters.js';
import { summary, history } from '@/api/dashboard.js';
import useResource from '@/hooks/useResource.js';
import Button from '@/components/ui/Button.jsx';
import { Failure, Loading } from '@/components/ui/Panel.jsx';
import Metrics from '@/components/dashboard/Metrics.jsx';
import RecentSimulations from '@/components/dashboard/RecentSimulations.jsx';
import RiskOverview from '@/components/dashboard/RiskOverview.jsx';

const OutcomeChart = lazy(() => import('@/components/dashboard/OutcomeChart.jsx'));
const AcknowledgementChart = lazy(() => import('@/components/dashboard/AcknowledgementChart.jsx'));

export default function DashboardPage() {
  const { revision, refresh, api, database } = useOutletContext();
  const totals = useResource(summary, revision);
  const recent = useResource(history, revision);
  const busy = totals.loading || recent.loading || api.loading || database.loading;
  const [lastUpdated, setLastUpdated] = useState(null);
  // Only a complete dashboard fetch advances the clock. A probe retry alone cannot date the data.
  const completedAt =
    totals.completedAt && recent.completedAt && Math.max(totals.completedAt, recent.completedAt);
  if (completedAt && completedAt !== lastUpdated && !busy && !api.failed && !database.failed)
    setLastUpdated(completedAt);
  const simulations = totals.data?.simulations;
  const rows = recent.data;
  const bothFailed = totals.failed && recent.failed;
  const noData = !simulations && !rows;
  const stale = [
    totals.failed && simulations && 'totals and risk distribution',
    recent.failed && rows && 'recent runs',
  ].filter(Boolean);
  let message = bothFailed
    ? 'Dashboard data is unavailable.'
    : totals.failed
      ? 'Could not load dashboard totals.'
      : 'Could not load recent simulations.';
  if (api.failed && bothFailed)
    message = 'Cannot reach the API. Check the server connection and retry.';
  else if (database.unavailable || (totals.unavailable && recent.unavailable))
    message = 'Database unavailable. Check the database connection and retry.';
  if (stale.length) message += ' Showing stale data for ' + stale.join(' and ') + '.';
  return (
    <>
      <title>Overview · AlertLab</title>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Overview</h1>
          <p className="mt-1 text-muted">Monitor escalation readiness and simulation outcomes.</p>
        </div>
        <div className="dashboard-actions">
          <span role="status" className="update-time text-xs text-muted">
            {lastUpdated !== null && (
              <>
                Last updated{' '}
                <time dateTime={new Date(lastUpdated).toISOString()}>
                  {formatTime(lastUpdated)}
                </time>
              </>
            )}
          </span>
          <Button icon={RefreshCw} disabled={busy} onClick={refresh}>
            {busy ? 'Refreshing…' : 'Refresh data'}
          </Button>
          <Button primary icon={Play} to="/simulate">
            Run Simulation
          </Button>
        </div>
      </header>
      {(totals.failed || recent.failed) && (
        <Failure message={message} retry={refresh} full={bothFailed && noData} busy={busy} />
      )}
      {totals.loading && !simulations && (
        <div className="metrics">
          {[1, 2, 3, 4].map((key) => (
            <Loading key={key} className="h-33" />
          ))}
        </div>
      )}
      {totals.data && <Metrics data={totals.data} />}
      {!(bothFailed && noData) && (
        <div
          className={
            (totals.failed && !simulations) || (recent.failed && !rows) ? 'grid gap-5' : 'charts'
          }
        >
          {totals.loading && !simulations && <Loading className="h-72" />}
          {simulations && (
            <Suspense fallback={<Loading className="h-72" />}>
              <OutcomeChart simulations={simulations} />
            </Suspense>
          )}
          {recent.loading && !rows && <Loading className="h-72" />}
          {rows && (
            <Suspense fallback={<Loading className="h-72" />}>
              <AcknowledgementChart rows={rows} simulations={simulations} />
            </Suspense>
          )}
        </div>
      )}
      {recent.loading && !rows && <Loading />}
      {rows && <RecentSimulations rows={rows} />}
      {simulations && <RiskOverview simulations={simulations} />}
    </>
  );
}
