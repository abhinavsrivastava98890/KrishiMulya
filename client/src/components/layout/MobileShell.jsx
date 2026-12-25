import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { NotificationsSheet } from '../features/NotificationsSheet';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';

export function MobileShell({ children, subtitle = null, wide = false, hideNav = false }) {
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
        className={`mx-auto min-h-screen bg-surface flex flex-col relative shadow-sm ${
          wide ? 'max-w-6xl' : 'max-w-[430px]'
        } ${hideNav ? 'pb-6' : 'pb-24'}`}
      >
        <AppHeader
          subtitle={subtitle}
          unreadCount={unreadCount}
          wide={wide}
          onOpenNotifications={() => {
            loadNotifications();
            setSheetOpen(true);
          }}
        />
        <main className={`flex-1 px-4 pt-4 ${wide ? 'max-w-6xl w-full mx-auto' : ''}`}>
          {children}
        </main>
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
