import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BrandMark } from './components/ui/BrandMark';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthPage, homeForRole } from './pages/shared/AuthPage';

const AdminAuditPage = lazy(() =>
  import('./pages/admin/AdminAuditPage').then((m) => ({ default: m.AdminAuditPage }))
);
const AdminCatalogPage = lazy(() =>
  import('./pages/admin/AdminCatalogPage').then((m) => ({ default: m.AdminCatalogPage }))
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminSyncPage = lazy(() =>
  import('./pages/admin/AdminSyncPage').then((m) => ({ default: m.AdminSyncPage }))
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage }))
);
const VerifierHistoryPage = lazy(() =>
  import('./pages/verifier/VerifierHistoryPage').then((m) => ({ default: m.VerifierHistoryPage }))
);
const VerifierQueuePage = lazy(() =>
  import('./pages/verifier/VerifierQueuePage').then((m) => ({ default: m.VerifierQueuePage }))
);
const CompareMandisPage = lazy(() =>
  import('./pages/farmer/CompareMandisPage').then((m) => ({ default: m.CompareMandisPage }))
);
const MandiTradersPage = lazy(() =>
  import('./pages/farmer/MandiTradersPage').then((m) => ({ default: m.MandiTradersPage }))
);
const FarmerHomePage = lazy(() =>
  import('./pages/farmer/FarmerHomePage').then((m) => ({ default: m.FarmerHomePage }))
);
const FarmerInquiriesPage = lazy(() =>
  import('./pages/farmer/FarmerInquiriesPage').then((m) => ({ default: m.FarmerInquiriesPage }))
);
const NetProfitCalculatorPage = lazy(() =>
  import('./pages/farmer/NetProfitCalculatorPage').then((m) => ({ default: m.NetProfitCalculatorPage }))
);
const ReportPricePage = lazy(() =>
  import('./pages/farmer/ReportPricePage').then((m) => ({ default: m.ReportPricePage }))
);
const ArbitrageDashboardPage = lazy(() =>
  import('./pages/shared/ArbitrageDashboardPage').then((m) => ({ default: m.ArbitrageDashboardPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/shared/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const TraderDashboardPage = lazy(() =>
  import('./pages/trader/TraderDashboardPage').then((m) => ({ default: m.TraderDashboardPage }))
);
const TraderRatesPage = lazy(() =>
  import('./pages/trader/TraderRatesPage').then((m) => ({ default: m.TraderRatesPage }))
);
const TraderOfferFormPage = lazy(() =>
  import('./pages/trader/TraderOfferFormPage').then((m) => ({ default: m.TraderOfferFormPage }))
);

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
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route
        path="/login"
        element={user ? <Navigate to={homeForRole(user.role)} replace /> : <AuthPage />}
      />

      {/* Farmer Panel (Verifiers are trusted farmers who keep Farmer access) */}
      <Route
        path="/farmer"
        element={
          <RequireRole roles={['farmer', 'verifier']}>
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
        path="/farmer/inquiries"
        element={
          <RequireRole roles={['farmer', 'verifier']}>
            <FarmerInquiriesPage />
          </RequireRole>
        }
      />
      <Route
        path="/prices"
        element={
          <RequireAuth>
            <CompareMandisPage />
          </RequireAuth>
        }
      />
      <Route
        path="/prices/:mandiId"
        element={
          <RequireAuth>
            <MandiTradersPage />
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
          <RequireRole roles={['farmer', 'verifier']}>
            <ReportPricePage />
          </RequireRole>
        }
      />

      {/* Community Verifier Panel (also accessible to trust>=80 farmers & traders) */}
      <Route
        path="/verifier"
        element={
          <RequireAuth>
            <VerifierQueuePage />
          </RequireAuth>
        }
      />
      <Route
        path="/verifier/history"
        element={
          <RequireAuth>
            <VerifierHistoryPage />
          </RequireAuth>
        }
      />

      {/* Trader / FPO Panel (commercial — Admin locked out) */}
      <Route
        path="/trader"
        element={
          <RequireRole roles={['trader']}>
            <TraderDashboardPage />
          </RequireRole>
        }
      />
      <Route
        path="/trader/rates"
        element={
          <RequireRole roles={['trader']}>
            <TraderRatesPage />
          </RequireRole>
        }
      />
      <Route
        path="/trader/new"
        element={
          <RequireRole roles={['trader']}>
            <TraderOfferFormPage />
          </RequireRole>
        }
      />

      {/* Minimal System Admin Governance Panel (no price edit / report review) */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin']}>
            <AdminOverviewPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/sync"
        element={
          <RequireRole roles={['admin']}>
            <AdminSyncPage />
          </RequireRole>
        }
      />
      <Route path="/admin/rates" element={<Navigate to="/admin/sync" replace />} />
      <Route
        path="/admin/catalog"
        element={
          <RequireRole roles={['admin']}>
            <AdminCatalogPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/users"
        element={
          <RequireRole roles={['admin']}>
            <AdminUsersPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <RequireRole roles={['admin']}>
            <AdminAuditPage />
          </RequireRole>
        }
      />

      {/* Shared */}
      <Route path="/arbitrage" element={<ArbitrageDashboardPage />} />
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
    </Suspense>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
