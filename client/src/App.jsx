import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BrandMark } from './components/ui/BrandMark';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AdminOfficialRatesPage } from './pages/admin/AdminOfficialRatesPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { CompareMandisPage } from './pages/farmer/CompareMandisPage';
import { FarmerHomePage } from './pages/farmer/FarmerHomePage';
import { NetProfitCalculatorPage } from './pages/farmer/NetProfitCalculatorPage';
import { ReportPricePage } from './pages/farmer/ReportPricePage';
import { AuthPage, homeForRole } from './pages/shared/AuthPage';
import { ProfilePage } from './pages/shared/ProfilePage';
import { TraderDashboardPage } from './pages/trader/TraderDashboardPage';
import { TraderOfferFormPage } from './pages/trader/TraderOfferFormPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-sprout border border-leaf/20 shadow-pill flex items-center justify-center animate-pulse">
          <BrandMark className="w-9 h-9" />
        </div>
        <p className="font-label text-label-sm text-on-surface-variant">Loading KrishiMulya…</p>
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homeForRole(user.role)} replace />;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route
        path="/login"
        element={user ? <Navigate to={homeForRole(user.role)} replace /> : <AuthPage />}
      />

      {/* Farmer Panel (Traders/Admins can also inspect market comparison) */}
      <Route
        path="/farmer"
        element={
          <RequireRole roles={['farmer', 'admin']}>
            <FarmerHomePage />
          </RequireRole>
        }
      />
      <Route
        path="/farmer/compare"
        element={
          <RequireAuth>
            <CompareMandisPage />
          </RequireAuth>
        }
      />
      <Route
        path="/farmer/calculator"
        element={
          <RequireAuth>
            <NetProfitCalculatorPage />
          </RequireAuth>
        }
      />
      <Route
        path="/farmer/report"
        element={
          <RequireRole roles={['farmer', 'admin']}>
            <ReportPricePage />
          </RequireRole>
        }
      />

      {/* Trader / FPO Panel */}
      <Route
        path="/trader"
        element={
          <RequireRole roles={['trader', 'admin']}>
            <TraderDashboardPage />
          </RequireRole>
        }
      />
      <Route
        path="/trader/new"
        element={
          <RequireRole roles={['trader', 'admin']}>
            <TraderOfferFormPage />
          </RequireRole>
        }
      />

      {/* Admin Panel */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin']}>
            <AdminOverviewPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/queue"
        element={
          <RequireRole roles={['admin']}>
            <AdminReportsPage initialTab="pending" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/flagged"
        element={
          <RequireRole roles={['admin']}>
            <AdminReportsPage initialTab="flagged" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/rates"
        element={
          <RequireRole roles={['admin']}>
            <AdminOfficialRatesPage />
          </RequireRole>
        }
      />

      {/* Shared */}
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
