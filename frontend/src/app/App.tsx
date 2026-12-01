import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { LoadingState } from '../components/Feedback';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { HistoryPage } from '../features/history/HistoryPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { RecommendPage } from '../features/recommend/RecommendPage';
import { ResultsPage } from '../features/results/ResultsPage';

function RequireAuth() {
  const { user, restoring } = useAuth();
  const location = useLocation();
  if (restoring) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <LoadingState label="Abrindo sua sessão…" />
      </div>
    );
  }
  if (!user)
    return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="recomendar" element={<RecommendPage />} />
          <Route path="recomendacoes/:id" element={<ResultsPage />} />
          <Route path="historico" element={<HistoryPage />} />
          <Route path="perfil" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
