import { Icon } from './Icon';

const STYLES = {
  verified: {
    cls: 'bg-secondary-container text-on-secondary-container border border-secondary/15',
    icon: 'verified',
    label: 'Verified',
  },
  pending: {
    cls: 'bg-surface-variant text-primary border border-primary/10',
    icon: 'schedule',
    label: 'Pending',
  },
  flagged: {
    cls: 'bg-warning-container text-on-warning-container border border-warning/20',
    icon: 'flag',
    label: 'Suspicious',
  },
  rejected: {
    cls: 'bg-error-container text-on-error-container border border-error/20',
    icon: 'cancel',
    label: 'Rejected',
  },
};

export function StatusBadge({ status, label }) {
  const cfg = STYLES[status] || STYLES.pending;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${cfg.cls}`}
    >
      <Icon name={cfg.icon} filled={status === 'verified'} className="text-[14px]" />
      <span>{label || cfg.label}</span>
    </span>
  );
}
