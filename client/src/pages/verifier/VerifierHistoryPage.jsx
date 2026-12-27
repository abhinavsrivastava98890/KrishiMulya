import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatINR, timeAgo } from '../../utils/format';

export function VerifierHistoryPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/verifier/history')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || { votesCast: 0, accurateVotes: 0, accuracyPct: null, trustScore: 60 };
  const votes = data?.votes || [];

  return (
    <MobileShell wide subtitle="Validator Accuracy & History">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-md text-primary">My Verification History</h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              Votes aligned with final consensus increase your trust score by +2
            </p>
          </div>
          <Link
            to="/verifier"
            className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm shadow-pill shrink-0"
          >
            <Icon name="fact_check" className="text-[17px]" />
            <span>Open Queue</span>
          </Link>
        </div>

        <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
          <div className="soft-surface-card rounded-[20px] p-3.5 sm:p-4 flex items-center justify-between sm:block">
            <span className="font-label text-[12px] text-on-surface-variant">Votes Resolved</span>
            <p className="font-display text-[24px] sm:text-[28px] font-semibold text-primary tabular-nums sm:mt-1">
              {stats.votesCast}
            </p>
          </div>
          <div className="glass-price-card rounded-[20px] p-3.5 sm:p-4 flex items-center justify-between sm:block">
            <span className="font-label text-[12px] text-on-surface-variant">Accuracy</span>
            <p className="font-display text-[24px] sm:text-[28px] font-semibold text-leaf tabular-nums sm:mt-1">
              {stats.accuracyPct !== null ? `${stats.accuracyPct}%` : '—'}
            </p>
          </div>
          <div className="soft-surface-card rounded-[20px] p-3.5 sm:p-4 flex items-center justify-between sm:block">
            <span className="font-label text-[12px] text-on-surface-variant">Trust Score</span>
            <p className="font-display text-[24px] sm:text-[28px] font-semibold text-primary tabular-nums sm:mt-1">
              {stats.trustScore}
            </p>
          </div>
        </section>

        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-44 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
        ) : votes.length === 0 ? (
          <div className="soft-surface-card rounded-[22px] p-8 text-center">
            <Icon name="how_to_vote" className="text-[40px] text-outline" />
            <p className="font-body text-body-md text-on-surface-variant mt-2">
              You have not cast any verification votes yet.
            </p>
          </div>
        ) : (
          <section className="soft-surface-card rounded-[20px] divide-y divide-outline-variant/60 overflow-hidden">
            {votes.map((v) => (
              <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[11px] uppercase ${
                        v.vote === 'up'
                          ? 'bg-sprout text-leaf'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      <Icon
                        name={v.vote === 'up' ? 'thumb_up' : 'thumb_down'}
                        className="text-[13px]"
                      />
                      {v.vote} ({v.voter_weight})
                    </span>
                    <span className="font-headline text-[14.5px] font-medium text-primary truncate">
                      {v.mandi_name} · {v.crop_name} (Grade {v.grade})
                    </span>
                  </div>
                  <p className="font-body text-[12px] text-on-surface-variant mt-1">
                    {v.price_per_q ? `${formatINR(v.price_per_q)}/q` : ''} · {timeAgo(v.created_at)}
                    {v.reason ? ` · "${v.reason}"` : ''}
                  </p>
                </div>
                <StatusBadge status={v.report_status} />
              </div>
            ))}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
