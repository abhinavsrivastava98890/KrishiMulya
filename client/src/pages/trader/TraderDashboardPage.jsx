import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { formatINR, timeAgo } from '../../utils/format';
import { TraderOverviewPanel } from './TraderOverviewPanel';

export function TraderDashboardPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState(() =>
    ['inquiries', 'receipts', 'demands', 'confirm'].includes(requestedTab) ? requestedTab : 'dashboard'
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

  useEffect(() => {
    setTab(['inquiries', 'receipts', 'demands', 'confirm'].includes(requestedTab) ? requestedTab : 'dashboard');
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
      const cropList = cRes.crops || [];
      const mandiList = mRes.mandis || [];
      setCrops(cropList);
      setMandis(mandiList);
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
    }
    else if (tab === 'demands') loadDemands();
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
      setMsg(`Inquiry ${status}.`);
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
      setMsg(status === 'confirmed' ? 'Receipt confirmed.' : 'Receipt marked for review.');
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
      setMsg('Crop demand published to farmers.');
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
      setMsg(res.message || 'Vote recorded.');
      await loadLocalQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const pendingInquiryCount = inquiries.filter((inquiry) => inquiry.status === 'pending').length;
  const pendingReceiptCount = receipts.filter((receipt) => receipt.status === 'pending').length;

  return (
    <MobileShell wide subtitle={user?.organization_name || 'Trader / FPO Portal'}>
      <div className="flex flex-col gap-4">
        <section className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">
              {tab === 'dashboard' ? 'Trader Dashboard' : user?.organization_name || user?.full_name || 'Trader / FPO Desk'}
            </h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              {tab === 'dashboard'
                ? 'Overview of your buying rates and farmer activity'
                : 'Manage farmer inquiries, purchase receipts and market activity'}
            </p>
          </div>
          <Link
            to="/trader/new"
            className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-sm shrink-0"
          >
            <Icon name="add" className="text-[18px]" />
            <span>New Offer</span>
          </Link>
        </section>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
            { id: 'inquiries', label: `Inquiries (${pendingInquiryCount})`, icon: 'call' },
            { id: 'receipts', label: `Receipts (${pendingReceiptCount})`, icon: 'receipt_long' },
            { id: 'demands', label: 'Crop Demand', icon: 'campaign' },
            { id: 'confirm', label: 'Confirm Local Rates', icon: 'fact_check' },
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
              <h2 className="font-headline text-title-md text-primary">Farmer Inquiries</h2>
              <p className="text-[12px] text-on-surface-variant">Farmers can inquire about an active offer; accepted inquiries can submit purchase receipts.</p>
            </div>
            {workflowLoading ? (
              <div className="h-36 animate-pulse rounded-[20px] bg-white shadow-card-soft" />
            ) : workflowError ? (
              <p role="alert" className="rounded-[20px] bg-error-container p-4 text-sm text-on-error-container">
                Inquiries could not be loaded: {workflowError}
              </p>
            ) : inquiries.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-7 text-center text-sm text-on-surface-variant">
                No farmer inquiries yet. Inquiries sent to your active offers will appear here.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {inquiries.map((inquiry) => (
                  <article key={inquiry.id} className="soft-surface-card flex flex-col gap-3 rounded-[20px] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-base font-semibold text-primary">
                          {inquiry.farmer_name} · {inquiry.crop_name}
                        </h3>
                        <p className="text-xs text-on-surface-variant">{inquiry.mandi_name} · Grade {inquiry.grade} · {timeAgo(inquiry.created_at)}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${inquiry.status === 'accepted' ? 'bg-sprout text-leaf' : inquiry.status === 'rejected' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'}`}>
                        {inquiry.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-sm">
                      <span>{inquiry.quantity_q}q · {formatINR(inquiry.offer_price_per_q)}/q</span>
                      {inquiry.farmer_phone && <a className="font-medium text-leaf" href={`tel:${inquiry.farmer_phone}`}>Call farmer</a>}
                    </div>
                    {inquiry.message && <p className="text-sm text-on-surface-variant">{inquiry.message}</p>}
                    {inquiry.status === 'pending' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" disabled={actingId === inquiry.id} onClick={() => handleRespondToInquiry(inquiry, 'accepted')} className="min-h-[40px] rounded-full bg-primary text-sm font-semibold text-on-primary disabled:opacity-50">Accept inquiry</button>
                        <button type="button" disabled={actingId === inquiry.id} onClick={() => handleRespondToInquiry(inquiry, 'rejected')} className="min-h-[40px] rounded-full bg-error-container text-sm font-semibold text-on-error-container disabled:opacity-50">Decline</button>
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
              <h2 className="font-headline text-title-md text-primary">Farmer Receipts</h2>
              <p className="text-[12px] text-on-surface-variant">Review receipts farmers submitted after you accepted their inquiries.</p>
            </div>
            {workflowLoading ? (
              <div className="h-36 animate-pulse rounded-[20px] bg-white shadow-card-soft" />
            ) : workflowError ? (
              <p role="alert" className="rounded-[20px] bg-error-container p-4 text-sm text-on-error-container">
                Receipts could not be loaded: {workflowError}
              </p>
            ) : receipts.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-7 text-center text-sm text-on-surface-variant">
                No receipts have been submitted against your offers yet.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {receipts.map((receipt) => (
                  <article key={receipt.id} className="soft-surface-card flex flex-col gap-3 rounded-[20px] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-headline text-base font-semibold text-primary">{receipt.farmer_name} · {receipt.crop_name} · {receipt.quantity_q}q</h3>
                      <p className="text-xs text-on-surface-variant">{receipt.mandi_name} · {formatINR(receipt.price_per_q)}/q · {timeAgo(receipt.created_at)}</p>
                      {receipt.trader_note && <p className="mt-1 text-xs text-on-surface-variant">Note: {receipt.trader_note}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {receipt.receiptUrl ? (
                        <a href={receipt.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-primary/15 px-3 text-xs font-medium text-primary">
                          <Icon name="receipt_long" className="text-[16px]" /> {receipt.receipt_name}
                        </a>
                      ) : (
                        <span className="text-xs text-on-surface-variant">Receipt preview unavailable</span>
                      )}
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${receipt.status === 'confirmed' ? 'bg-sprout text-leaf' : receipt.status === 'disputed' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'}`}>
                        {receipt.status}
                      </span>
                      {receipt.status === 'pending' && (
                        <>
                          <button type="button" disabled={actingId === receipt.id} onClick={() => handleReviewReceipt(receipt, 'confirmed')} className="min-h-[38px] rounded-full bg-primary px-3 text-xs font-semibold text-on-primary disabled:opacity-50">Confirm</button>
                          <button type="button" disabled={actingId === receipt.id} onClick={() => handleReviewReceipt(receipt, 'disputed')} className="min-h-[38px] rounded-full bg-error-container px-3 text-xs font-semibold text-on-error-container disabled:opacity-50">Dispute</button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: CROP DEMAND */}
        {tab === 'demands' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateDemand} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-3">
              <h2 className="font-headline text-title-md text-primary">Post Crop Demand</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={demandForm.crop} onChange={(e) => setDemandForm((p) => ({ ...p, crop: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  {crops.map((c) => <option key={c.id} value={c.slug}>{c.name_en}</option>)}
                </select>
                <select value={demandForm.mandi} onChange={(e) => setDemandForm((p) => ({ ...p, mandi: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  {mandis.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
                </select>
                <input type="number" min={1} required placeholder="Needed qty (q)" value={demandForm.neededQtyQ} onChange={(e) => setDemandForm((p) => ({ ...p, neededQtyQ: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]" />
                <select value={demandForm.grade} onChange={(e) => setDemandForm((p) => ({ ...p, grade: e.target.value }))} className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  <option value="A">Grade A</option>
                  <option value="B">Grade B</option>
                  <option value="C">Grade C</option>
                </select>
                <select value={demandForm.urgency} onChange={(e) => setDemandForm((p) => ({ ...p, urgency: e.target.value }))} className="col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]">
                  <option value="high">High Urgency</option>
                  <option value="medium">Medium Urgency</option>
                  <option value="low">Low Urgency</option>
                </select>
                <input placeholder="Notes (moisture, pickup, payment)" value={demandForm.notes} onChange={(e) => setDemandForm((p) => ({ ...p, notes: e.target.value }))} className="col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]" />
              </div>
              <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary shadow-pill font-label text-label-sm">
                Publish Demand
              </button>
            </form>

            <section className="flex flex-col gap-3">
              {loading ? (
                <div className="h-32 rounded-[20px] bg-white animate-pulse" />
              ) : demands.length === 0 ? (
                <div className="soft-surface-card rounded-[20px] p-6 text-center text-[13px] text-on-surface-variant">
                  No crop demands posted yet.
                </div>
              ) : (
                demands.map((d) => (
                  <article key={d.id} className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-2 ${d.is_active ? '' : 'opacity-70'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-headline text-[15px] font-medium text-primary">
                            {d.cropName} · {d.needed_qty_q}q
                          </h3>
                          <span className={`px-2 py-0.5 rounded-full font-label text-[10.5px] uppercase ${d.urgency === 'high' ? 'bg-error-container text-on-error-container' : d.urgency === 'medium' ? 'bg-warning-container text-on-warning-container' : 'bg-sprout text-leaf'}`}>
                            {d.urgency}
                          </span>
                          {!d.is_active && (
                            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-[10px] uppercase">
                              Paused
                            </span>
                          )}
                        </div>
                        <p className="font-body text-[12px] text-on-surface-variant">{d.mandiName} · Grade {d.grade}</p>
                      </div>
                    </div>
                    {d.notes && <p className="font-body text-[12.5px] text-on-surface-variant">{d.notes}</p>}
                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-outline-variant/50">
                      <button type="button" onClick={() => handleCycleDemandUrgency(d)} className="min-h-[34px] rounded-full bg-surface-container-low border border-primary/10 font-label text-[11.5px] text-primary">
                        Urgency ↻
                      </button>
                      <button type="button" onClick={() => handleToggleDemand(d)} className="min-h-[34px] rounded-full bg-sprout border border-leaf/15 font-label text-[11.5px] text-primary">
                        {d.is_active ? 'Pause' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => handleDeleteDemand(d.id)} className="min-h-[34px] rounded-full bg-error-container text-on-error-container font-label text-[11.5px]">
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}

        {/* TAB 3: CONFIRM LOCAL RATES */}
        {tab === 'confirm' && (
          <section className="flex flex-col gap-3">
            <div className="rounded-[14px] bg-sprout/60 border border-leaf/20 px-3.5 py-2.5 text-[12.5px] font-body text-primary flex flex-wrap items-center justify-between gap-2">
              <span>
                {Number(user?.trust_score || 0) >= 80
                  ? 'Your Trust Score qualifies you to verify both pending and flagged outlier reports.'
                  : 'Traders confirm or dispute normal pending local mandi reports (flagged anomalies need Trust ≥ 80).'}
              </span>
              {Number(user?.trust_score || 0) >= 80 && (
                <Link to="/verifier" className="font-label text-[12px] font-medium text-leaf hover:underline shrink-0">
                  Open Outlier Queue →
                </Link>
              )}
            </div>
            {loading ? (
              <div className="h-36 rounded-[20px] bg-white animate-pulse" />
            ) : queue.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-8 text-center text-[13px] text-on-surface-variant">
                No pending local reports to confirm right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {queue.map((r) => (
                  <article key={r.id} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-headline text-[15px] font-medium text-primary">
                            {r.mandiName} · {r.cropName}
                          </h3>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          By {r.reporter_name} · {r.quantity_q}q · {timeAgo(r.created_at)}
                        </p>
                      </div>
                      <span className="font-headline text-[19px] font-semibold text-primary tabular-nums">
                        {formatINR(r.price_per_q)}/q
                      </span>
                    </div>
                    {r.canVote ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" disabled={actingId === r.id} onClick={() => handleVote(r.id, 'up')} className="min-h-[38px] rounded-full bg-primary text-on-primary font-label text-[12px] disabled:opacity-50">
                          Confirm Rate
                        </button>
                        <button type="button" disabled={actingId === r.id} onClick={() => handleVote(r.id, 'down')} className="min-h-[38px] rounded-full bg-error-container text-on-error-container font-label text-[12px] disabled:opacity-50">
                          Dispute Rate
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
