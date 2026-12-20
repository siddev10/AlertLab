import { Route, createRoutesFromElements } from 'react-router';
import AppLayout from '@/components/layout/AppLayout.jsx';
import DashboardPage from '@/pages/DashboardPage.jsx';
import EngineersPage from '@/pages/EngineersPage.jsx';
import PoliciesPage from '@/pages/PoliciesPage.jsx';
import PolicyEditorPage from '@/pages/PolicyEditorPage.jsx';
import ToastProvider from '@/components/ui/Toast.jsx';
import SimulationPage from '@/pages/SimulationPage.jsx';
import HistoryPage from '@/pages/HistoryPage.jsx';
import ReportPage from '@/pages/ReportPage.jsx';
import { NotFound } from '@/pages/RoutePages.jsx';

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
    <Route path="/simulate" element={<SimulationPage />} />
    <Route path="/history" element={<HistoryPage />} />
    <Route path="/simulations/:id" element={<ReportPage />} />
    <Route path="*" element={<NotFound />} />
  </Route>,
);
