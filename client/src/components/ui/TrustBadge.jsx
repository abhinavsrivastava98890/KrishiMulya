import { Icon } from './Icon';

export function TrustBadge({ score, variant = 'light' }) {
  const n = Number(score || 0);
  const isHigh = n >= 85;

  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-end gap-0.5 bg-primary-container px-3 py-2 rounded-md shrink-0">
        <span className="font-label text-label-sm text-on-primary-container">Trust Score</span>
        <span className="font-headline text-title-md text-on-primary tabular-nums">{n}/100</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm tabular-nums ${
        isHigh
          ? 'bg-surface-variant text-primary'
          : n >= 65
          ? 'bg-warning-container text-on-warning-container'
          : 'bg-error-container text-on-error-container'
      }`}
    >
      <Icon name="shield" filled={isHigh} className="text-[15px]" />
      <span>Trust {n}/100</span>
    </span>
  );
}
