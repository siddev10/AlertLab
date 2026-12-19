import { Route, Routes } from 'react-router';
import InitializationPage from '@/pages/InitializationPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<InitializationPage />} />
    </Routes>
  );
}
