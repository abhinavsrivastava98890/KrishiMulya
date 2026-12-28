import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { formatINR, timeAgo } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { localizeMandiName } from '../../utils/i18n';

export function TraderDashboardPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const tx = t.traderDashboard;
  const [tab, setTab] = useState('offers');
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
  const [editingId, setEditingId] = useState(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [quickRate, setQuickRate] = useState({
    crop: '',
    mandi: '',
    grade: 'A',
    offerPricePerQ: '',
    minQtyQ: '10',
    maxQtyQ: '100',
    paymentMode: 'Same-Day UPI/Cash',
  });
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
      setQuickRate((prev) => ({
        ...prev,
        crop: prev.crop || cropList[0]?.slug || '',
        mandi: prev.mandi || mandiList[0]?.slug || '',
      }));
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
    if (tab === 'offers') {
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

  const handleCreateQuickRate = async (event) => {
    event.preventDefault();
    setError('');
    setMsg('');
    try {
      const result = await apiRequest('/api/offers', {
        method: 'POST',
        body: {
          crop: quickRate.crop,
          mandi: quickRate.mandi,
          grade: quickRate.grade,
          offerPricePerQ: Number(quickRate.offerPricePerQ),
          minQtyQ: Number(quickRate.minQtyQ),
          maxQtyQ: Number(quickRate.maxQtyQ),
          buyerType: 'trader',
          buyerName: user?.organization_name || user?.full_name,
          contactPhone: user?.phone || '',
          notes: `${tx.paymentNotePrefix}: ${quickRate.paymentMode === 'Same-Day UPI/Cash' ? tx.sameDayPayment : tx.bankTransfer}`,
        },
      });
      setOffers((current) => [result.offer, ...current]);
      setQuickRate((current) => ({ ...current, offerPricePerQ: '' }));
      setMsg(tx.buyingRatePublished);
    } catch (err) {
      setError(err.message);
    }
  };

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
      setMsg(res.message || tx.voteRecorded);
      await loadLocalQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const activeCount = offers.filter((o) => o.is_active).length;
  const pendingInquiryCount = inquiries.filter((inquiry) => inquiry.status === 'pending').length;
  const confirmedReceiptCount = receipts.filter((receipt) => receipt.status === 'confirmed').length;
  const pendingReceiptCount = receipts.filter((receipt) => receipt.status === 'pending').length;

  return (
    <MobileShell wide subtitle={user?.organization_name || tx.portal}>
      <div className="flex flex-col gap-4">
        <section className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">
              {user?.organization_name || user?.full_name || tx.desk}
            </h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              {tx.subtitle}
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
            { id: 'offers', label: tx.myRates, icon: 'handshake' },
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
        </div>

        {msg && <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">{msg}</div>}
        {error && <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">{error}</div>}

        {/* TAB 1: BUYING OFFERS */}
        {tab === 'offers' && (
          <>
            <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                {
                  title: tx.activeBuyingRates,
                  value: loading ? '…' : offersError ? '—' : activeCount,
                  detail: loading ? tx.loadingRates : offersError ? tx.unavailable : tx.cropsCount.replace('{count}', new Set(offers.filter((offer) => offer.is_active).map((offer) => offer.crop_id)).size),
                  icon: 'grass',
                },
                {
                  title: tx.farmerInquiries,
                  value: workflowLoading ? '…' : workflowError ? '—' : inquiries.length,
                  detail: workflowLoading ? tx.loadingInquiries : workflowError ? tx.unavailable : tx.awaitingResponse.replace('{count}', pendingInquiryCount),
                  icon: 'call',
                },
                {
                  title: tx.confirmedReceipts,
                  value: workflowLoading ? '…' : workflowError ? '—' : confirmedReceiptCount,
                  detail: workflowLoading ? tx.loadingReceipts : workflowError ? tx.unavailable : tx.toReview.replace('{count}', pendingReceiptCount),
                  icon: 'receipt_long',
                },
                {
                  title: tx.accountTrust,
                  value: `${user?.trust_score ?? '—'} / 100`,
                  detail: tx.communityAccountScore,
                  icon: 'verified_user',
                },
              ].map((card) => (
                <article key={card.title} className="soft-surface-card rounded-[18px] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[12px] text-on-surface-variant">{card.title}</span>
                    <Icon name={card.icon} className="text-[19px] text-leaf" />
                  </div>
                  <p className="mt-2 font-display text-[27px] font-semibold leading-tight text-primary tabular-nums">{card.value}</p>
                  <p className="mt-1 text-[11px] text-on-surface-variant">{card.detail}</p>
                </article>
              ))}
            </section>

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
              <section className="flex flex-col gap-3 xl:col-span-2">
                <div>
                  <h2 className="font-headline text-title-md text-primary">{tx.yourActiveBuyingRates}</h2>
                  <p className="text-[12px] text-on-surface-variant">{tx.ratesShownToFarmers}</p>
                </div>
                {loading ? (
                  <div className="h-36 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
                ) : offersError ? (
                  <p role="alert" className="rounded-[20px] bg-error-container p-4 text-sm text-on-error-container">
                    {tx.buyingRatesLoadError} {offersError}
                  </p>
                ) : offers.length === 0 ? (
                  <div className="soft-surface-card rounded-[22px] p-6 text-center flex flex-col items-center gap-3">
                    <Icon name="handshake" className="text-[36px] text-outline" />
                    <p className="font-body text-body-md text-on-surface-variant">
                      {tx.noOffers}
                    </p>
                    <Link to="/trader/new" className="px-5 py-2.5 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-lg">
                      {tx.createBuyingOffer}
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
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
                              <img src={offer.cropIcon} alt={localizeCropName(offer.cropSlug, offer.cropName)} className="w-10 h-10 rounded-full object-cover border border-outline-variant shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="font-headline text-[15px] font-medium text-primary truncate">
                                  {localizeCropName(offer.cropSlug, offer.cropName)} · {tx.grade} {offer.grade}
                                </h3>
                                <span className={`px-2 py-0.5 rounded-full font-label text-[10px] font-medium uppercase ${offer.is_active ? 'bg-sprout text-leaf border border-leaf/20' : 'bg-surface-container text-on-surface-variant'}`}>
                                  {offer.is_active ? tx.live : tx.paused}
                                </span>
                              </div>
                              <p className="font-body text-[12.5px] text-on-surface-variant truncate">
                                {localizeMandiName({ name: offer.mandiName, slug: offer.mandiSlug }, lang)} · {offer.buyer_name}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-headline text-[20px] font-semibold text-primary tabular-nums">
                              {formatINR(offer.offer_price_per_q)}
                            </span>
                            <p className="font-label text-[11px] text-on-surface-variant">{tx.perQuintal}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[12px] font-label text-on-surface-variant bg-surface-container-low rounded-[12px] px-3 py-2">
                          <span>{tx.quantityRange.replace('{min}', offer.min_qty_q).replace('{max}', offer.max_qty_q)}</span>
                          <span>{tx.updated.replace('{time}', localizeRelativeTime(offer.updated_at))}</span>
                        </div>

                        {offer.notes && <p className="font-body text-[13px] text-on-surface-variant">{offer.notes}</p>}

                        {editingId === offer.id ? (
                          <div className="flex items-center gap-2 pt-1">
                            <input type="number" min={1} value={draftPrice} onChange={(e) => setDraftPrice(e.target.value)} className="flex-1 min-h-[40px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant tabular-nums" placeholder={tx.newPrice} />
                            <button type="button" onClick={() => handleSavePrice(offer)} className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm">{tx.save}</button>
                            <button type="button" onClick={() => setEditingId(null)} className="min-h-[40px] px-3 rounded-full bg-surface-container-low text-primary font-label text-label-sm">{tx.cancel}</button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-outline-variant/50">
                            <button type="button" onClick={() => { setEditingId(offer.id); setDraftPrice(String(offer.offer_price_per_q)); }} className="min-h-[38px] rounded-full bg-surface-container-low border border-primary/10 font-label text-[12px] text-primary hover:bg-sprout/50 transition">{tx.updatePrice}</button>
                            <button type="button" onClick={() => handleToggleActive(offer)} className="min-h-[38px] rounded-full bg-sprout border border-leaf/15 font-label text-[12px] text-primary">{offer.is_active ? tx.pause : tx.activate}</button>
                            <button type="button" onClick={() => handleDeleteOffer(offer.id)} className="min-h-[38px] rounded-full bg-error-container font-label text-[12px] text-on-error-container">{tx.remove}</button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <form onSubmit={handleCreateQuickRate} className="soft-surface-card flex flex-col gap-3 rounded-[20px] p-4">
                <div>
                  <h2 className="font-headline text-title-md text-primary">{tx.quickUpdateRate}</h2>
                  <p className="text-[12px] text-on-surface-variant">{tx.publishCurrentOffer}</p>
                </div>
                <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {tx.crop}
                  <select required value={quickRate.crop} onChange={(e) => setQuickRate((p) => ({ ...p, crop: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant">
                    {crops.map((crop) => <option key={crop.id} value={crop.slug}>{lang === 'hi' ? crop.name_hi || crop.name_en : crop.name_en}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {tx.mandi}
                  <select required value={quickRate.mandi} onChange={(e) => setQuickRate((p) => ({ ...p, mandi: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant">
                    {mandis.map((mandi) => <option key={mandi.id} value={mandi.slug}>{localizeMandiName(mandi, lang)}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {tx.grade}
                  <select value={quickRate.grade} onChange={(e) => setQuickRate((p) => ({ ...p, grade: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant">
                    {['A', 'B', 'C'].map((grade) => <option key={grade} value={grade}>{tx.grade} {grade}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {tx.buyingRate}
                  <input required type="number" min="1" max="500000" value={quickRate.offerPricePerQ} onChange={(e) => setQuickRate((p) => ({ ...p, offerPricePerQ: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                    {tx.minQty}
                    <input required type="number" min="1" max="50000" value={quickRate.minQtyQ} onChange={(e) => setQuickRate((p) => ({ ...p, minQtyQ: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant" />
                  </label>
                  <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                    {tx.maxQty}
                    <input required type="number" min="1" max="50000" value={quickRate.maxQtyQ} onChange={(e) => setQuickRate((p) => ({ ...p, maxQtyQ: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant" />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {tx.paymentMode}
                  <select value={quickRate.paymentMode} onChange={(e) => setQuickRate((p) => ({ ...p, paymentMode: e.target.value }))} className="min-h-[42px] rounded-[12px] bg-surface-container-low border border-outline-variant">
                    <option value="Same-Day UPI/Cash">{tx.sameDayPayment}</option>
                    <option value="Bank Transfer">{tx.bankTransfer}</option>
                  </select>
                </label>
                <button type="submit" disabled={!crops.length || !mandis.length} className="mt-1 min-h-[44px] rounded-full bg-primary font-label text-label-sm font-semibold text-on-primary disabled:opacity-50">
                  {tx.publishLiveRate}
                </button>
              </form>
            </div>

            <section className="soft-surface-card rounded-[20px] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-title-md text-primary">{tx.recentReceipts}</h2>
                  <p className="text-[12px] text-on-surface-variant">{tx.recentReceiptsDescription}</p>
                </div>
                <button type="button" onClick={() => setTab('receipts')} className="shrink-0 text-xs font-semibold text-leaf hover:underline">{tx.viewAll}</button>
              </div>
              {workflowLoading ? (
                <div className="h-16 animate-pulse rounded-xl bg-surface-container-low" />
              ) : workflowError ? (
                <p role="alert" className="rounded-xl bg-error-container px-3 py-4 text-sm text-on-error-container">
                  {tx.receiptsLoadError} {workflowError}
                </p>
              ) : receipts.length === 0 ? (
                <p className="rounded-xl bg-surface-container-low px-3 py-4 text-sm text-on-surface-variant">
                  {tx.noFarmerReceipts}
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline-variant/60">
                  {receipts.slice(0, 5).map((receipt) => (
                    <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-medium text-primary">{receipt.farmer_name} · {localizeCropName('', receipt.crop_name)} · {receipt.quantity_q}q</p>
                        <p className="text-xs text-on-surface-variant">{formatINR(receipt.price_per_q)}/q · {localizeRelativeTime(receipt.created_at)}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${receipt.status === 'confirmed' ? 'bg-sprout text-leaf' : receipt.status === 'disputed' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'}`}>
                        {tx.statusLabels[receipt.status] || receipt.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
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
                        <p className="text-xs text-on-surface-variant">{localizeMandiName(inquiry.mandi_name, lang)} · {tx.grade} {inquiry.grade} · {localizeRelativeTime(inquiry.created_at)}</p>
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
                      <h3 className="font-headline text-base font-semibold text-primary">{receipt.farmer_name} · {localizeCropName('', receipt.crop_name)} · {receipt.quantity_q}q</h3>
                      <p className="text-xs text-on-surface-variant">{localizeMandiName(receipt.mandi_name, lang)} · {formatINR(receipt.price_per_q)}/q · {localizeRelativeTime(receipt.created_at)}</p>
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

        {/* TAB 2: CROP DEMAND */}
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
                        <p className="font-body text-[12px] text-on-surface-variant">{localizeMandiName({ name: d.mandiName, slug: d.mandiSlug }, lang)} · {tx.grade} {d.grade}</p>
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

        {/* TAB 3: CONFIRM LOCAL RATES */}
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
            {loading ? (
              <div className="h-36 rounded-[20px] bg-white animate-pulse" />
            ) : queue.length === 0 ? (
              <div className="soft-surface-card rounded-[20px] p-8 text-center text-[13px] text-on-surface-variant">
                {tx.noPendingReports}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {queue.map((r) => (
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
