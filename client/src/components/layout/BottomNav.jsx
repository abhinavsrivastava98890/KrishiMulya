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
    { to: '/farmer/compare', icon: 'bar_chart', label: t.navRates },
    { to: '/farmer/calculator', icon: 'calculate', label: t.navProfit },
    { to: '/farmer/report', icon: 'add_a_photo', label: t.navReport },
    { to: '/profile', icon: 'person', label: t.navProfile },
  ];

  const traderItems = [
    { to: '/trader', icon: 'handshake', label: t.navOffers, end: true },
    { to: '/trader/new', icon: 'add_circle', label: t.navCreate },
    { to: '/farmer/compare', icon: 'compare_arrows', label: t.navMandis },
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
    <div
      className={`fixed bottom-3 left-1/2 -translate-x-1/2 w-full z-30 px-3 pointer-events-none ${
        wide ? 'max-w-6xl' : 'max-w-[430px]'
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className="glass-nav-pill pointer-events-auto rounded-[28px] px-2 pt-2 pb-1.5"
      >
        <div className={`grid ${cols}`}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center py-0.5 rounded-2xl font-label text-[11px] transition-colors ${
                  isActive ? 'text-[#183928] font-medium' : 'text-[#536559] font-normal hover:text-[#183928]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    name={item.icon}
                    filled={isActive}
                    className={`text-[23px] transition-transform ${isActive ? 'scale-105' : ''}`}
                  />
                  <span className="mt-0.5 truncate max-w-full leading-tight">{item.label}</span>
                  <span
                    className="mt-1 h-[3px] w-8 rounded-full transition-all"
                    style={{
                      backgroundColor: isActive ? '#4A8C3C' : 'transparent',
                    }}
                  />
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
