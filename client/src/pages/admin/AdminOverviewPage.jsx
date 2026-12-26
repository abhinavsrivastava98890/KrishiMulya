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
      <div className="flex flex-col gap-5 lg:gap-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-lg text-primary">Admin Overview</h1>
            <p className="font-body text-[13.5px] text-on-surface-variant">
              Verify receipts, review anomaly-flagged rates &amp; manage Agmarknet baselines
            </p>
          </div>
          <Link
            to="/admin/queue"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-lg self-start sm:self-auto"
          >
            <Icon name="fact_check" className="text-[18px]" />
            <span>Open Verification Queue</span>
          </Link>
        </div>

        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <Link
            to="/admin/queue"
            className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between text-primary">
              <span className="font-label text-[12px] text-on-surface-variant">Pending Review</span>
              <Icon name="schedule" className="text-[20px] text-primary" />
            </div>
            <p className="font-display text-[32px] leading-tight font-semibold text-primary tabular-nums mt-2">
              {loading ? '—' : counts.pending}
            </p>
          </Link>

          <Link
            to="/admin/flagged"
            className="rounded-[20px] p-4 bg-warning-container/80 border border-warning/25 shadow-card-soft hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between text-on-warning-container">
              <span className="font-label text-[12px]">Suspicious Flagged</span>
              <Icon name="flag" filled className="text-[20px]" />
            </div>
            <p className="font-display text-[32px] leading-tight font-semibold text-on-warning-container tabular-nums mt-2">
              {loading ? '—' : counts.flagged}
            </p>
          </Link>

          <div className="glass-price-card rounded-[20px] p-4">
            <div className="flex items-center justify-between text-leaf">
              <span className="font-label text-[12px] text-on-surface-variant">Verified Reports</span>
              <Icon name="verified" filled className="text-[20px] text-leaf" />
            </div>
            <p className="font-display text-[32px] leading-tight font-semibold text-leaf tabular-nums mt-2">
              {loading ? '—' : counts.verified}
            </p>
          </div>

          <div className="soft-surface-card rounded-[20px] p-4">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-label text-[12px]">Active FPO Offers</span>
              <Icon name="handshake" className="text-[20px] text-leaf" />
            </div>
            <p className="font-display text-[32px] leading-tight font-semibold text-primary tabular-nums mt-2">
              {loading ? '—' : counts.activeOffers}
            </p>
          </div>
        </section>

        {/* Chart + Quick Links */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          <div className="lg:col-span-2 soft-surface-card rounded-[22px] p-4 flex flex-col gap-3">
            <h2 className="font-headline text-title-md text-primary">
              Submission Health by Mandi
            </h2>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.mandiChart || []} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E6DA" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#536559' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#536559' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="verified" name="Verified" stackId="a" fill="#183928" />
                  <Bar dataKey="pending" name="Pending" stackId="a" fill="#88BA62" />
                  <Bar dataKey="flagged" name="Flagged" stackId="a" fill="#B25E00" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              to="/admin/queue"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-sprout text-primary flex items-center justify-center shrink-0">
                <Icon name="receipt_long" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Price Verification Queue</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
                  Preview slips &amp; approve farmer submissions
                </p>
              </div>
            </Link>

            <Link
              to="/admin/flagged"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <Icon name="gpp_maybe" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Suspicious Reports</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
                  Inspect outliers &amp; duplicate receipt hashes
                </p>
              </div>
            </Link>

            <Link
              to="/admin/rates"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-secondary-container text-leaf flex items-center justify-center shrink-0">
                <Icon name="price_change" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Official Agmarknet Rates</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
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
