import { useContext, useId, useState } from 'react';
import { Notify } from '@/components/ui/Toast.jsx';
import { Users, UserPlus, ChevronDown } from 'lucide-react';
import { engineers } from '@/api/management.js';
import { availability, tones, shift } from '@/utils/engineer.js';
import useDirectory from '@/hooks/useDirectory.js';
import { Results } from '@/components/ui/Directory.jsx';
import { SearchInput } from '@/components/ui/Fields.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import Button from '@/components/ui/Button.jsx';
import EngineerDrawer from '@/components/engineers/EngineerDrawer.jsx';

function Identity({ person }) {
  return (
    <span className="flex min-w-0 grow flex-wrap items-center justify-between gap-2 text-left wrap-anywhere">
      <span>
        <strong>{person.name}</strong>
        <span className="block text-xs text-muted">
          {person.role} · {shift(person)} IST
        </span>
      </span>
      <span className={'badge ' + tones[person.availability]}>
        {availability[person.availability]}
      </span>
    </span>
  );
}
function Picker({ levels, onPick, onClose }) {
  const notify = useContext(Notify);
  const directory = useDirectory(engineers, 5);
  const [adding, setAdding] = useState(false);
  return (
    <Modal title="Select engineer" onClose={onClose}>
      <div className="actions p-4">
        <SearchInput directory={directory} label="Search name or email" />
        <Button icon={UserPlus} onClick={() => setAdding(true)}>
          Add Engineer
        </Button>
      </div>
      <Results
        directory={directory}
        icon={Users}
        noMatch="No matching engineers."
        empty="No engineers yet. Add an engineer to get started."
      >
        {(rows) =>
          rows.map((person) => {
            const assigned = levels.some((level) => level.engineerId === person._id);
            return (
              <button
                type="button"
                className="block w-full cursor-pointer border-t border-border p-4 hover:bg-raised focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
                key={person._id}
                disabled={assigned}
                onClick={() => onPick(person)}
              >
                <Identity person={person} />
                <span className="block text-left text-xs wrap-anywhere text-muted">
                  {person.email}
                  {assigned ? ' · Already assigned' : ''}
                </span>
              </button>
            );
          })
        }
      </Results>
      {adding && (
        <EngineerDrawer
          embedded
          onClose={() => setAdding(false)}
          onSaved={(person) => {
            onPick(person);
            notify('Engineer added and selected.');
          }}
        />
      )}
    </Modal>
  );
}
export default function EngineerSelector({ level, levels, onChange, error }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const person = level.engineer;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        Engineer
      </label>
      <button
        type="button"
        id={id}
        aria-haspopup="dialog"
        aria-invalid={!!error}
        aria-describedby={id + '-selection' + (error ? ' ' + id + '-error' : '')}
        className="control flex cursor-pointer items-center justify-between gap-2 py-2.5 hover:border-slate-500"
        onClick={() => setOpen(true)}
      >
        <span id={id + '-selection'} className="min-w-0 grow text-left">
          {person ? (
            <Identity person={person} />
          ) : level.engineerId ? (
            'Missing engineer · choose replacement'
          ) : (
            'Select engineer'
          )}
        </span>
        <ChevronDown size={16} />
      </button>
      {error && (
        <p id={id + '-error'} className="text-xs text-danger">
          {error}
        </p>
      )}
      {person && person.availability !== 'available' && (
        <p className="text-xs text-warning">
          This responder will be skipped while {availability[person.availability].toLowerCase()}.
        </p>
      )}
      {open && (
        <Picker
          levels={levels}
          onClose={() => setOpen(false)}
          onPick={(engineer) => {
            onChange({ engineer, engineerId: engineer._id });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
