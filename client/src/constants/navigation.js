import { LayoutDashboard, Users, Workflow, Play, History } from 'lucide-react';

export const navigation = [
  { group: 'Overview', items: [{ path: '/', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    group: 'Configuration',
    items: [
      { path: '/engineers', label: 'Engineers', icon: Users },
      { path: '/policies', label: 'Escalation Policies', icon: Workflow },
    ],
  },
  {
    group: 'Simulation',
    items: [
      { path: '/simulate', label: 'Run Simulation', icon: Play },
      { path: '/history', label: 'History', icon: History },
    ],
  },
];
