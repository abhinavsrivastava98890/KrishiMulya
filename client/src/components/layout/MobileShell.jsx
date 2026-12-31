import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { NotificationsSheet } from '../features/NotificationsSheet';
import { VoiceAssistantFab } from '../assistant/VoiceAssistantFab';
import { BottomWaves } from '../ui/BrandMark';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';

export function MobileShell({
  children,
  subtitle = null,
  wide = false,
  hideNav = false,
  heroMode = false,
  dashboardHeader = false,
  heroContent = null,
}) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  // Unified top pill navigation on desktop for ALL 4 roles (matches phone BottomNav)
  const useTopHeaderNav = !hideNav;
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest('/api/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-dvh bg-surface-container">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col overflow-x-clip bg-surface shadow-[0_20px_60px_-20px_rgba(24,57,40,0.22)]">
        {heroMode ? (
          <div className="relative">
            {heroContent}
            <div
              className={
                dashboardHeader
                  ? 'fixed inset-x-0 top-0 z-30 mx-auto w-full max-w-[1600px]'
                  : 'absolute top-0 left-0 right-0 z-30'
              }
            >
              <AppHeader
                subtitle={subtitle}
                unreadCount={unreadCount}
                floating
                dashboard={dashboardHeader}
                dashboardNavigation={useTopHeaderNav}
                onOpenNotifications={() => {
                  loadNotifications();
                  setSheetOpen(true);
                }}
              />
            </div>
          </div>
        ) : (
          <AppHeader
            subtitle={subtitle}
            unreadCount={unreadCount}
            dashboard={dashboardHeader}
            dashboardNavigation={useTopHeaderNav}
            onOpenNotifications={() => {
              loadNotifications();
              setSheetOpen(true);
            }}
          />
        )}

        <div className={`relative z-10 flex flex-1 ${dashboardHeader ? 'lg:px-4 xl:px-4' : 'lg:px-6 xl:px-8'} ${hideNav ? 'pb-8' : 'pb-28 lg:pb-10'}`}>
          <main
            key={pathname}
            className={`km-page-enter mx-auto w-full min-w-0 flex-1 ${
              wide ? 'max-w-none' : 'max-w-[1200px]'
            } ${heroMode ? `px-4 pt-2 sm:px-6 ${dashboardHeader ? 'lg:px-4 lg:pt-4' : 'lg:px-8 lg:pt-8'}` : 'px-4 pt-4 sm:px-6 lg:px-8 lg:pt-8'}`}
          >
            {children}
          </main>
        </div>

        <div
          className="pointer-events-none fixed bottom-0 left-1/2 -translate-x-1/2 z-0 block w-full max-w-[430px] overflow-hidden max-h-[145px] lg:hidden"
        >
          <BottomWaves className="w-full h-[132px]" />
        </div>

        {!hideNav && <BottomNav />}
      </div>

      <NotificationsSheet
        open={sheetOpen}
        notifications={notifications}
        onClose={() => setSheetOpen(false)}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
      />

      {user && <VoiceAssistantFab />}
    </div>
  );
}
