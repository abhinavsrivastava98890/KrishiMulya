import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Icon } from '../ui/Icon';
import { useNavigation } from './BottomNav';

export function AppHeader({
  unreadCount = 0,
  onOpenNotifications,
  subtitle = null,
  floating = false,
  dashboard = false,
  dashboardNavigation = dashboard,
}) {
  const { lang, setLanguage, t } = useLanguage();
  const navItems = useNavigation();

  const selectLang = (target) => {
    if (lang !== target) setLanguage(target);
  };

  return (
    <header
      className={
        floating
          ? 'sticky top-0 z-30 px-3.5 pt-5 pointer-events-none sm:px-6 lg:px-8 lg:pt-6'
          : 'sticky top-0 z-30 px-3.5 pt-4 pointer-events-none sm:px-6 lg:px-8 lg:pt-6'
      }
    >
      <div className="glass-header-pill pointer-events-auto mx-auto flex min-h-[52px] w-full max-w-[1504px] items-center justify-between gap-3 rounded-full px-4 py-1.5 sm:px-5 lg:min-h-[60px] lg:px-6">
        {/* Pure typographic wordmark (no logo icon) */}
        <Link
          to="/"
          className={`flex min-w-0 group focus:outline-none ${
            dashboard ? 'items-center gap-2.5' : 'flex-col'
          }`}
        >
          <span className="font-headline text-[18px] tracking-[-0.02em] leading-none truncate">
            {lang === 'hi' ? (
              <span className="font-semibold text-[#183928]">{t.brand}</span>
            ) : (
              <>
                <span className="font-semibold text-[#183928]">Krishi</span>
                <span className="font-normal text-[#4A8C3C] group-hover:text-[#3A752E] transition-colors">
                  Mulya
                </span>
              </>
            )}
          </span>
          {subtitle && (
            <span className="text-[10.5px] font-normal text-[#5A6D61] truncate mt-1 leading-none">
              {subtitle}
            </span>
          )}
        </Link>

        {/* Unified role-aware navigation (identical routes, labels & icons as phone BottomNav) */}
        {dashboardNavigation && (
          <nav
            aria-label="Primary navigation"
            className="hidden flex-1 items-center justify-center gap-2 lg:flex"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-label text-[14px] transition-all ${
                    isActive
                      ? 'bg-[#E7F0DF]/90 text-[#183928] font-medium'
                      : 'text-[#536559] font-normal hover:bg-[#F1F4EA] hover:text-[#183928]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={item.icon} filled={isActive} className="text-[19px]" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
            <NavLink
              to="/arbitrage"
              className={({ isActive }) =>
                `relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-label text-[14px] transition-all ${
                  isActive
                    ? 'bg-[#E7F0DF]/90 text-[#183928] font-medium'
                    : 'text-[#536559] font-normal hover:bg-[#F1F4EA] hover:text-[#183928]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name="swap_horiz" filled={isActive} className="text-[19px]" />
                  <span className="whitespace-nowrap">{lang === 'hi' ? 'आर्बिट्राज' : 'Arbitrage'}</span>
                </>
              )}
            </NavLink>
          </nav>
        )}

        {/* Segmented language control + tactile notification button */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center p-[3px] rounded-full bg-[#183928]/[0.055] border border-[#183928]/[0.05]"
          >
            <button
              type="button"
              onClick={() => selectLang('en')}
              aria-pressed={lang === 'en'}
              className={`h-[30px] px-2.5 rounded-full font-label text-[11px] leading-none transition-all ${
                lang === 'en'
                  ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                  : 'text-[#536559] font-normal hover:text-[#183928]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => selectLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`h-[30px] px-2.5 rounded-full font-label text-[11px] leading-none transition-all ${
                lang === 'hi'
                  ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                  : 'text-[#536559] font-normal hover:text-[#183928]'
              }`}
            >
              हिं
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#183928]/[0.07] bg-white/80 text-[#183928] shadow-[0_2px_8px_-3px_rgba(24,57,40,0.14)] transition-all hover:border-[#4A8C3C]/30 hover:bg-white active:scale-[0.95]"
          >
            <Icon name="notifications" className="text-[20px]" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-[7px] right-[8px] w-[7px] h-[7px] rounded-full bg-[#C93B2B] ring-[1.5px] ring-white"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
