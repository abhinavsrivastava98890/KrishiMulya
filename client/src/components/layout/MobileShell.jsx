import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { NotificationsSheet } from '../features/NotificationsSheet';
import { BottomWaves } from '../ui/BrandMark';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';

export function MobileShell({
  children,
  subtitle = null,
  wide = false,
  hideNav = false,
  heroMode = false,
  heroContent = null,
}) {
  const { user } = useAuth();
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

  return (
    <div className="min-h-screen bg-surface-container">
      <div
        className={`mx-auto min-h-screen bg-surface flex flex-col relative overflow-x-clip shadow-[0_20px_60px_-20px_rgba(24,57,40,0.22)] ${
          wide ? 'max-w-6xl' : 'max-w-[430px]'
        } ${hideNav ? 'pb-8' : 'pb-28'}`}
      >
        {heroMode ? (
          <div className="relative">
            {heroContent}
            <div className="absolute top-0 left-0 right-0 z-30">
              <AppHeader
                subtitle={subtitle}
                unreadCount={unreadCount}
                wide={wide}
                floating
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
            wide={wide}
            onOpenNotifications={() => {
              loadNotifications();
              setSheetOpen(true);
            }}
          />
        )}

        <main
          className={`flex-1 relative z-10 ${heroMode ? 'px-4 pt-2' : 'px-4 pt-4'} ${
            wide ? 'max-w-6xl w-full mx-auto' : ''
          }`}
        >
          {children}
        </main>

        {/* Soft layered organic sage waves at the bottom */}
        <div
          className="pointer-events-none fixed bottom-0 left-1/2 -translate-x-1/2 w-full z-0 overflow-hidden max-h-[145px]"
          style={{ maxWidth: wide ? '72rem' : '430px' }}
        >
          <BottomWaves className="w-full h-[132px]" />
        </div>

        {!hideNav && <BottomNav wide={wide} />}
      </div>

      <NotificationsSheet
        open={sheetOpen}
        notifications={notifications}
        onClose={() => setSheetOpen(false)}
        onMarkRead={handleMarkRead}
      />
    </div>
  );
}
