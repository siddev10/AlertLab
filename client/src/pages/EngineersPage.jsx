import { useState } from 'react';
import { Users, Pencil } from 'lucide-react';
import { engineers } from '@/api/management.js';
import Directory from '@/components/ui/Directory.jsx';
import Button from '@/components/ui/Button.jsx';
import EngineerDrawer from '@/components/engineers/EngineerDrawer.jsx';
import { roles, availability, tones, shift } from '@/utils/engineer.js';

export default function EngineersPage() {
  const [editor, setEditor] = useState(null);
  return (
    <Directory
      resource={engineers}
      kind="Engineer"
      title="Engineers"
      icon={Users}
      description="Manage responders, availability and on-call schedules."
      create={{ label: 'Add Engineer', props: { onClick: () => setEditor({}) } }}
      search="Search name or email"
      filters={[
        ['role', 'All roles', roles],
        ['availability', 'All availability', availability],
      ]}
      columns={['Engineer', 'Role', 'Availability', 'Working shift (IST)', 'Actions']}
      renderCells={(row, { status, actions, busy }) => [
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-500/15 text-xs font-semibold text-indigo"
          >
            {row.name
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => word[0])
              .join('')
              .toUpperCase()}
          </span>
          <div>
            {row.name}
            <p className="mt-0.5 text-xs font-normal text-muted">{row.email}</p>
          </div>
        </div>,
        row.role,
        status(row, 'availability', availability, tones[row.availability]),
        shift(row),
        actions(
          row,
          <Button
            icon={Pencil}
            disabled={busy}
            title="Edit"
            aria-label={'Edit ' + row.name}
            onClick={() => setEditor({ original: row })}
          />,
        ),
      ]}
      overlay={(saved) =>
        editor && (
          <EngineerDrawer
            {...editor}
            onClose={() => setEditor(null)}
            onSaved={() => {
              setEditor(null);
              saved(editor.original ? 'Engineer updated.' : 'Engineer added.');
            }}
          />
        )
      }
    />
  );
}
