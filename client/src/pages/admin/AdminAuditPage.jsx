import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { formatINR, timeAgo } from '../../utils/format';

export function AdminAuditPage() {
  const [tab, setTab] = useState('audit');
  const [logs, setLogs] = useState([]);
  const [offers, setOffers] = useState([]);
  const [traderReports, setTraderReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [logRes, offerRes, trRes] = await Promise.all([
        apiRequest('/api/admin/audit-logs'),
        apiRequest('/api/offers?scope=all'),
        apiRequest('/api/admin/trader-reports'),
      ]);
      setLogs(logRes.logs || []);
      setOffers(offerRes.offers || []);
      setTraderReports(trRes.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleHideOffer = async (offer) => {
    setActingId(offer.id);
    setMsg('');
    setError('');
    try {
      await apiRequest(`/api/admin/offers/${offer.id}/hide`, {
        method: 'PATCH',
        body: { reason: 'Hidden as spam/invalid offer by governance desk' },
      });
      setMsg(`Offer by ${offer.buyer_name} hidden & logged in audit trail.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  return (
    <MobileShell wide subtitle="Read-only Audit Trail & Offer Moderation">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 className="font-headline text-headline-md text-primary">Audit &amp; Spam Moderation</h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              Immutable trail of admin governance actions &amp; audited hiding of spam offers
            </p>
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-full bg-white border border-primary/10 font-label text-label-sm text-primary"
          >
            <Icon name="arrow_back" className="text-[17px]" /> Overview
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`min-h-[38px] px-4 rounded-full font-label text-[12.5px] ${
              tab === 'audit' ? 'bg-primary text-on-primary shadow-pill' : 'bg-white border border-primary/10 text-on-surface'
            }`}
          >
            Audit Logs ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('offers')}
            className={`min-h-[38px] px-4 rounded-full font-label text-[12.5px] ${
              tab === 'offers' ? 'bg-primary text-on-primary shadow-pill' : 'bg-white border border-primary/10 text-on-surface'
            }`}
          >
            Offers Moderation ({offers.filter((o) => o.is_active).length} active)
          </button>
          <button
            type="button"
            onClick={() => setTab('traderReports')}
            className={`min-h-[38px] px-4 rounded-full font-label text-[12.5px] ${
              tab === 'traderReports' ? 'bg-primary text-on-primary shadow-pill' : 'bg-white border border-primary/10 text-on-surface'
            }`}
          >
            Trader Reports ({traderReports.length})
          </button>
        </div>

        {msg && <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">{msg}</div>}
        {error && <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">{error}</div>}

        {tab === 'audit' ? (
          <section className="soft-surface-card rounded-[20px] p-4 overflow-x-auto">
            {loading ? (
              <div className="h-32 bg-surface-container-low rounded-[14px] animate-pulse" />
            ) : logs.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-on-surface-variant">No governance actions recorded yet.</p>
            ) : (
              <table className="w-full min-w-[540px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-outline-variant text-on-surface-variant font-label">
                    <th className="py-2 pr-3">Admin</th>
                    <th className="py-2 pr-3">Entity</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Reason / Details</th>
                    <th className="py-2">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 pr-3 font-medium text-primary">{l.admin_name || 'Admin'}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">{l.entity_type}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-full bg-sprout text-primary font-label text-[11px]">
                          {l.action}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-on-surface-variant">{l.reason || '—'}</td>
                      <td className="py-2.5 whitespace-nowrap text-on-surface-variant">{timeAgo(l.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ) : tab === 'offers' ? (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {loading ? (
              <div className="h-32 bg-white rounded-[20px] animate-pulse" />
            ) : offers.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-6 text-center text-[13px] text-on-surface-variant">
                No trader offers found.
              </div>
            ) : (
              offers.map((o) => (
                <article key={o.id} className="soft-surface-card rounded-[20px] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline text-[14.5px] font-medium text-primary truncate">
                        {o.buyer_name} · {o.cropName}
                      </h2>
                      <span className={`px-2 py-0.5 rounded-full font-label text-[10px] uppercase ${o.is_active ? 'bg-sprout text-leaf' : 'bg-surface-container text-on-surface-variant'}`}>
                        {o.is_active ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <p className="font-body text-[12px] text-on-surface-variant truncate">
                      {o.mandiName} · {formatINR(o.offer_price_per_q)}/q · {o.min_qty_q}–{o.max_qty_q}q
                    </p>
                  </div>
                  {o.is_active && (
                    <button
                      type="button"
                      disabled={actingId === o.id}
                      onClick={() => handleHideOffer(o)}
                      className="min-h-[34px] px-3.5 rounded-full bg-error-container text-on-error-container font-label text-[11.5px] shrink-0 disabled:opacity-50"
                    >
                      Hide Spam
                    </button>
                  )}
                </article>
              ))
            )}
          </section>
        ) : (
          <section className="soft-surface-card rounded-[20px] p-4 overflow-x-auto">
            {loading ? (
              <div className="h-32 bg-surface-container-low rounded-[14px] animate-pulse" />
            ) : traderReports.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-on-surface-variant">
                No trader complaints reported yet.
              </p>
            ) : (
              <table className="w-full min-w-[540px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-outline-variant text-on-surface-variant font-label">
                    <th className="py-2 pr-3">Trader</th>
                    <th className="py-2 pr-3">Mandi</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2 pr-3">Details</th>
                    <th className="py-2 pr-3">Reported By</th>
                    <th className="py-2">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {traderReports.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2.5 pr-3 font-medium text-primary">
                        {tr.trader_name || 'Trader'}{' '}
                        {tr.trader_is_blocked && <span className="text-[10px] text-error">(Blocked)</span>}
                      </td>
                      <td className="py-2.5 pr-3">{tr.mandi_name}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[11px]">
                          {String(tr.reason || '').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-on-surface-variant">{tr.details || '—'}</td>
                      <td className="py-2.5 pr-3">{tr.reporter_name || 'Farmer'}</td>
                      <td className="py-2.5 whitespace-nowrap text-on-surface-variant">{timeAgo(tr.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
