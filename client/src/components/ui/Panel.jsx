import { RefreshCw, TriangleAlert } from 'lucide-react';
import Button from '@/components/ui/Button.jsx';

export function Panel({ title, action, children }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Loading({ className = 'h-64' }) {
  return (
    <div role="status" className={'panel motion-safe:animate-pulse ' + className}>
      <span className="sr-only">Loading data</span>
      <div className="flex h-full flex-col gap-4 p-5" aria-hidden="true">
        <div className="h-3 w-1/3 rounded bg-border" />
        <div className="w-full grow rounded bg-raised" />
        <div className="h-2 w-1/2 rounded bg-border" />
      </div>
    </div>
  );
}
export function Failure({ message, retry, full = false, busy = false }) {
  return (
    <div
      role="alert"
      className={
        full
          ? 'panel flex min-h-72 flex-col items-center justify-center gap-3 p-6 text-center'
          : 'panel flex flex-wrap items-center gap-3 p-5'
      }
    >
      <TriangleAlert className="text-warning" size={full ? 26 : 18} />
      {full && <h2 className="text-lg font-semibold">Unable to load the dashboard</h2>}
      <p className={full ? 'mb-2 max-w-sm text-muted' : 'grow'}>{message}</p>
      <Button icon={RefreshCw} onClick={retry} disabled={busy}>
        Retry
      </Button>
    </div>
  );
}
export function Empty({ icon: Icon, children }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-3 p-5 text-center text-muted">
      <Icon size={28} aria-hidden="true" />
      {children}
    </div>
  );
}
