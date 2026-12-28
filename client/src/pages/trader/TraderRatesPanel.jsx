import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { formatINR, formatSignedINR, timeAgo } from '../../utils/format';

const offerKey = (offer) => `${offer.crop_id}:${offer.mandi_id}:${offer.grade}`;
const indiaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function isTodayInIndia(value) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const parts = indiaDateFormatter.formatToParts(date);
  const today = indiaDateFormatter.format(new Date());
  return parts.filter((part) => part.type !== 'literal').map((part) => part.value).join('-') === today;
}

function StatCard({ title, value, detail, icon, tone = 'green' }) {
  return (
    <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-[12px] text-on-surface-variant">{title}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-[10px] ${tone === 'amber' ? 'bg-warning-container text-[#9A6A13]' : 'bg-sprout text-leaf'}`}>
          <Icon name={icon} className="text-[19px]" />
        </span>
      </div>
      <p className="mt-2 font-display text-[25px] font-semibold leading-tight text-primary tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] text-on-surface-variant">{detail}</p>
    </article>
  );
}

function RateEditor({ offer, onCancel, onSave, saving }) {
  const [price, setPrice] = useState(String(offer.offer_price_per_q));
  const [minQty, setMinQty] = useState(String(offer.min_qty_q));
  const [maxQty, setMaxQty] = useState(String(offer.max_qty_q));
  const [grade, setGrade] = useState(offer.grade);

  const submit = (event) => {
    event.preventDefault();
    onSave({
      offerPricePerQ: Number(price),
      minQtyQ: Number(minQty),
      maxQtyQ: Number(maxQty),
      grade,
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-2 rounded-xl bg-surface-container-low p-3 sm:grid-cols-2 xl:grid-cols-5">
      <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
        Rate (₹ / q)
        <input required type="number" min="1" max="500000" value={price} onChange={(event) => setPrice(event.target.value)} className="min-h-[38px] rounded-lg border border-outline-variant bg-white px-2.5 text-sm text-primary" />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
        Grade
        <select value={grade} onChange={(event) => setGrade(event.target.value)} className="min-h-[38px] rounded-lg border border-outline-variant bg-white px-2.5 text-sm text-primary">
          {['A', 'B', 'C'].map((value) => <option key={value} value={value}>Grade {value}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
        Min quantity (q)
        <input required type="number" min="1" max="50000" value={minQty} onChange={(event) => setMinQty(event.target.value)} className="min-h-[38px] rounded-lg border border-outline-variant bg-white px-2.5 text-sm text-primary" />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-on-surface-variant">
        Max quantity (q)
        <input required type="number" min="1" max="50000" value={maxQty} onChange={(event) => setMaxQty(event.target.value)} className="min-h-[38px] rounded-lg border border-outline-variant bg-white px-2.5 text-sm text-primary" />
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" disabled={saving} className="min-h-[38px] flex-1 rounded-full bg-primary px-3 text-xs font-semibold text-on-primary disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="min-h-[38px] rounded-full border border-outline-variant bg-white px-3 text-xs text-primary">Cancel</button>
      </div>
    </form>
  );
}

export function TraderRatesPanel({
  offers,
  receipts,
  loading,
  offersError,
  workflowLoading,
  workflowError,
  onRefresh,
  onViewReceipts,
}) {
  const [benchmarks, setBenchmarks] = useState({});
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkError, setBenchmarkError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDelta, setBulkDelta] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [actingId, setActingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const offersByCropGrade = new Map();
    for (const offer of offers) {
      const key = `${offer.crop_id}:${offer.grade}`;
      const group = offersByCropGrade.get(key) || [];
      group.push(offer);
      offersByCropGrade.set(key, group);
    }
    const groups = [...offersByCropGrade.values()];
    if (!groups.length) {
      setBenchmarks({});
      setBenchmarkError('');
      setBenchmarkLoading(false);
      return () => { active = false; };
    }

    setBenchmarkLoading(true);
    setBenchmarkError('');
    Promise.allSettled(groups.map(async ([offer]) => {
      const quantity = Math.max(1, Math.round((Number(offer.min_qty_q) + Number(offer.max_qty_q)) / 2));
      const params = new URLSearchParams({
        crop: offer.crop_slug,
        grade: offer.grade,
        qty: String(quantity),
        sort: 'price',
      });
      const response = await apiRequest(`/api/prices/compare?${params}`);
      return response;
    }))
      .then((results) => {
        if (!active) return;
        const nextBenchmarks = {};
        let failedCount = 0;
        let firstError = '';
        results.forEach((result, index) => {
          if (result.status === 'rejected') {
            failedCount += 1;
            firstError ||= result.reason?.message || 'Unexpected API error';
            return;
          }
          const marketRows = result.value.mandis || [];
          for (const offer of groups[index]) {
            const mandi = marketRows.find((item) => item.mandiId === offer.mandi_id);
            const community = Number(mandi?.communityPrice) || 0;
            const official = Number(mandi?.officialPrice) || 0;
            nextBenchmarks[offerKey(offer)] = community > 0
              ? { price: community, source: 'Verified community', verifiedCount: Number(mandi.verifiedCount) || 0 }
              : official > 0
                ? { price: official, source: 'Official mandi rate', verifiedCount: 0 }
                : null;
          }
        });
        setBenchmarks(nextBenchmarks);
        setBenchmarkError(failedCount ? `${failedCount} crop benchmark request${failedCount === 1 ? '' : 's'} failed: ${firstError}` : '');
      })
      .catch((requestError) => {
        if (active) {
          setBenchmarks({});
          setBenchmarkError(requestError.message || 'Market benchmarks could not be loaded.');
        }
      })
      .finally(() => {
        if (active) setBenchmarkLoading(false);
      });
    return () => { active = false; };
  }, [offers]);

  const filteredOffers = useMemo(() => offers.filter((offer) => {
    if (statusFilter === 'live' && !offer.is_active) return false;
    if (statusFilter === 'paused' && offer.is_active) return false;
    if (gradeFilter !== 'all' && offer.grade !== gradeFilter) return false;
    const searchText = `${offer.cropName} ${offer.cropSlug} ${offer.mandiName} ${offer.grade}`.toLowerCase();
    return searchText.includes(query.trim().toLowerCase());
  }), [offers, statusFilter, gradeFilter, query]);

  const activeOffers = offers.filter((offer) => offer.is_active);
  const benchmarkMatches = activeOffers
    .map((offer) => ({ offer, benchmark: benchmarks[offerKey(offer)] }))
    .filter((entry) => entry.benchmark?.price > 0);
  const averageDifference = benchmarkMatches.length
    ? Math.round(benchmarkMatches.reduce((sum, { offer, benchmark }) => sum + Number(offer.offer_price_per_q) - benchmark.price, 0) / benchmarkMatches.length)
    : null;
  const confirmationsToday = receipts.filter((receipt) =>
    receipt.status === 'confirmed' && isTodayInIndia(receipt.reviewed_at)
  ).length;
  const selectedOffers = offers.filter((offer) => selectedIds.includes(offer.id) && offer.is_active);
  const latestOffers = [...offers]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5);
  const comparableOffers = activeOffers
    .map((offer) => ({ offer, benchmark: benchmarks[offerKey(offer)] }))
    .filter((entry) => entry.benchmark?.price > 0)
    .slice(0, 5);

  const toggleSelected = (id) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  };

  const saveOffer = async (offer, patch) => {
    setSavingId(offer.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/offers/${offer.id}`, { method: 'PATCH', body: patch });
      setEditingId(null);
      setMessage('Buying rate updated.');
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingId(null);
    }
  };

  const toggleOffer = async (offer) => {
    setActingId(offer.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { isActive: !offer.is_active },
      });
      setMessage(offer.is_active ? 'Rate paused.' : 'Rate activated.');
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActingId(null);
    }
  };

  const deleteOffer = async (offer) => {
    if (!window.confirm(`Remove the ${offer.cropName} offer at ${offer.mandiName}?`)) return;
    setActingId(offer.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/offers/${offer.id}`, { method: 'DELETE' });
      setSelectedIds((current) => current.filter((id) => id !== offer.id));
      setMessage('Buying offer removed.');
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActingId(null);
    }
  };

  const applyBulkUpdate = async (event) => {
    event.preventDefault();
    const amount = Number(bulkDelta);
    if (!Number.isFinite(amount) || amount === 0 || !selectedOffers.length) return;
    const invalidOffer = selectedOffers.find((offer) => Number(offer.offer_price_per_q) + amount <= 0);
    if (invalidOffer) {
      setError(`Adjustment would make ${invalidOffer.cropName}’s rate zero or less.`);
      return;
    }
    setError('');
    setMessage('');
    const results = await Promise.allSettled(selectedOffers.map((offer) =>
      apiRequest(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: { offerPricePerQ: Number(offer.offer_price_per_q) + amount },
      })
    ));
    const succeeded = results.filter((result) => result.status === 'fulfilled').length;
    const failed = results.length - succeeded;
    setSelectedIds([]);
    setBulkOpen(false);
    setBulkDelta('');
    setMessage(`${succeeded} rate${succeeded === 1 ? '' : 's'} updated${failed ? `; ${failed} failed` : ''}.`);
    if (failed) setError(`${failed} selected rate${failed === 1 ? '' : 's'} could not be updated. Refresh and retry those rates.`);
    await onRefresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-white px-3 py-1 text-[11px] text-on-surface-variant">
            <Icon name="storefront" className="text-[15px]" />
            <Link to="/trader" className="hover:text-primary">Trader Dashboard</Link>
            <span aria-hidden="true">›</span>
            <span className="font-medium text-primary">My Rates</span>
          </div>
          <h1 className="font-headline text-headline-md text-primary">My Buying Rates</h1>
          <p className="mt-1 text-[13px] text-on-surface-variant">Manage live buying offers and compare them with current mandi benchmarks.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!selectedOffers.length} onClick={() => setBulkOpen(true)} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-primary/15 bg-white px-3.5 text-xs font-semibold text-primary shadow-sm disabled:opacity-50">
            <Icon name="playlist_add_check" className="text-[18px]" /> Bulk Update{selectedOffers.length ? ` (${selectedOffers.length})` : ''}
          </button>
          <Link to="/trader/new" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-on-primary shadow-pill">
            <Icon name="add" className="text-[18px]" /> Add Crop Rate
          </Link>
        </div>
      </section>

      {message && <p role="status" className="rounded-xl bg-sprout px-3.5 py-2.5 text-sm text-primary">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-error-container px-3.5 py-2.5 text-sm text-on-error-container">{error}</p>}
      {benchmarkError && <p role="alert" className="rounded-xl bg-warning-container px-3.5 py-2.5 text-sm text-on-warning-container">Market benchmark unavailable: {benchmarkError}</p>}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          title="Active Live Rates"
          value={loading ? '…' : offersError ? '—' : `${activeOffers.length} ${activeOffers.length === 1 ? 'Rate' : 'Rates'}`}
          detail={loading ? 'Loading your offers' : offersError ? 'Offers unavailable' : `${new Set(activeOffers.map((offer) => offer.crop_id)).size} crops represented`}
          icon="grass"
        />
        <StatCard
          title="Avg vs Mandi Benchmark"
          value={benchmarkLoading ? '…' : averageDifference === null ? '—' : `${formatSignedINR(averageDifference)} / q`}
          detail={benchmarkLoading ? 'Loading live references' : benchmarkMatches.length ? `${benchmarkMatches.length} comparable live rate${benchmarkMatches.length === 1 ? '' : 's'}` : 'No comparable benchmark data'}
          icon="trending_up"
        />
        <StatCard
          title="Today’s Confirmations"
          value={workflowLoading ? '…' : workflowError ? '—' : `${confirmationsToday} ${confirmationsToday === 1 ? 'Receipt' : 'Receipts'}`}
          detail={workflowLoading ? 'Loading confirmations' : workflowError ? 'Receipt data unavailable' : 'Confirmed receipts today (IST)'}
          icon="receipt_long"
        />
        <StatCard
          title="Benchmark Coverage"
          value={benchmarkLoading ? '…' : activeOffers.length ? `${benchmarkMatches.length}/${activeOffers.length}` : '—'}
          detail={benchmarkLoading ? 'Checking current market data' : 'Active rates with official or verified reference'}
          icon="verified"
          tone={benchmarkMatches.length === activeOffers.length && activeOffers.length ? 'green' : 'amber'}
        />
      </section>

      {bulkOpen && (
        <form onSubmit={applyBulkUpdate} className="soft-surface-card flex flex-wrap items-end gap-3 rounded-[18px] border border-primary/10 p-4">
          <div className="min-w-[220px] flex-1">
            <h2 className="font-headline text-title-sm text-primary">Adjust selected buying rates</h2>
            <p className="mt-1 text-xs text-on-surface-variant">Enter a positive or negative ₹/quintal change. Each selected offer is saved through its own authorized rate endpoint.</p>
          </div>
          <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
            Adjustment (₹ / q)
            <input required type="number" step="any" value={bulkDelta} onChange={(event) => setBulkDelta(event.target.value)} className="min-h-[40px] rounded-lg border border-outline-variant bg-white px-3 text-sm text-primary" placeholder="+100 or -50" />
          </label>
          <button type="submit" disabled={!Number(bulkDelta) || !selectedOffers.length} className="min-h-[40px] rounded-full bg-primary px-4 text-xs font-semibold text-on-primary disabled:opacity-50">Apply to {selectedOffers.length}</button>
          <button type="button" onClick={() => setBulkOpen(false)} className="min-h-[40px] rounded-full border border-outline-variant bg-white px-4 text-xs text-primary">Cancel</button>
        </form>
      )}

      <section className="soft-surface-card flex flex-wrap items-center gap-2 rounded-[18px] border border-primary/[0.07] p-3">
        <label className="relative min-w-[190px] flex-1">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search crop or mandi…" className="min-h-[40px] w-full rounded-lg border border-outline-variant bg-white pl-9 pr-3 text-sm" />
        </label>
        <label className="sr-only" htmlFor="trader-rate-status">Rate status</label>
        <select id="trader-rate-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-h-[40px] rounded-lg border border-outline-variant bg-white px-3 text-xs text-primary">
          <option value="all">Status: All</option>
          <option value="live">Status: Live</option>
          <option value="paused">Status: Paused</option>
        </select>
        <label className="sr-only" htmlFor="trader-rate-grade">Quality grade</label>
        <select id="trader-rate-grade" value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)} className="min-h-[40px] rounded-lg border border-outline-variant bg-white px-3 text-xs text-primary">
          <option value="all">Grade: All qualities</option>
          {['A', 'B', 'C'].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
        </select>
        <button type="button" onClick={onRefresh} disabled={loading || workflowLoading} className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-primary hover:bg-surface-container-low disabled:opacity-50">
          <Icon name="refresh" className="text-[17px]" /> Refresh
        </button>
      </section>

      <section className="soft-surface-card overflow-hidden rounded-[18px] border border-primary/[0.07]">
        <div className="border-b border-outline-variant/70 px-4 py-3">
          <h2 className="font-headline text-title-sm text-primary">Managed Crop Rates</h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">Buying offers and available live mandi references.</p>
        </div>
        {loading ? (
          <div className="space-y-3 p-4" aria-label="Loading buying rates">
            <div className="h-10 animate-pulse rounded-lg bg-surface-container-low" />
            <div className="h-14 animate-pulse rounded-lg bg-surface-container-low" />
            <div className="h-14 animate-pulse rounded-lg bg-surface-container-low" />
          </div>
        ) : offersError ? (
          <p role="alert" className="p-4 text-sm text-on-error-container">Buying rates could not be loaded: {offersError}</p>
        ) : filteredOffers.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-on-surface-variant">{offers.length ? 'No rates match these filters.' : 'You have not published any buying rates yet.'}</p>
            {!offers.length && <Link to="/trader/new" className="mt-3 inline-flex min-h-[38px] items-center rounded-full bg-primary px-4 text-xs font-semibold text-on-primary">Add your first rate</Link>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="bg-surface-container-low text-[10px] uppercase tracking-wide text-on-surface-variant">
                <tr>
                  <th className="w-9 px-3 py-2.5"><span className="sr-only">Select</span></th>
                  <th className="px-3 py-2.5">Crop &amp; grade</th>
                  <th className="px-3 py-2.5">Your buying rate</th>
                  <th className="px-3 py-2.5">Mandi reference</th>
                  <th className="px-3 py-2.5">Farmer confirmations</th>
                  <th className="px-3 py-2.5">Live status</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {filteredOffers.map((offer) => {
                  const benchmark = benchmarks[offerKey(offer)];
                  const todayCount = receipts.filter((receipt) =>
                    receipt.status === 'confirmed' &&
                    receipt.crop_id === offer.crop_id &&
                    receipt.mandi_id === offer.mandi_id &&
                    isTodayInIndia(receipt.reviewed_at)
                  ).length;
                  return (
                    <tr key={offer.id} className="align-middle">
                      <td className="px-3 py-3">
                        <input type="checkbox" aria-label={`Select ${offer.cropName} ${offer.grade} rate`} checked={selectedIds.includes(offer.id)} disabled={!offer.is_active} onChange={() => toggleSelected(offer.id)} className="rounded border-outline-variant text-leaf focus:ring-leaf/30 disabled:opacity-40" />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          {offer.cropIcon ? <img src={offer.cropIcon} alt="" className="h-9 w-9 rounded-xl border border-outline-variant object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-xl bg-sprout text-leaf"><Icon name="grass" className="text-[18px]" /></span>}
                          <div>
                            <p className="font-semibold text-primary">{offer.cropName} · Grade {offer.grade}</p>
                            <p className="text-[10px] text-on-surface-variant">{offer.mandiName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-headline text-sm font-semibold tabular-nums text-primary">{formatINR(offer.offer_price_per_q)}<span className="ml-1 text-[10px] font-normal text-on-surface-variant">/ q</span></p>
                        <p className="mt-0.5 text-[10px] text-on-surface-variant">{offer.min_qty_q}–{offer.max_qty_q} q · Updated {timeAgo(offer.updated_at)}</p>
                      </td>
                      <td className="px-3 py-3">
                        {benchmark ? (
                          <>
                            <p className="font-medium tabular-nums text-primary">{formatINR(benchmark.price)} <span className={`text-[10px] ${Number(offer.offer_price_per_q) >= benchmark.price ? 'text-leaf' : 'text-[#B54736]'}`}>({formatSignedINR(Number(offer.offer_price_per_q) - benchmark.price)})</span></p>
                            <p className="text-[10px] text-on-surface-variant">{benchmark.source}</p>
                          </>
                        ) : <p className="text-[10px] text-on-surface-variant">{benchmarkLoading ? 'Checking…' : 'No current reference'}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] ${todayCount ? 'bg-sprout text-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                          {workflowLoading ? 'Loading…' : workflowError ? 'Unavailable' : `${todayCount} today`}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <button type="button" disabled={actingId === offer.id} onClick={() => toggleOffer(offer)} aria-label={`${offer.is_active ? 'Pause' : 'Activate'} ${offer.cropName} rate`} aria-pressed={offer.is_active} className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-2.5 text-[10px] font-semibold disabled:opacity-50 ${offer.is_active ? 'bg-sprout text-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                          <span className={`h-2 w-2 rounded-full ${offer.is_active ? 'bg-leaf' : 'bg-outline'}`} />{offer.is_active ? 'Live' : 'Paused'}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => { setEditingId(editingId === offer.id ? null : offer.id); setError(''); }} className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-outline-variant px-2.5 text-[10px] font-medium text-primary hover:bg-surface-container-low">
                            <Icon name="edit" className="text-[15px]" /> Edit
                          </button>
                          <button type="button" disabled={actingId === offer.id} onClick={() => deleteOffer(offer)} className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-error-container px-2.5 text-[10px] font-medium text-on-error-container disabled:opacity-50">
                            <Icon name="delete" className="text-[15px]" /> Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {editingId && (() => {
              const offer = filteredOffers.find((item) => item.id === editingId);
              return offer ? (
                <div className="border-t border-outline-variant/70 p-3">
                  <p className="mb-2 text-xs font-semibold text-primary">Edit {offer.cropName} · {offer.mandiName}</p>
                  <RateEditor offer={offer} saving={savingId === offer.id} onCancel={() => setEditingId(null)} onSave={(patch) => saveOffer(offer, patch)} />
                </div>
              ) : null;
            })()}
          </div>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4 xl:col-span-3">
          <div className="mb-3">
            <h2 className="font-headline text-title-sm text-primary">Live Rate vs Mandi Benchmark</h2>
            <p className="text-[11px] text-on-surface-variant">Current offer and latest available official/verified mandi reference; no historical offer prices are stored.</p>
          </div>
          {benchmarkLoading ? <p className="py-5 text-sm text-on-surface-variant">Loading current comparisons…</p> : comparableOffers.length === 0 ? (
            <p className="rounded-xl bg-surface-container-low px-3 py-4 text-sm text-on-surface-variant">{activeOffers.length ? 'No current mandi reference is available for these active offers.' : 'Publish a live rate to see its mandi comparison.'}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {comparableOffers.map(({ offer, benchmark }) => {
                const maxValue = Math.max(Number(offer.offer_price_per_q), benchmark.price);
                return (
                  <div key={offer.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-primary">{offer.cropName} · Grade {offer.grade} <span className="font-normal text-on-surface-variant">· {offer.mandiName}</span></span>
                      <span className="shrink-0 tabular-nums text-on-surface-variant">{formatSignedINR(Number(offer.offer_price_per_q) - benchmark.price)}</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2"><span className="w-14 text-[9px] text-on-surface-variant">Your rate</span><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-container"><div className="h-full rounded-full bg-leaf" style={{ width: `${Math.max(3, (Number(offer.offer_price_per_q) / maxValue) * 100)}%` }} /></div><span className="w-16 text-right text-[10px] tabular-nums text-primary">{formatINR(offer.offer_price_per_q)}</span></div>
                      <div className="flex items-center gap-2"><span className="w-14 text-[9px] text-on-surface-variant">Mandi ref.</span><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-container"><div className="h-full rounded-full bg-[#D6A444]" style={{ width: `${Math.max(3, (benchmark.price / maxValue) * 100)}%` }} /></div><span className="w-16 text-right text-[10px] tabular-nums text-primary">{formatINR(benchmark.price)}</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="soft-surface-card rounded-[18px] border border-primary/[0.07] p-4 xl:col-span-2">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-sm text-primary">Latest Rate Updates</h2>
              <p className="text-[11px] text-on-surface-variant">Latest saved offers from your account.</p>
            </div>
            <button type="button" onClick={onViewReceipts} className="shrink-0 text-[11px] font-semibold text-leaf hover:underline">Receipts</button>
          </div>
          {workflowError && <p role="alert" className="mb-2 text-xs text-on-error-container">Receipt updates unavailable: {workflowError}</p>}
          {latestOffers.length === 0 ? <p className="rounded-xl bg-surface-container-low px-3 py-4 text-xs text-on-surface-variant">No rate updates yet.</p> : (
            <div className="divide-y divide-outline-variant/60">
              {latestOffers.map((offer) => (
                <div key={offer.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-primary">{offer.cropName} · Grade {offer.grade}</p>
                    <p className="truncate text-[10px] text-on-surface-variant">{offer.mandiName} · {timeAgo(offer.updated_at)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold tabular-nums text-primary">{formatINR(offer.offer_price_per_q)}/q</p>
                    <p className={`text-[9px] ${offer.is_active ? 'text-leaf' : 'text-on-surface-variant'}`}>{offer.is_active ? 'Live' : 'Paused'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {workflowLoading && <p className="mt-2 text-[10px] text-on-surface-variant">Refreshing receipt activity…</p>}
        </article>
      </section>
    </div>
  );
}
