import { timeAgo } from '../../utils/format';
import { Icon } from '../ui/Icon';

export function NotificationsSheet({ open, notifications, onClose, onMarkRead, onMarkAllRead }) {
  if (!open) return null;
  const hasUnread = notifications.some((n) => !n.is_read);

  const iconFor = (type) => {
    if (type === 'verified') return { name: 'verified', cls: 'bg-secondary-container text-on-secondary-container' };
    if (type === 'alert' || type === 'warning') return { name: 'warning', cls: 'bg-warning-container text-on-warning-container' };
    if (type === 'offer') return { name: 'handshake', cls: 'bg-sprout text-primary' };
    return { name: 'notifications', cls: 'bg-surface-container-low text-on-surface-variant' };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-forest/30 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-[28px] border border-white/80 bg-surface shadow-nav sm:rounded-[24px] lg:max-h-[min(80dvh,720px)] lg:max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-outline-variant/60 flex items-center justify-between bg-white/90 gap-2">
          <h2 className="font-headline text-title-md text-primary">Notifications</h2>
          <div className="flex items-center gap-2">
            {hasUnread && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="font-label text-[12px] text-leaf hover:underline"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant"
              aria-label="Close notifications"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-2.5 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-on-surface-variant font-body text-body-md">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => {
              const ic = iconFor(n.type);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => !n.is_read && onMarkRead(n.id)}
                  className={`w-full text-left p-3.5 rounded-lg border flex items-start gap-3 transition-all ${
                    n.is_read
                      ? 'bg-white/80 border-outline-variant/50 opacity-75'
                      : 'bg-white border-leaf/30 shadow-card-soft'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${ic.cls}`}>
                    <Icon name={ic.name} filled={n.type === 'verified'} className="text-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-title text-label-lg text-primary truncate">{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-leaf shrink-0" />}
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant mt-0.5">{n.body}</p>
                    <p className="font-mono text-[11px] text-outline mt-1">{timeAgo(n.created_at)}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
