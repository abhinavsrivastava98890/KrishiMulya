import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Icon } from '../ui/Icon';

export function AppHeader({ unreadCount = 0, onOpenNotifications, subtitle = null, wide = false }) {
  const { user, mode } = useAuth();
  const { t, toggleLanguage } = useLanguage();
  const locationLabel = subtitle || user?.district || 'Kanpur Dehat, UP';

  return (
    <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-outline-variant/50 px-4 py-3">
      <div className={`flex items-center justify-between gap-2 ${wide ? 'max-w-6xl mx-auto' : ''}`}>
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shadow-sm shrink-0">
            <Icon name="eco" filled className="text-[20px]" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-headline text-title-md text-on-surface leading-none truncate">
                {t.brand}
              </span>
              {mode === 'demo' && (
                <span className="px-1.5 py-0.5 rounded-sm bg-warning-container text-on-warning-container font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0">
                  Demo
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-on-surface-variant font-label text-label-sm mt-0.5 truncate">
              <Icon name="location_on" className="text-[14px] text-primary shrink-0" />
              <span className="truncate">{locationLabel}</span>
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label="Switch language"
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low transition-colors"
          >
            <Icon name="translate" className="text-[15px] text-primary" />
            <span>{t.langBadge}</span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors"
          >
            <Icon name="notifications" className="text-[20px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <Link
            to="/profile"
            aria-label="Profile"
            className="w-9 h-9 rounded-full overflow-hidden border border-outline-variant shrink-0 hover:ring-2 hover:ring-primary/40 transition-all"
          >
            <img
              src={user?.avatar_url || '/assets/farmer-avatar.webp'}
              alt={user?.full_name || 'User profile'}
              className="w-full h-full object-cover"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
