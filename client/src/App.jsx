import { Route, Routes } from 'react-router';
import AppLayout from '@/components/layout/AppLayout.jsx';
import DashboardPage from '@/pages/DashboardPage.jsx';
import { navigation } from '@/constants/navigation.js';
import { Placeholder, NotFound } from '@/pages/RoutePages.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        {navigation
          .flatMap((group) => group.items)
          .filter((item) => item.path !== '/')
          .map(({ path, label }) => (
            <Route key={path} path={path} element={<Placeholder title={label} />} />
          ))}
        <Route path="/simulations/:id" element={<Placeholder title="Simulation report" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
