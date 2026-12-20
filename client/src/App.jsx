import { Route, createRoutesFromElements } from 'react-router';
import AppLayout from '@/components/layout/AppLayout.jsx';
import DashboardPage from '@/pages/DashboardPage.jsx';
import EngineersPage from '@/pages/EngineersPage.jsx';
import PoliciesPage from '@/pages/PoliciesPage.jsx';
import PolicyEditorPage from '@/pages/PolicyEditorPage.jsx';
import ToastProvider from '@/components/ui/Toast.jsx';
import { navigation } from '@/constants/navigation.js';
import { Placeholder, NotFound } from '@/pages/RoutePages.jsx';

export default createRoutesFromElements(
  <Route
    element={
      <ToastProvider>
        <AppLayout />
      </ToastProvider>
    }
  >
    <Route index element={<DashboardPage />} />
    <Route path="/engineers" element={<EngineersPage />} />
    <Route path="/policies" element={<PoliciesPage />} />
    <Route path="/policies/new" element={<PolicyEditorPage />} />
    <Route path="/policies/:id/edit" element={<PolicyEditorPage />} />
    {navigation
      .flatMap((group) => group.items)
      .filter((item) => ['/simulate', '/history'].includes(item.path))
      .map(({ path, label }) => (
        <Route key={path} path={path} element={<Placeholder title={label} />} />
      ))}
    <Route path="/simulations/:id" element={<Placeholder title="Simulation report" />} />
    <Route path="*" element={<NotFound />} />
  </Route>,
);
