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
import { timeAgo } from '../../utils/format';

export function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/overview')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const counts = data?.counts || {};
  const lastSync = data?.lastSync || null;

  return (
    <MobileShell wide subtitle="System Governance Desk (No Price Editing)">
      <div className="flex flex-col gap-5 lg:gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-lg text-primary">System Admin</h1>
            <p className="font-body text-[13.5px] text-on-surface-variant">
              Gov Agmarknet sync health, mandi/crop catalog, spam blocking &amp; validator governance
            </p>
          </div>
          <Link
            to="/admin/audit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-full bg-white border border-primary/10 shadow-card-soft font-label text-label-sm text-primary hover:bg-sprout/60 self-start sm:self-auto"
          >
            <Icon name="history_edu" className="text-[18px] text-leaf" />
            <span>Read-only Audit Logs</span>
          </Link>
        </div>

        {/* Decentralised policy notice */}
        <div className="rounded-[18px] border border-leaf/25 bg-sprout/60 px-4 py-3 flex items-start gap-3">
          <Icon name="gavel" className="text-[22px] text-leaf shrink-0 mt-0.5" />
          <div className="text-[13px] font-body text-primary">
            <span className="font-medium">Decentralised Governance Active:</span> Admins cannot edit{' '}
            <code>official_prices</code>, approve/reject price reports, or post commercial offers.
            Prices sync from Agmarknet; reports are verified by Community Verifiers.
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* Governance KPIs */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <Link
            to="/admin/sync"
            className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-[12px] text-on-surface-variant">Gov API Sync</span>
              <Icon name="sync" className="text-[20px] text-leaf" />
            </div>
            <p className="font-headline text-[22px] font-semibold text-primary uppercase mt-2">
              {loading ? '—' : lastSync?.status || 'none'}
            </p>
            <p className="font-body text-[11.5px] text-on-surface-variant mt-0.5 truncate">
              {lastSync ? timeAgo(lastSync.started_at) : 'No runs yet'}
            </p>
          </Link>

          <Link
            to="/admin/catalog"
            className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-[12px] text-on-surface-variant">Active Catalog</span>
              <Icon name="store" className="text-[20px] text-primary" />
            </div>
            <p className="font-display text-[28px] leading-tight font-semibold text-primary tabular-nums mt-2">
              {loading ? '—' : `${counts.mandisActive ?? 0} / ${counts.cropsActive ?? 0}`}
            </p>
            <p className="font-body text-[11.5px] text-on-surface-variant">Mandis / Crops</p>
          </Link>

          <Link
            to="/admin/users"
            className="glass-price-card rounded-[20px] p-4 hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-[12px] text-on-surface-variant">Validators</span>
              <Icon name="verified_user" filled className="text-[20px] text-leaf" />
            </div>
            <p className="font-display text-[28px] leading-tight font-semibold text-leaf tabular-nums mt-2">
              {loading ? '—' : counts.verifiersCount ?? 0}
            </p>
            <p className="font-body text-[11.5px] text-on-surface-variant">
              {counts.usersTotal ?? 0} total users
            </p>
          </Link>

          <Link
            to="/admin/users?blocked=true"
            className="rounded-[20px] p-4 bg-warning-container/80 border border-warning/25 shadow-card-soft hover:shadow-card-hover transition"
          >
            <div className="flex items-center justify-between text-on-warning-container">
              <span className="font-label text-[12px]">Blocked / Flagged</span>
              <Icon name="block" className="text-[20px]" />
            </div>
            <p className="font-display text-[28px] leading-tight font-semibold text-on-warning-container tabular-nums mt-2">
              {loading ? '—' : `${counts.blockedUsers ?? 0} / ${counts.flaggedReports ?? 0}`}
            </p>
            <p className="font-body text-[11.5px] text-on-warning-container/80">
              Accounts / Open Outliers
            </p>
          </Link>
        </section>

        {/* Chart + Quick Links */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          <div className="lg:col-span-2 soft-surface-card rounded-[22px] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-md text-primary">
                Community Report Health (Read-only)
              </h2>
              <span className="font-label text-[11.5px] text-leaf">
                {counts.consensusResolved ?? 0} consensus-resolved
              </span>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.mandiChart || []} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E6DA" />
                  <XAxis dataKey="name" interval={0} tick={{ fontSize: 10.5, fill: '#536559' }} />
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
              to="/admin/sync"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-sprout text-leaf flex items-center justify-center shrink-0">
                <Icon name="cloud_sync" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Agmarknet Sync Monitor</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
                  Trigger sync &amp; view read-only baseline rates
                </p>
              </div>
            </Link>

            <Link
              to="/admin/catalog"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="add_business" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Mandis &amp; Crops</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
                  Add mandis, crops &amp; toggle active visibility
                </p>
              </div>
            </Link>

            <Link
              to="/admin/users"
              className="soft-surface-card rounded-[20px] p-4 hover:shadow-card-hover flex items-center gap-3 transition"
            >
              <div className="w-11 h-11 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <Icon name="manage_accounts" className="text-[22px]" />
              </div>
              <div>
                <p className="font-headline text-[15px] font-medium text-primary">Users &amp; Spam Control</p>
                <p className="font-body text-[12.5px] text-on-surface-variant">
                  Block bots or promote trusted Verifiers
                </p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </MobileShell>
  );
}
