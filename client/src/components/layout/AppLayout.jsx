import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Menu, X, RefreshCw } from 'lucide-react';
import { navigation } from '@/constants/navigation.js';
import { health, readiness } from '@/api/dashboard.js';
import useResource from '@/hooks/useResource.js';
import Button from '@/components/ui/Button.jsx';

export function connectionStatus(result, api) {
  if (api?.failed) return 'Unknown';
  if (result.loading || api?.loading) return 'Checking';
  if (result.unavailable || (!api && result.failed)) return 'Unavailable';
  return result.failed || !result.data ? 'Unknown' : 'Connected';
}

const indicators = {
  Unknown: 'bg-muted',
  Checking: 'bg-warning motion-safe:animate-pulse',
  Unavailable: 'bg-danger',
  Connected: 'bg-success',
};

function Connection({ name, result, api }) {
  const status = connectionStatus(result, api);
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{name}</span>
      <span className="flex items-center gap-2 text-xs text-muted">
        <span className={'size-2 rounded-full ' + indicators[status]} />
        {status}
      </span>
    </div>
  );
}

function Sidebar({ api, database, checkAgain, close }) {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-sidebar">
      <div className="flex items-center justify-between px-6 py-7">
        <Link
          to="/"
          onClick={close}
          className="flex items-center gap-2.5 text-[22px] font-bold tracking-tight"
        >
          <img src="/signal.svg" alt="" width="34" height="34" />
          AlertLab
        </Link>
        {close && <Button icon={X} onClick={close} aria-label="Close navigation" />}
      </div>
      <nav aria-label="Main" className="grow px-3">
        {navigation.map(({ group, items }) => (
          <div className="mb-8" key={group}>
            <h2 className="mb-2 px-3 text-[10px] font-semibold tracking-[.14em] text-muted uppercase">
              {group}
            </h2>
            {items.map(({ path, label, icon: Icon }) => (
              <NavLink key={path} to={path} className="nav-item" onClick={close}>
                <Icon aria-hidden="true" size={18} />
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div role="status" className="mx-5 space-y-3 border-t border-border py-6 text-[13px]">
        <Connection name="API" result={api} />
        <Connection name="Database" result={database} api={api} />
        {(api.failed || database.failed) && (
          <Button icon={RefreshCw} onClick={checkAgain} disabled={api.loading || database.loading}>
            Check again
          </Button>
        )}
      </div>
    </div>
  );
}

export default function AppLayout() {
  const drawer = useRef(null);
  const main = useRef(null);
  const location = useLocation();
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((n) => n + 1);
  const [check, setCheck] = useState(0);
  const checkAgain = () => setCheck((n) => n + 1);
  const api = useResource(health, revision + check);
  const database = useResource(readiness, revision + check);
  const status = { api, database, checkAgain };
  // Query-only filter and policy changes must not steal keyboard focus.
  const routeKey = ['/history', '/simulate'].includes(location.pathname)
    ? location.pathname + (new URLSearchParams(location.search).get('from') ?? '')
    : location.key;
  useEffect(() => {
    drawer.current.close();
    if (location.hash || location.pathname !== '/' || routeKey !== 'default')
      main.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.hash, location.pathname, routeKey]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    function close() {
      drawer.current.close();
    }
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);
  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-10 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 hidden w-59 border-r border-border lg:block">
        <Sidebar {...status} />
      </aside>
      <div className="flex items-center gap-3 border-b border-border bg-sidebar px-4 py-3 lg:hidden">
        <Button
          icon={Menu}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          onClick={() => drawer.current.showModal()}
        />
        <img src="/signal.svg" alt="" width="26" height="26" />
        <span className="text-lg font-bold">AlertLab</span>
      </div>
      <dialog
        ref={drawer}
        aria-label="Navigation"
        className="h-dvh max-h-none w-72 bg-sidebar text-foreground backdrop:bg-black/65"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            drawer.current.close();
          }
        }}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        <Sidebar {...status} close={() => drawer.current.close()} />
      </dialog>
      <main id="content" ref={main} tabIndex={-1} className="outline-none lg:ml-59">
        <div className="mx-auto max-w-[1552px] space-y-5 p-4 sm:p-6 xl:px-8">
          <Outlet context={{ api, database, refresh, revision }} />
        </div>
      </main>
    </>
  );
}
