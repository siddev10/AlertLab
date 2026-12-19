import { useEffect, useState } from 'react';
import { Activity, CircleAlert, CircleCheck, LoaderCircle, RefreshCw, Server } from 'lucide-react';
import { api } from '@/api/client.js';

const states = {
  loading: { label: 'Checking…', icon: LoaderCircle, color: 'text-muted' },
  healthy: { label: 'Connected', icon: CircleCheck, color: 'text-accent' },
  failed: { label: 'Disconnected', icon: CircleAlert, color: 'text-destructive' },
};

function Signal() {
  return (
    <svg viewBox="0 0 240 80" className="signal min-w-0 flex-1" aria-hidden="true">
      <path
        d="M0 40H60L66 34L72 46L78 40H120L128 30L136 52L148 10L160 70L170 29L178 40H240"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="207" cy="40" r="3" fill="currentColor" />
    </svg>
  );
}

export default function InitializationPage() {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('loading');
  const { label, icon: StatusIcon, color } = states[status];

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function checkHealth() {
      try {
        const { data } = await api.get('/health', { signal });
        const healthy = data?.success === true && data.data?.status === 'healthy';
        if (!signal.aborted) setStatus(healthy ? 'healthy' : 'failed');
      } catch {
        if (!signal.aborted) setStatus('failed');
      }
    }

    checkHealth();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus('loading');
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-xl">
        <header className="text-center">
          <div className="flex items-center justify-center text-indigo-400">
            <Signal />
            <div className="rounded-2xl border border-indigo-400 bg-primary p-4 shadow-lg">
              <Activity className="size-10 text-white" aria-hidden="true" />
            </div>
            <Signal />
          </div>
          <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-6xl">AlertLab</h1>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            Test your incident response before a real incident tests you.
          </p>
        </header>
        <section
          aria-label="Connection status"
          className="mt-10 rounded-2xl border border-border bg-card p-5 shadow-xl sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex grow items-center gap-3">
              <Server aria-hidden="true" className="size-6 text-indigo-300" />
              <div>
                <h2 className="font-semibold">Backend API</h2>
                <code className="text-xs text-muted">GET /api/health</code>
              </div>
            </div>
            <div role="status" className={`flex items-center gap-2 text-sm font-medium ${color}`}>
              <StatusIcon
                aria-hidden="true"
                className={`size-4 ${status === 'loading' ? 'motion-safe:animate-spin' : ''}`}
              />
              {label}
            </div>
            <button
              type="button"
              onClick={retry}
              disabled={status === 'loading'}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-white/5 px-4 text-sm font-semibold transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60 max-sm:w-full"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Retry
            </button>
          </div>
          {status === 'failed' && (
            <p className="mt-4 border-t border-border pt-4 text-sm text-muted">
              Could not verify API health. Check that the server is running and retry.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
