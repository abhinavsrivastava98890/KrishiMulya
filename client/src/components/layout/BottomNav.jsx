import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Icon } from '../ui/Icon';

function navigationItems(role, t) {
  const farmerItems = [
    { to: '/farmer', icon: 'home', label: t.navHome, end: true },
    { to: '/farmer/compare', icon: 'bar_chart', label: t.navRates },
    { to: '/farmer/calculator', icon: 'calculate', label: t.navProfit },
    { to: '/farmer/report', icon: 'add_a_photo', label: t.navReport },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const traderItems = [
    { to: '/trader', icon: 'dashboard', label: t.navDashboard || 'Dashboard', end: true },
    { to: '/trader/rates', icon: 'handshake', label: t.navOffers, end: true },
    { to: '/trader/new', icon: 'add_circle', label: t.navCreate },
    { to: '/farmer/compare', icon: 'compare_arrows', label: t.navMandis },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const verifierItems = [
    { to: '/verifier', icon: 'fact_check', label: t.navQueue || 'Queue', end: true },
    { to: '/verifier/history', icon: 'history', label: t.navHistory || 'History' },
    { to: '/farmer/compare', icon: 'bar_chart', label: t.navRates },
    { to: '/farmer/report', icon: 'add_a_photo', label: t.navReport },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  // Kept strictly at 5 items so mobile BottomNav grid-cols-5 stays crisp
  const adminItems = [
    { to: '/admin', icon: 'dashboard', label: t.navAdmin, end: true },
    { to: '/admin/sync', icon: 'sync', label: t.navSync || 'Sync' },
    { to: '/admin/catalog', icon: 'store', label: t.navCatalog || 'Catalog' },
    { to: '/admin/users', icon: 'manage_accounts', label: t.navUsers || 'Users' },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  if (role === 'admin') return adminItems;
  if (role === 'verifier') return verifierItems;
  if (role === 'trader') return traderItems;
  return farmerItems;
}

export function useNavigation() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const role = user?.role || 'farmer';

  return navigationItems(role, t);
}

function NavigationLink({ item, desktop = false }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        desktop
          ? `group flex items-center gap-3 rounded-2xl px-3.5 py-3 font-label text-[13px] transition-colors ${
              isActive
                ? 'bg-sprout text-primary font-semibold shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
            }`
          : `relative flex min-h-[48px] flex-col items-center justify-center rounded-2xl py-0.5 font-label text-[11px] transition-all active:scale-95 ${
              isActive ? 'text-[#183928] font-medium' : 'text-[#536559] font-normal hover:text-[#183928]'
            }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            name={item.icon}
            filled={isActive}
            className={desktop ? 'text-[21px]' : `text-[23px] transition-transform ${isActive ? 'scale-105' : ''}`}
          />
          <span className={desktop ? 'min-w-0 truncate' : 'mt-0.5 truncate max-w-full leading-tight'}>
            {item.label}
          </span>
          {!desktop && (
            <span
              className="mt-1 h-[3px] w-8 rounded-full transition-all"
              style={{ backgroundColor: isActive ? '#4A8C3C' : 'transparent' }}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

export function BottomNav() {
  const items = useNavigation();
  const cols = items.length === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <div className="pointer-events-none fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] sm:max-w-[540px] -translate-x-1/2 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden">
      <nav
        aria-label="Primary navigation"
        className="glass-nav-pill pointer-events-auto rounded-[28px] px-2 pt-2 pb-1.5"
      >
        <div className={`grid ${cols}`}>
          {items.map((item) => <NavigationLink key={item.to} item={item} />)}
        </div>
      </nav>
    </div>
  );
}
