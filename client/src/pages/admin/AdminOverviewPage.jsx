import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';

export function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/overview')
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const counts = data?.counts || {
    pending: 0,
    flagged: 0,
    verified: 0,
    activeOffers: 0,
    total: 0,
  };

  return (
    <MobileShell wide subtitle="Admin Moderation Desk">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">Admin Overview</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Verify receipts, review anomaly-flagged rates &amp; manage Agmarknet baselines
            </p>
          </div>
          <Link
            to="/admin/queue"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-primary text-on-primary font-label text-label-lg self-start sm:self-auto"
          >
            <Icon name="fact_check" className="text-[18px]" />
            <span>Open Verification Queue</span>
          </Link>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/admin/queue"
            className="bg-surface-container-lowest rounded-lg p-4 border-2 border-primary/25 shadow-sm hover:border-primary transition"
          >
            <div className="flex items-center justify-between text-primary">
              <span className="font-label text-label-sm">Pending Review</span>
              <Icon name="schedule" className="text-[20px]" />
            </div>
            <p className="font-display text-display-lg-mobile text-primary tabular-nums mt-2">
              {loading ? '—' : counts.pending}
            </p>
          </Link>

          <Link
            to="/admin/flagged"
            className="bg-warning-container/60 rounded-lg p-4 border-2 border-warning/40 shadow-sm hover:border-warning transition"
          >
            <div className="flex items-center justify-between text-on-warning-container">
              <span className="font-label text-label-sm">Suspicious Flagged</span>
              <Icon name="flag" filled className="text-[20px]" />
            </div>
            <p className="font-display text-display-lg-mobile text-on-warning-container tabular-nums mt-2">
              {loading ? '—' : counts.flagged}
            </p>
          </Link>

          <div className="bg-primary text-on-primary rounded-lg p-4 shadow-sm">
            <div className="flex items-center justify-between text-on-primary-container">
              <span className="font-label text-label-sm">Verified Reports</span>
              <Icon name="verified" filled className="text-[20px] text-secondary-container" />
            </div>
            <p className="font-display text-display-lg-mobile text-secondary-container tabular-nums mt-2">
              {loading ? '—' : counts.verified}
            </p>
          </div>

          <div className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-label text-label-sm">Active FPO Offers</span>
              <Icon name="handshake" className="text-[20px] text-secondary" />
            </div>
            <p className="font-display text-display-lg-mobile text-on-surface tabular-nums mt-2">
              {loading ? '—' : counts.activeOffers}
            </p>
          </div>
        </section>

        {/* Chart + Quick Links */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-3">
            <h2 className="font-title text-title-md text-on-surface">
              Submission Health by Mandi
            </h2>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.mandiChart || []} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0DDD6" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#404941' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#404941' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="verified" name="Verified" stackId="a" fill="#003B1B" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" stackId="a" fill="#AEF35E" />
                  <Bar dataKey="flagged" name="Flagged" stackId="a" fill="#B56100" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              to="/admin/queue"
              className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 hover:border-primary flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-surface-variant text-primary flex items-center justify-center shrink-0">
                <Icon name="receipt_long" className="text-[22px]" />
              </div>
              <div>
                <p className="font-title text-title-md text-on-surface">Price Verification Queue</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Preview slips &amp; approve farmer submissions
                </p>
              </div>
            </Link>

            <Link
              to="/admin/flagged"
              className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 hover:border-warning flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <Icon name="gpp_maybe" className="text-[22px]" />
              </div>
              <div>
                <p className="font-title text-title-md text-on-surface">Suspicious Reports</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Inspect outliers &amp; duplicate receipt hashes
                </p>
              </div>
            </Link>

            <Link
              to="/admin/rates"
              className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 hover:border-primary flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-secondary-container/50 text-secondary flex items-center justify-center shrink-0">
                <Icon name="price_change" className="text-[22px]" />
              </div>
              <div>
                <p className="font-title text-title-md text-on-surface">Official Agmarknet Rates</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Update government benchmark rates live
                </p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </MobileShell>
  );
}
