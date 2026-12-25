import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Icon } from '../ui/Icon';

export function BottomNav({ wide = false }) {
  const { user } = useAuth();
  const { t } = useLanguage();

  const role = user?.role || 'farmer';

  const farmerItems = [
    { to: '/farmer', icon: 'home', label: t.navHome, end: true },
    { to: '/farmer/calculator', icon: 'calculate', label: t.navRates },
    { to: '/farmer/report', icon: 'add_circle', label: t.navReport },
    { to: '/farmer/compare', icon: 'storefront', label: t.navMandis },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const traderItems = [
    { to: '/trader', icon: 'handshake', label: t.navOffers, end: true },
    { to: '/trader/new', icon: 'add_circle', label: t.navCreate },
    { to: '/farmer/compare', icon: 'storefront', label: t.navMandis },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const adminItems = [
    { to: '/admin', icon: 'dashboard', label: t.navAdmin, end: true },
    { to: '/admin/queue', icon: 'fact_check', label: t.navQueue },
    { to: '/admin/flagged', icon: 'flag', label: t.navFlagged },
    { to: '/admin/rates', icon: 'price_change', label: t.navAll },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const items = role === 'admin' ? adminItems : role === 'trader' ? traderItems : farmerItems;
  const cols = items.length === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <nav
      aria-label="Primary navigation"
      className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full z-30 bg-surface-container-lowest border-t border-outline-variant/70 px-2 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] ${
        wide ? 'max-w-6xl lg:rounded-t-lg' : 'max-w-[430px]'
      }`}
    >
      <div className={`grid ${cols}`}>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 font-label text-label-sm transition-colors ${
                isActive ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={item.icon} filled={isActive} className="text-[22px]" />
                <span className="mt-0.5 truncate max-w-full">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
