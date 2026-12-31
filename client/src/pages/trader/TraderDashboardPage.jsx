import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, timeAgo } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';
import { TraderOverviewPanel } from './TraderOverviewPanel';

export function TraderDashboardPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const tx = t.traderDashboard;
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState(() =>
    ['inquiries', 'receipts', 'demands', 'confirm'].includes(requestedTab)
      ? requestedTab
      : 'dashboard'
  );
  const [offers, setOffers] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [demands, setDemands] = useState([]);
  const [queue, setQueue] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workflowLoading, setWorkflowLoading] = useState(true);
  const [offersError, setOffersError] = useState('');
  const [workflowError, setWorkflowError] = useState('');
  const [demandForm, setDemandForm] = useState({
    crop: '',
    mandi: '',
    grade: 'A',
    neededQtyQ: '50',
    urgency: 'high',
    notes: '',
  });
  const [actingId, setActingId] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const localizeCropName = (slug, name) => {
    const crop = crops.find((item) => item.slug === slug || item.name_en === name);
    return lang === 'hi' ? crop?.name_hi || name : crop?.name_en || name;
  };
  const localizeRelativeTime = (timestamp) => {
    const elapsed = timeAgo(timestamp);
    if (lang !== 'hi') return elapsed;
    if (elapsed === 'Just now') return tx.justNow;
    const [, count, unit] = elapsed.match(/^(\d+)([mhd]) ago$/) || [];
    if (!count) return elapsed;
    const key = unit === 'm' ? 'minutesAgo' : unit === 'h' ? 'hoursAgo' : 'daysAgo';
    return tx[key].replace('{count}', count);
  };

  useEffect(() => {
    setTab(
      ['inquiries', 'receipts', 'demands', 'confirm'].includes(requestedTab)
        ? requestedTab
        : 'dashboard'
    );
  }, [requestedTab]);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setOffersError('');
    try {
      const data = await apiRequest('/api/offers?scope=mine');
      setOffers(data.offers || []);
    } catch (err) {
      setOffersError(err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDemands = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, cRes, mRes] = await Promise.all([
        apiRequest('/api/demands?scope=mine'),
        apiRequest('/api/crops'),
        apiRequest('/api/mandis'),
      ]);
      setDemands(dRes.demands || []);
      const cList = cRes.crops || [];
      const mList = mRes.mandis || [];
      setCrops(cList);
      setMandis(mList);
      setDemandForm((prev) => ({
        ...prev,
        crop: prev.crop || cList[0]?.slug || '',
        mandi: prev.mandi || mList[0]?.slug || '',
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLocalQueue = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/verifier/queue?status=pending');
      setQueue(data.queue || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      const [cRes, mRes] = await Promise.all([
        apiRequest('/api/crops'),
        apiRequest('/api/mandis'),
      ]);
      setCrops(cRes.crops || []);
      setMandis(mRes.mandis || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadTraderActivity = useCallback(async () => {
    setWorkflowLoading(true);
    setWorkflowError('');
    try {
      const [inquiryData, receiptData] = await Promise.all([
        apiRequest('/api/trader/inquiries'),
        apiRequest('/api/trader/receipts'),
      ]);
      setInquiries(inquiryData.inquiries || []);
      setReceipts(receiptData.receipts || []);
    } catch (err) {
      setWorkflowError(err.message);
      setError(err.message);
    } finally {
      setWorkflowLoading(false);
    }
  }, []);

  useEffect(() => {
    setError('');
    setMsg('');
    if (tab === 'dashboard') {
      loadOffers();
      loadTraderActivity();
    } else if (tab === 'demands') loadDemands();
    else if (tab === 'confirm') loadLocalQueue();
    else loadTraderActivity();
  }, [tab, loadOffers, loadDemands, loadLocalQueue, loadTraderActivity]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const handleRespondToInquiry = async (inquiry, status) => {
    setActingId(inquiry.id);
    setError('');
    setMsg('');
    try {
      await apiRequest(`/api/trader/inquiries/${inquiry.id}`, {
        method: 'PATCH',
        body: { status },
      });
      await loadTraderActivity();
      setMsg(tx.inquiryStatus.replace('{status}', tx.statusLabels[status] || status));
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReviewReceipt = async (receipt, status) => {
    setActingId(receipt.id);
    setError('');
    setMsg('');
    try {
      await apiRequest(`/api/trader/receipts/${receipt.id}`, {
        method: 'PATCH',
        body: { status },
      });
      await loadTraderActivity();
      setMsg(status === 'confirmed' ? tx.receiptConfirmed : tx.receiptNeedsReview);
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleCreateDemand = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await apiRequest('/api/demands', {
        method: 'POST',
        body: { ...demandForm, neededQtyQ: Number(demandForm.neededQtyQ) },
      });
      setDemands((prev) => [res.demand, ...prev]);
      setDemandForm((prev) => ({ ...prev, notes: '' }));
      setMsg(tx.demandPublished);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleDemand = async (d) => {
    try {
      const res = await apiRequest(`/api/demands/${d.id}`, {
        method: 'PATCH',
        body: { isActive: !d.is_active },
      });
      setDemands((prev) => prev.map((x) => (x.id === d.id ? res.demand : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCycleDemandUrgency = async (d) => {
    const next = d.urgency === 'high' ? 'medium' : d.urgency === 'medium' ? 'low' : 'high';
    try {
      const res = await apiRequest(`/api/demands/${d.id}`, {
        method: 'PATCH',
        body: { urgency: next },
      });
      setDemands((prev) => prev.map((x) => (x.id === d.id ? res.demand : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDemand = async (id) => {
    try {
      await apiRequest(`/api/demands/${id}`, { method: 'DELETE' });
      setDemands((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVote = async (reportId, vote) => {
    setActingId(reportId);
    setError('');
    setMsg('');
    try {
      const res = await apiRequest(`/api/reports/${reportId}/vote`, {
        method: 'POST',
        body: { vote },
      });
      setMsg(
        res.resolved
          ? tx.voteResolved.replace(
              '{status}',
              tx.statusLabels[res.consensus?.resolvedStatus] || res.consensus?.resolvedStatus || ''
            )
          : tx.votePendingQuorum
      );
      await loadLocalQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const pendingInquiryCount = inquiries.filter((inquiry) => inquiry.status === 'pending').length;
  const pendingReceiptCount = receipts.filter((receipt) => receipt.status === 'pending').length;
  const ratesAvailableForVote = queue.filter((report) => !report.myVote);
  const votedPendingRateCount = queue.length - ratesAvailableForVote.length;

  return (
    <MobileShell wide subtitle={user?.organization_name || tx.portal}>
      <div className="flex flex-col gap-4">
        <section className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">
              {tab === 'dashboard'
                ? lang === 'hi'
                  ? 'व्यापारी डैशबोर्ड'
                  : 'Trader Dashboard'
                : user?.organization_name || user?.full_name || tx.desk}
            </h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              {tab === 'dashboard'
                ? lang === 'hi'
                  ? 'आपके खरीद भाव और किसान गतिविधि का सारांश'
                  : 'Overview of your buying rates and farmer activity'
                : tx.subtitle}
            </p>
          </div>
          <Link
            to="/trader/new"
            className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-sm shrink-0"
          >
            <Icon name="add" className="text-[18px]" />
            <span>{tx.newOffer}</span>
          </Link>
        </section>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'dashboard', label: lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard', icon: 'dashboard' },
            { id: 'inquiries', label: tx.inquiriesCount.replace('{count}', pendingInquiryCount), icon: 'call' },
            { id: 'receipts', label: tx.receiptsCount.replace('{count}', pendingReceiptCount), icon: 'receipt_long' },
            { id: 'demands', label: tx.cropDemand, icon: 'campaign' },
            { id: 'confirm', label: tx.confirmLocalRates, icon: 'fact_check' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 shrink-0 min-h-[38px] px-4 rounded-full font-label text-label-sm transition-all ${
                tab === item.id
                  ? 'bg-primary text-on-primary shadow-pill'
                  : 'bg-white text-on-surface border border-primary/10 shadow-card-soft'
              }`}
            >
              <Icon name={item.icon} className="text-[17px]" />
              <span>{item.label}</span>
            </button>
          ))}
          <Link
            to="/arbitrage"
            className="inline-flex items-center gap-1.5 shrink-0 min-h-[38px] px-4 rounded-full font-label text-label-sm bg-sprout text-primary border border-leaf/25 transition-all hover:bg-secondary-container"
          >
            <Icon name="swap_horiz" className="text-[17px]" />
            <span>{lang === 'hi' ? 'आर्बिट्राज' : 'Arbitrage'}</span>
          </Link>
        </div>

        {msg && <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">{msg}</div>}
        {error && <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">{error}</div>}

        {tab === 'dashboard' && (
          <TraderOverviewPanel
            user={user}
            offers={offers}
            inquiries={inquiries}
            receipts={receipts}
            offersLoading={loading}
            offersError={offersError}
            activityLoading={workflowLoading}
            activityError={workflowError}
            onSelectTab={setTab}
          />
        )}

        {tab === 'inquiries' && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="font-headline text-title-md text-primary">{tx.farmerInquiries}</h2>
              <p className="text-[12px] text-on-surface-variant">{tx.inquiriesDescription}</p>
            </div>
            {workflowLoading ? (
              <div className="h-36 animate-pulse rounded-[20px] bg-white shadow-card-soft" />
            ) : workflowError ? (
              <p role="alert" className="rounded-[20px] bg-error-container p-4 text-sm text-on-error-container">
                {tx.inquiriesLoadError} {workflowError}
              </p>
            ) : inquiries.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-7 text-center text-sm text-on-surface-variant">
                {tx.noInquiries}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {inquiries.map((inquiry) => (
                  <article key={inquiry.id} className="soft-surface-card flex flex-col gap-3 rounded-[20px] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-base font-semibold text-primary">
                          {inquiry.farmer_name} · {localizeCropName('', inquiry.crop_name)}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {localizeMandiName(inquiry.mandi_name, lang)} · {tx.grade} {inquiry.grade} · {localizeRelativeTime(inquiry.created_at)}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${inquiry.status === 'accepted' ? 'bg-sprout text-leaf' : inquiry.status === 'rejected' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'}`}>
                        {tx.statusLabels[inquiry.status] || inquiry.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-sm">
                      <span>{inquiry.quantity_q}q · {formatINR(inquiry.offer_price_per_q)}/q</span>
                      {inquiry.farmer_phone && <a className="font-medium text-leaf" href={`tel:${inquiry.farmer_phone}`}>{tx.callFarmer}</a>}
                    </div>
                    {inquiry.message && <p className="text-sm text-on-surface-variant">{inquiry.message}</p>}
                    {inquiry.status === 'pending' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" disabled={actingId === inquiry.id} onClick={() => handleRespondToInquiry(inquiry, 'accepted')} className="min-h-[40px] rounded-full bg-primary text-sm font-semibold text-on-primary disabled:opacity-50">{tx.acceptInquiry}</button>
                        <button type="button" disabled={actingId === inquiry.id} onClick={() => handleRespondToInquiry(inquiry, 'rejected')} className="min-h-[40px] rounded-full bg-error-container text-sm font-semibold text-on-error-container disabled:opacity-50">{tx.decline}</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'receipts' && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="font-headline text-title-md text-primary">{tx.receipts}</h2>
              <p className="text-[12px] text-on-surface-variant">{tx.receiptsDescription}</p>
            </div>
            {workflowLoading ? (
              <div className="h-36 animate-pulse rounded-[20px] bg-white shadow-card-soft" />
            ) : workflowError ? (
              <p role="alert" className="rounded-[20px] bg-error-container p-4 text-sm text-on-error-container">
                {tx.receiptsLoadError} {workflowError}
              </p>
            ) : receipts.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-7 text-center text-sm text-on-surface-variant">
                {tx.noReceipts}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {receipts.map((receipt) => (
                  <article key={receipt.id} className="soft-surface-card flex flex-col gap-3 rounded-[20px] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-headline text-base font-semibold text-primary">
                        {receipt.farmer_name} · {localizeCropName('', receipt.crop_name)} · {receipt.quantity_q}q
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        {localizeMandiName(receipt.mandi_name, lang)} · {formatINR(receipt.price_per_q)}/q · {localizeRelativeTime(receipt.created_at)}
                      </p>
                      {receipt.trader_note && <p className="mt-1 text-xs text-on-surface-variant">{tx.note} {receipt.trader_note}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {receipt.receiptUrl ? (
                        <a href={receipt.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-primary/15 px-3 text-xs font-medium text-primary">
                          <Icon name="receipt_long" className="text-[16px]" /> {receipt.receipt_name}
                        </a>
                      ) : (
                        <span className="text-xs text-on-surface-variant">{tx.receiptPreviewUnavailable}</span>
                      )}
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${receipt.status === 'confirmed' ? 'bg-sprout text-leaf' : receipt.status === 'disputed' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'}`}>
                        {tx.statusLabels[receipt.status] || receipt.status}
                      </span>
                      {receipt.status === 'pending' && (
                        <>
                          <button type="button" disabled={actingId === receipt.id} onClick={() => handleReviewReceipt(receipt, 'confirmed')} className="min-h-[38px] rounded-full bg-primary px-3 text-xs font-semibold text-on-primary disabled:opacity-50">{tx.confirm}</button>
                          <button type="button" disabled={actingId === receipt.id} onClick={() => handleReviewReceipt(receipt, 'disputed')} className="min-h-[38px] rounded-full bg-error-container px-3 text-xs font-semibold text-on-error-container disabled:opacity-50">{tx.dispute}</button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'demands' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateDemand} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-3">
              <h2 className="font-headline text-title-md text-primary">{tx.postCropDemand}</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={demandForm.crop} onChange={(e) => setDemandForm((p) => ({ ...p, crop: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  {crops.map((c) => <option key={c.id} value={c.slug}>{lang === 'hi' ? c.name_hi || c.name_en : c.name_en}</option>)}
                </select>
                <select value={demandForm.mandi} onChange={(e) => setDemandForm((p) => ({ ...p, mandi: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  {mandis.map((m) => <option key={m.id} value={m.slug}>{localizeMandiName(m, lang)}</option>)}
                </select>
                <input type="number" min={1} required placeholder={tx.neededQty} value={demandForm.neededQtyQ} onChange={(e) => setDemandForm((p) => ({ ...p, neededQtyQ: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]" />
                <select value={demandForm.grade} onChange={(e) => setDemandForm((p) => ({ ...p, grade: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  <option value="A">{tx.grade} A</option>
                  <option value="B">{tx.grade} B</option>
                  <option value="C">{tx.grade} C</option>
                </select>
                <select value={demandForm.urgency} onChange={(e) => setDemandForm((p) => ({ ...p, urgency: e.target.value }))} className="col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  <option value="high">{tx.highUrgency}</option>
                  <option value="medium">{tx.mediumUrgency}</option>
                  <option value="low">{tx.lowUrgency}</option>
                </select>
                <input placeholder={tx.demandNotesPlaceholder} value={demandForm.notes} onChange={(e) => setDemandForm((p) => ({ ...p, notes: e.target.value }))} className="col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]" />
              </div>
              <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary shadow-pill font-label text-label-sm">
                {tx.publishDemand}
              </button>
            </form>

            <section className="flex flex-col gap-3">
              {loading ? (
                <div className="h-32 rounded-[20px] bg-white animate-pulse" />
              ) : demands.length === 0 ? (
                <div className="soft-surface-card rounded-[20px] p-6 text-center text-[13px] text-on-surface-variant">
                  {tx.noDemands}
                </div>
              ) : (
                demands.map((d) => (
                  <article key={d.id} className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-2 ${d.is_active ? '' : 'opacity-70'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-headline text-[15px] font-medium text-primary">
                            {localizeCropName(d.cropSlug, d.cropName)} · {d.needed_qty_q}q
                          </h3>
                          <span className={`px-2 py-0.5 rounded-full font-label text-[10.5px] uppercase ${d.urgency === 'high' ? 'bg-error-container text-on-error-container' : d.urgency === 'medium' ? 'bg-warning-container text-on-warning-container' : 'bg-sprout text-leaf'}`}>
                            {tx.urgencyLabels[d.urgency] || d.urgency}
                          </span>
                          {!d.is_active && (
                            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-[10px] uppercase">
                              {tx.paused}
                            </span>
                          )}
                        </div>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          {localizeMandiName({ name: d.mandiName, slug: d.mandiSlug }, lang)} · {tx.grade} {d.grade}
                        </p>
                      </div>
                    </div>
                    {d.notes && <p className="font-body text-[12.5px] text-on-surface-variant">{d.notes}</p>}
                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-outline-variant/50">
                      <button type="button" onClick={() => handleCycleDemandUrgency(d)} className="min-h-[34px] rounded-full bg-surface-container-low border border-primary/10 font-label text-[11.5px] text-primary">
                        {tx.urgency}
                      </button>
                      <button type="button" onClick={() => handleToggleDemand(d)} className="min-h-[34px] rounded-full bg-sprout border border-leaf/15 font-label text-[11.5px] text-primary">
                        {d.is_active ? tx.pause : tx.activate}
                      </button>
                      <button type="button" onClick={() => handleDeleteDemand(d.id)} className="min-h-[34px] rounded-full bg-error-container text-on-error-container font-label text-[11.5px]">
                        {tx.delete}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}

        {tab === 'confirm' && (
          <section className="flex flex-col gap-3">
            <div className="rounded-[14px] bg-sprout/60 border border-leaf/20 px-3.5 py-2.5 text-[12.5px] font-body text-primary flex flex-wrap items-center justify-between gap-2">
              <span>
                {Number(user?.trust_score || 0) >= 80
                  ? tx.trustScoreQualifies
                  : tx.traderConfirmGuidance}
              </span>
              {Number(user?.trust_score || 0) >= 80 && (
                <Link to="/verifier" className="font-label text-[12px] font-medium text-leaf hover:underline shrink-0">
                  {tx.openOutlierQueue}
                </Link>
              )}
            </div>
            {votedPendingRateCount > 0 && (
              <div className="rounded-[14px] bg-surface-container-low border border-outline-variant px-3.5 py-2.5 text-[12.5px] font-body text-on-surface-variant">
                {tx.votedPendingNotice.replace('{count}', votedPendingRateCount)}
              </div>
            )}
            {loading ? (
              <div className="h-36 rounded-[20px] bg-white animate-pulse" />
            ) : ratesAvailableForVote.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-8 text-center text-[13px] text-on-surface-variant">
                {votedPendingRateCount > 0 ? tx.noAdditionalRates : tx.noPendingReports}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {ratesAvailableForVote.map((r) => (
                  <article key={r.id} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-headline text-[15px] font-medium text-primary">
                            {localizeMandiName({ name: r.mandiName, slug: r.mandiSlug }, lang)} · {localizeCropName(r.cropSlug, r.cropName)}
                          </h3>
                          <StatusBadge status={r.status} label={tx.statusLabels[r.status]} />
                        </div>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          {tx.reportBy.replace('{name}', r.reporter_name).replace('{quantity}', r.quantity_q).replace('{time}', localizeRelativeTime(r.created_at))}
                        </p>
                      </div>
                      <span className="font-headline text-[19px] font-semibold text-primary tabular-nums">
                        {formatINR(r.price_per_q)}/q
                      </span>
                    </div>
                    {r.canVote ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" disabled={actingId === r.id} onClick={() => handleVote(r.id, 'up')} className="min-h-[38px] rounded-full bg-primary text-on-primary font-label text-[12px] disabled:opacity-50">
                          {tx.confirmRate}
                        </button>
                        <button type="button" disabled={actingId === r.id} onClick={() => handleVote(r.id, 'down')} className="min-h-[38px] rounded-full bg-error-container text-on-error-container font-label text-[12px] disabled:opacity-50">
                          {tx.disputeRate}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[12px] font-label text-on-surface-variant">{r.cannotVoteReason}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
