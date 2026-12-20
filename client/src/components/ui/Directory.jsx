import { useContext, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { publicError } from '@/api/management.js';
import useDirectory from '@/hooks/useDirectory.js';
import Button from '@/components/ui/Button.jsx';
import { Options, SearchInput } from '@/components/ui/Fields.jsx';
import { ConfirmDialog } from '@/components/ui/Modal.jsx';
import { Loading, Failure, Empty } from '@/components/ui/Panel.jsx';
import { Notify } from '@/components/ui/Toast.jsx';

export function Results({ directory: d, icon, empty, noMatch, filtered, children }) {
  if (d.loading) return <Loading className="h-44" />;
  if (d.failed)
    return (
      <Failure
        message={
          d.unavailable ? 'Database unavailable.' : 'Could not load records. Check your connection.'
        }
        retry={d.refresh}
      />
    );
  const {
    rows,
    pagination: { page, total, totalPages, limit },
  } = d.data;
  if (!rows.length)
    return <Empty icon={icon}>{filtered || d.query.search ? noMatch : empty}</Empty>;
  return (
    <>
      {children(rows)}
      <footer className="actions justify-between border-t border-border p-4 text-[13px] text-muted">
        <span>
          {total} {total === 1 ? 'record' : 'records'}
        </span>
        <div className="actions">
          <select
            aria-label="Rows per page"
            className="control w-auto"
            value={limit}
            onChange={(e) => d.change('limit', Number(e.target.value))}
          >
            {[5, 10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
          <Button
            icon={ChevronLeft}
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => d.change('page', page - 1)}
          />
          <span>
            {page} / {totalPages}
          </span>
          <Button
            icon={ChevronRight}
            aria-label="Next page"
            disabled={page >= totalPages}
            onClick={() => d.change('page', page + 1)}
          />
        </div>
      </footer>
    </>
  );
}

export default function Directory({
  resource,
  title,
  description,
  create,
  search,
  filters,
  columns,
  icon,
  kind,
  renderCells,
  overlay,
}) {
  const d = useDirectory(resource);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const notify = useContext(Notify);
  const filtered = filters.some(([key]) => d.query[key]);
  const engineer = kind === 'Engineer';
  function saved(message) {
    setError('');
    notify(message);
    d.refresh();
  }
  async function mutate(row, changes) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (changes) {
        const result = await resource.save(row._id, changes);
        saved(
          engineer
            ? 'Availability updated.'
            : result.isActive
              ? 'Policy activated.'
              : 'Policy deactivated.',
        );
      } else {
        await resource.remove(row._id);
        setDeleting(null);
        saved(kind + ' deleted.');
      }
    } catch (err) {
      setError(publicError(err, engineer && !changes ? 'deleteEngineer' : kind.toLowerCase()));
      if (err.response?.status === 404) {
        setDeleting(null);
        d.refresh();
      }
    } finally {
      setBusy(false);
    }
  }
  function actions(row, buttons) {
    return (
      <div className="actions justify-end">
        {buttons}
        <Button
          icon={Trash2}
          aria-label={'Delete ' + row.name}
          title="Delete"
          disabled={busy}
          onClick={() => {
            setError('');
            setDeleting(row);
          }}
        />
      </div>
    );
  }
  function status(row, key, items, tone) {
    return (
      <select
        className={'badge cursor-pointer ' + tone}
        disabled={busy}
        aria-label={(engineer ? 'Availability' : 'Status') + ' for ' + row.name}
        value={String(row[key])}
        onChange={(e) =>
          mutate(row, { [key]: engineer ? e.target.value : e.target.value === 'true' })
        }
      >
        <Options items={items} />
      </select>
    );
  }
  return (
    <>
      <title>{title + ' · AlertLab'}</title>
      <header className="actions justify-between">
        <div>
          <h1>{title}</h1>
          <p className="mt-1 text-muted">{description}</p>
        </div>
        <div className="actions">
          <Button
            icon={RefreshCw}
            disabled={busy || d.loading}
            onClick={() => {
              setError('');
              d.refresh();
            }}
          >
            Refresh
          </Button>
          <Button
            primary
            icon={Plus}
            {...create.props}
            disabled={create.props.to ? undefined : busy}
          >
            {create.label}
          </Button>
        </div>
      </header>
      {error && !deleting && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <section className="panel directory">
        <div className="actions p-4">
          <SearchInput directory={d} label={search} />
          {filters.map(([key, label, items]) => (
            <select
              className="control w-auto max-w-full"
              key={key}
              aria-label={label}
              value={d.query[key] ?? ''}
              onChange={(e) => d.change(key, e.target.value)}
            >
              <option value="">{label}</option>
              <Options items={items} />
            </select>
          ))}
          <Button icon={X} disabled={!filtered && !d.input} onClick={d.clear}>
            Clear filters
          </Button>
        </div>
        <Results
          directory={d}
          icon={icon}
          filtered={filtered}
          empty={'No ' + (engineer ? 'engineers' : 'policies') + ' yet.'}
          noMatch="No matching records. Try changing the filters."
        >
          {(rows) => (
            <table aria-label={title}>
              <thead>
                <tr>
                  {columns.map((label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const cells = renderCells(row, { actions, status, busy });
                  return (
                    <tr key={row._id}>
                      {cells.map((cell, i) =>
                        i === 0 ? (
                          <th scope="row" key={columns[i]}>
                            {cell}
                          </th>
                        ) : (
                          <td data-label={columns[i]} key={columns[i]}>
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Results>
      </section>
      {overlay?.(saved)}
      {deleting && (
        <ConfirmDialog
          title={'Delete ' + kind.toLowerCase() + '?'}
          busy={busy}
          error={error}
          onClose={() => {
            setDeleting(null);
            setError('');
          }}
          onConfirm={() => mutate(deleting)}
        >
          Delete <strong>{deleting.name}</strong> from the {engineer ? 'engineer' : 'policy'}{' '}
          directory? Historical simulation reports will be preserved.
        </ConfirmDialog>
      )}
    </>
  );
}
