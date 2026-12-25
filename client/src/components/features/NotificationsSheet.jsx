import { timeAgo } from '../../utils/format';
import { Icon } from '../ui/Icon';

export function NotificationsSheet({ open, notifications, onClose, onMarkRead }) {
  if (!open) return null;

  const iconFor = (type) => {
    if (type === 'verified') return { name: 'verified', cls: 'bg-secondary-container text-on-secondary-container' };
    if (type === 'alert' || type === 'warning') return { name: 'warning', cls: 'bg-warning-container text-on-warning-container' };
    if (type === 'offer') return { name: 'handshake', cls: 'bg-surface-variant text-primary' };
    return { name: 'notifications', cls: 'bg-surface-container text-on-surface-variant' };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] max-h-[80vh] bg-surface rounded-t-xl sm:rounded-xl border border-outline-variant shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-outline-variant/60 flex items-center justify-between bg-surface-container-lowest">
          <h2 className="font-headline text-title-md text-on-surface">Notifications</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant"
            aria-label="Close notifications"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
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
                  className={`w-full text-left p-3 rounded-lg border flex items-start gap-3 transition-colors ${
                    n.is_read
                      ? 'bg-surface-container-lowest border-outline-variant/60 opacity-75'
                      : 'bg-surface-container-lowest border-primary/40 shadow-sm'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${ic.cls}`}>
                    <Icon name={ic.name} filled={n.type === 'verified'} className="text-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-title text-label-lg text-on-surface truncate">{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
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
