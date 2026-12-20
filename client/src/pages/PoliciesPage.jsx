import { useState } from 'react';
import { Workflow, Eye, Pencil, Play } from 'lucide-react';
import Directory from '@/components/ui/Directory.jsx';
import Button from '@/components/ui/Button.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import { risks } from '@/constants/status.js';
import { activeLabels, severities, channels } from '@/utils/policy.js';
import { availability } from '@/utils/engineer.js';
import { policies } from '@/api/management.js';

function Preview({ policy, onClose }) {
  return (
    <Modal title="Policy details" onClose={onClose}>
      <div className="space-y-4 p-5 wrap-anywhere">
        <h3 className="text-lg font-semibold">{policy.name}</h3>
        <p>
          {policy.serviceName} · {severities[policy.severity]} · {activeLabels[policy.isActive]}
        </p>
        <p className="text-muted">Acknowledgement target: {policy.targetMinutes} min</p>
        <ol>
          {policy.escalationLevels.map(
            ({ engineerId, engineer, timeoutMinutes, channel }, index) => (
              <li key={engineerId} className="border-t border-border py-3">
                <strong>
                  {index + 1}. {engineer?.name ?? 'Missing engineer'}
                </strong>
                {engineer && (
                  <p className="text-muted">
                    {engineer.role} · {availability[engineer.availability]}
                  </p>
                )}
                {channels[channel]} · {timeoutMinutes} min
              </li>
            ),
          )}
        </ol>
        {policy.isActive && (
          <Button primary icon={Play} to={'/simulate?policyId=' + policy._id}>
            Run Simulation
          </Button>
        )}{' '}
        <Button icon={Pencil} to={'/policies/' + policy._id + '/edit'}>
          Edit policy
        </Button>
      </div>
    </Modal>
  );
}
export default function PoliciesPage() {
  const [preview, setPreview] = useState(null);
  return (
    <Directory
      resource={policies}
      kind="Policy"
      title="Escalation Policies"
      description="Configure how incidents move between responders."
      icon={Workflow}
      create={{ label: 'Create Policy', props: { to: '/policies/new' } }}
      search="Search policy or service"
      filters={[
        ['severity', 'All severities', severities],
        ['isActive', 'All statuses', activeLabels],
      ]}
      columns={['Policy', 'Service', 'Severity', 'Levels', 'Ack. target', 'Status', 'Actions']}
      renderCells={(row, { status, actions }) => [
        row.name,
        row.serviceName,
        <span className="badge" style={{ color: risks[row.severity].color }}>
          {severities[row.severity]}
        </span>,
        row.escalationLevels.length,
        row.targetMinutes + ' min',
        status(row, 'isActive', activeLabels, row.isActive ? 'text-success' : 'text-muted'),
        actions(
          row,
          <>
            <Button
              icon={Eye}
              title="View"
              aria-label={'View ' + row.name}
              onClick={() => setPreview(row)}
            />
            <Button
              icon={Pencil}
              title="Edit"
              aria-label={'Edit ' + row.name}
              to={'/policies/' + row._id + '/edit'}
            />
          </>,
        ),
      ]}
      overlay={() => preview && <Preview policy={preview} onClose={() => setPreview(null)} />}
    />
  );
}
