import { Plus, Workflow, RefreshCw, ChevronRight } from 'lucide-react';
import { policies } from '@/api/management.js';
import useDirectory from '@/hooks/useDirectory.js';
import { Results } from '@/components/ui/Directory.jsx';
import { SearchInput } from '@/components/ui/Fields.jsx';
import Button from '@/components/ui/Button.jsx';
import { risks } from '@/constants/status.js';

const active = { list: (params, signal) => policies.list({ ...params, isActive: true }, signal) };
export default function PolicyPicker({ onSelect, all = false }) {
  const d = useDirectory(all ? policies : active, 5);
  return (
    <div className="space-y-3">
      <div
        className="actions"
        onKeyDown={(event) => {
          // Searching for a replacement must not submit the current incident.
          if (event.target.type === 'search' && event.key === 'Enter') event.preventDefault();
        }}
      >
        <SearchInput directory={d} label="Search policy or service" />
        <Button
          icon={RefreshCw}
          onClick={d.refresh}
          aria-label="Refresh policies"
          disabled={d.loading}
        />
      </div>
      <Results
        directory={d}
        icon={Workflow}
        empty={
          all ? (
            'No current policies.'
          ) : (
            <>
              No active policies.
              <Button icon={Plus} to="/policies/new">
                Create Policy
              </Button>
            </>
          )
        }
        noMatch="No matching policies. Try another search."
      >
        {(rows) => (
          <div className="divide-y divide-border rounded-lg border border-border">
            {rows.map((p) => (
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-3 p-3 text-left wrap-anywhere hover:bg-raised"
                key={p._id}
                onClick={() => onSelect(p)}
              >
                <span className="min-w-0 grow">
                  <strong>{p.name}</strong>
                  <span className="block text-xs text-muted">
                    {p.serviceName} · {p.targetMinutes} min target · {p.escalationLevels.length}{' '}
                    levels {!p.isActive && '· Inactive'}
                  </span>
                </span>
                <span className="badge" style={{ color: risks[p.severity].color }}>
                  {risks[p.severity].label}
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        )}
      </Results>
    </div>
  );
}
