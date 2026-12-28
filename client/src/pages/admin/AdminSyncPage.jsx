import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { formatINR, timeAgo } from '../../utils/format';

export function AdminSyncPage() {
  const [logs, setLogs] = useState([]);
  const [prices, setPrices] = useState([]);
  const [priceSearch, setPriceSearch] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [logRes, priceRes] = await Promise.all([
        apiRequest('/api/admin/sync/logs'),
        apiRequest('/api/admin/official-prices'),
      ]);
      setLogs(logRes.logs || []);
      setPrices(priceRes.prices || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTriggerSync = async () => {
    setSyncing(true);
    setMsg('');
    setError('');
    try {
      const res = await apiRequest('/api/admin/sync/agmarknet', { method: 'POST' });
      const log = res.log;
      setMsg(
        log?.status === 'ok'
          ? `Sync complete: fetched ${log.records_fetched}, upserted ${log.records_upserted}.`
          : `Sync ${log?.status}: ${log?.error_message || 'Completed'}`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const statusPill = (status) => {
    if (status === 'ok') return 'bg-sprout text-leaf';
    if (status === 'error') return 'bg-error-container text-on-error-container';
    return 'bg-warning-container text-on-warning-container';
  };

  return (
    <MobileShell wide subtitle="Gov Agmarknet Sync (Read-only Official Rates)">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">Gov API Sync Monitor</h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              Manual price editing is disabled. Official baselines only update from data.gov.in sync.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              to="/arbitrage"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full border border-primary/15 bg-white text-primary shadow-card-soft font-label text-label-sm hover:bg-sprout/50 transition"
            >
              <Icon name="swap_horiz" className="text-[18px]" />
              <span>Arbitrage Desk</span>
            </Link>
            <button
              type="button"
              disabled={syncing}
              onClick={handleTriggerSync}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-sm disabled:opacity-60"
            >
              <Icon name="sync" className={`text-[18px] ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
            </button>
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">
            {msg}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* Sync History */}
        <section className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-3">
          <h2 className="font-headline text-title-md text-primary">Sync Execution History</h2>
          {loading ? (
            <div className="h-28 rounded-[14px] bg-surface-container-low animate-pulse" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-outline-variant text-on-surface-variant font-label">
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Fetched / Upserted</th>
                    <th className="py-2 pr-3">Message</th>
                    <th className="py-2">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full font-label text-[11px] uppercase ${statusPill(l.status)}`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11.5px]">{l.source}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {l.records_fetched} / {l.records_upserted}
                      </td>
                      <td className="py-2.5 pr-3 text-on-surface-variant max-w-[300px]">
                        {l.error_message || 'Success'}
                      </td>
                      <td className="py-2.5 whitespace-nowrap text-on-surface-variant">
                        {timeAgo(l.started_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Read-only Official Rates */}
        <section className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-primary">Latest Official Baselines</h2>
            <div className="flex items-center gap-2">
              <input
                type="search"
                placeholder="Filter mandi or crop…"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                className="min-h-[34px] px-3 rounded-full bg-surface-container-low border border-outline-variant text-[12px]"
              />
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low font-label text-[11px] text-on-surface-variant">
                <Icon name="lock" className="text-[13px]" /> Read-only
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-outline-variant text-on-surface-variant font-label">
                  <th className="py-2 pr-3">Mandi</th>
                  <th className="py-2 pr-3">Crop</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Rate / q</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {prices
                  .filter((p) => {
                    const q = priceSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.mandiName.toLowerCase().includes(q) ||
                      p.cropName.toLowerCase().includes(q) ||
                      String(p.source || '').toLowerCase().includes(q)
                    );
                  })
                  .map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-medium text-primary">{p.mandiName}</td>
                    <td className="py-2 pr-3">{p.cropName}</td>
                    <td className="py-2 pr-3">{p.grade}</td>
                    <td className="py-2 pr-3 font-headline font-medium text-primary tabular-nums">
                      {formatINR(p.price_per_q)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-on-surface-variant">{p.source}</td>
                    <td className="py-2 text-on-surface-variant tabular-nums">{p.recorded_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </MobileShell>
  );
}
