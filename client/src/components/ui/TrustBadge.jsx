import { Icon } from './Icon';

export function TrustBadge({ score, variant = 'light' }) {
  const n = Number(score || 0);
  const isHigh = n >= 85;

  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-end gap-0.5 bg-white/75 backdrop-blur-sm border border-primary/10 px-3 py-1.5 rounded-2xl shrink-0">
        <span className="font-label text-[11px] text-on-surface-variant">Trust Score</span>
        <span className="font-headline text-title-md text-primary tabular-nums">{n}/100</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm tabular-nums border ${
        isHigh
          ? 'bg-secondary-container/75 text-on-secondary-container border-secondary/15'
          : n >= 65
          ? 'bg-warning-container text-on-warning-container border-warning/20'
          : 'bg-error-container text-on-error-container border-error/20'
      }`}
    >
      <Icon name="shield" filled={isHigh} className="text-[15px]" />
      <span>Trust {n}/100</span>
    </span>
  );
}
