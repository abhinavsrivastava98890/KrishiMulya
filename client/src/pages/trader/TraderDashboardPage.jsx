import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { formatINR, timeAgo } from '../../utils/format';

export function TraderDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('offers');
  const [offers, setOffers] = useState([]);
  const [demands, setDemands] = useState([]);
  const [queue, setQueue] = useState([]);
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [draftPrice, setDraftPrice] = useState('');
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

  const loadOffers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/offers?scope=mine');
      setOffers(data.offers || []);
    } catch (err) {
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

  useEffect(() => {
    setError('');
    setMsg('');
    if (tab === 'offers') loadOffers();
    else if (tab === 'demands') loadDemands();
    else loadLocalQueue();
  }, [tab, loadOffers, loadDemands, loadLocalQueue]);

  const handleToggleActive = async (offer) => {
    try {
      const res = await apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { isActive: !offer.is_active },
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSavePrice = async (offer) => {
    const num = Number(draftPrice);
    if (!num || num <= 0) return;
    try {
      const res = await apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { offerPricePerQ: num },
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteOffer = async (id) => {
    try {
      await apiRequest(`/api/offers/${id}`, { method: 'DELETE' });
      setOffers((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      setError(err.message);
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

  const activeCount = offers.filter((o) => o.is_active).length;

  return (
    <MobileShell wide subtitle={user?.organization_name || 'Trader / FPO Portal'}>
      <div className="flex flex-col gap-4">
        <section className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">Trader / FPO Desk</h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              Post buying offers, publish crop demand &amp; confirm normal local mandi rates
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
            { id: 'offers', label: `Buying Offers (${activeCount})`, icon: 'handshake' },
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

        {/* TAB 1: BUYING OFFERS */}
        {tab === 'offers' && (
          <>
            <section className="grid grid-cols-2 gap-3">
              <div className="glass-price-card rounded-[20px] p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">Active Offers</span>
                <span className="font-display text-[32px] leading-tight font-semibold text-leaf tabular-nums">
                  {activeCount}
                </span>
              </div>
              <div className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">Total Listed</span>
                <span className="font-display text-[32px] leading-tight font-semibold text-primary tabular-nums">
                  {offers.length}
                </span>
              </div>
            </section>

            {loading ? (
              <div className="h-36 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
            ) : offers.length === 0 ? (
              <div className="soft-surface-card rounded-[22px] p-6 text-center flex flex-col items-center gap-3">
                <Icon name="handshake" className="text-[36px] text-outline" />
                <p className="font-body text-body-md text-on-surface-variant">
                  No buying offers published yet. Post your first offer to reach nearby farmers.
                </p>
                <Link to="/trader/new" className="px-5 py-2.5 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-lg">
                  Create Buying Offer
                </Link>
              </div>
            ) : (
              <section className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
                {offers.map((offer) => (
                  <article
                    key={offer.id}
                    className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-3 ${
                      offer.is_active ? 'ring-1 ring-leaf/25' : 'opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {offer.cropIcon && (
                          <img src={offer.cropIcon} alt={offer.cropName} className="w-10 h-10 rounded-full object-cover border border-outline-variant shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h2 className="font-headline text-[15px] font-medium text-primary truncate">
                              {offer.cropName} · Grade {offer.grade}
                            </h2>
                            <span className={`px-2 py-0.5 rounded-full font-label text-[10px] font-medium uppercase ${offer.is_active ? 'bg-sprout text-leaf border border-leaf/20' : 'bg-surface-container text-on-surface-variant'}`}>
                              {offer.is_active ? 'Live' : 'Paused'}
                            </span>
                          </div>
                          <p className="font-body text-[12.5px] text-on-surface-variant truncate">
                            {offer.mandiName} · {offer.buyer_name}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-headline text-[20px] font-semibold text-primary tabular-nums">
                          {formatINR(offer.offer_price_per_q)}
                        </span>
                        <p className="font-label text-[11px] text-on-surface-variant">per quintal</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[12px] font-label text-on-surface-variant bg-surface-container-low rounded-[12px] px-3 py-2">
                      <span>Qty: {offer.min_qty_q}–{offer.max_qty_q} q</span>
                      <span>Updated {timeAgo(offer.updated_at)}</span>
                    </div>

                    {offer.notes && <p className="font-body text-[13px] text-on-surface-variant">{offer.notes}</p>}

                    {editingId === offer.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input type="number" min={1} value={draftPrice} onChange={(e) => setDraftPrice(e.target.value)} className="flex-1 min-h-[40px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant tabular-nums" placeholder="New ₹/q" />
                        <button type="button" onClick={() => handleSavePrice(offer)} className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm">Save</button>
                        <button type="button" onClick={() => setEditingId(null)} className="min-h-[40px] px-3 rounded-full bg-surface-container-low text-primary font-label text-label-sm">Cancel</button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-outline-variant/50">
                        <button type="button" onClick={() => { setEditingId(offer.id); setDraftPrice(String(offer.offer_price_per_q)); }} className="min-h-[38px] rounded-full bg-surface-container-low border border-primary/10 font-label text-[12px] text-primary hover:bg-sprout/50 transition">Update ₹</button>
                        <button type="button" onClick={() => handleToggleActive(offer)} className="min-h-[38px] rounded-full bg-sprout border border-leaf/15 font-label text-[12px] text-primary">{offer.is_active ? 'Pause' : 'Activate'}</button>
                        <button type="button" onClick={() => handleDeleteOffer(offer.id)} className="min-h-[38px] rounded-full bg-error-container font-label text-[12px] text-on-error-container">Remove</button>
                      </div>
                    )}
                  </article>
                ))}
              </section>
            )}
          </>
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
