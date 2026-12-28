import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatSignedINR, timeAgo } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';
import { getMandiTraders, submitTraderReport } from './prices/tradersService';

const reportReasons = [
  { value: 'fake_bait_rate', label: 'Fake / Bait Rate' },
  { value: 'inaccurate_weight', label: 'Inaccurate Weight (Galat Taul)' },
  { value: 'payment_delay', label: 'Payment Delay' },
];

function SummaryCard({ title, icon, value, detail, pill, gold = false }) {
  return (
    <article className="soft-surface-card min-w-0 rounded-[14px] p-2.5 sm:rounded-[18px] sm:p-4">
      <div className="flex items-start gap-1 sm:gap-2.5">
        <span className={`hidden h-5 w-5 shrink-0 place-items-center rounded-md sm:grid sm:h-9 sm:w-9 sm:rounded-xl ${gold ? 'bg-[#D49B35]/15 text-[#A87519]' : 'bg-sprout text-leaf'}`}>
          <Icon name={icon} className="text-[19px]" />
        </span>
        <div className="min-w-0">
          <p className="min-h-[22px] font-label text-[9px] font-semibold leading-tight text-on-surface-variant sm:min-h-0 sm:text-[12px] sm:font-medium sm:leading-normal">
            {title}
          </p>
          <p className="mt-1 break-words font-display text-[14px] font-semibold leading-tight text-primary tabular-nums sm:text-[25px]">
            {value}
          </p>
        </div>
      </div>
      {pill && (
        <span className={`mt-1 block break-words text-[9px] font-semibold leading-tight sm:mt-2 sm:inline-flex sm:max-w-full sm:rounded-full sm:px-2.5 sm:py-1 sm:text-[10px] ${gold ? 'text-[#895D12] sm:bg-[#D49B35]/15' : 'text-leaf sm:bg-sprout'}`}>
          {pill}
        </span>
      )}
      {detail && <p className="mt-1 text-[9px] leading-[1.3] text-on-surface-variant sm:mt-1.5 sm:text-[11px] sm:leading-4">{detail}</p>}
    </article>
  );
}

function TraderCard({ trader, mandi, referenceRate, referenceLabel, onReport, onInquiry, canInquire }) {
  const flagged = Boolean(trader.isBaitWarning);
  const diff = Number(trader.rate || 0) - referenceRate;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mandi.name} Shop ${trader.shopNumber || ''}`)}`;

  return (
    <article className={`rounded-[18px] border p-4 sm:p-5 ${flagged ? 'border-[#D49B35]/50 bg-[#FFF9ED]' : 'border-leaf/30 bg-white/90 shadow-card-soft'}`}>
      {trader.isDemo && (
        <p className="mb-2 text-[10px] font-medium text-on-surface-variant">
          Example trader listing · demo data (not a live buyer offer)
        </p>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-headline text-[16px] font-semibold text-primary">
              {trader.name} · {trader.shopNumber ? `Shop #${trader.shopNumber}` : 'Active buyer'}
            </h2>
            {trader.isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sprout px-2 py-0.5 text-[10px] font-semibold text-leaf">
                <Icon name="verified" className="text-[13px]" />
                Verified
              </span>
            ) : !trader.isDemo ? (
              <span className="rounded-full bg-surface-container-low px-2 py-0.5 text-[10px] text-on-surface-variant">
                Verification not provided
              </span>
            ) : null}
            <span className="text-[11px] font-medium text-[#B47C16]">
              {trader.rating ? (
                <>{trader.rating.toFixed(1)} ★ <span className="text-on-surface-variant">({trader.reviewCount} farmers)</span></>
              ) : (
                <span className="text-on-surface-variant">New buyer · not rated</span>
              )}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {[trader.grade, trader.trustTag, trader.payment].filter(Boolean).map((tag) => (
              <span key={tag} className={`rounded-full px-2.5 py-1 text-[10px] ${flagged ? 'bg-[#F3E7CE] text-[#78531A]' : 'bg-sprout/70 text-primary'}`}>
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`font-display text-[27px] font-bold leading-tight tabular-nums ${flagged ? 'text-[#B96A13]' : 'text-primary'}`}>
              {formatINR(trader.rate)}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${diff >= 0 ? 'bg-sprout text-leaf' : 'bg-red-50 text-red-700'}`}>
              {formatSignedINR(diff)} vs {referenceLabel}
            </span>
            <span className="text-[11px] text-on-surface-variant">/q</span>
          </div>

          {!trader.confirmationsKnown ? (
            <div className="mt-2 rounded-lg border border-primary/10 bg-surface-container-low px-3 py-2 text-[11px] leading-4 text-on-surface-variant">
              Trader-specific transaction confirmations are not available in the current API.
            </div>
          ) : flagged ? (
            <div className="mt-2 rounded-lg border border-[#D49B35]/30 bg-[#FCEBCB] px-3 py-2 text-[11px] leading-4 text-[#8D4B0C]">
              <Icon name="warning" className="mr-1 align-middle text-[14px]" />
              Unverified High Rate · +{Math.max(0, Math.round(trader.diffPercent))}% above mandi average ({trader.confirmationsToday} farmer confirmations yet) · Bait rate warning
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-leaf/15 bg-sprout/70 px-3 py-2 text-[11px] leading-4 text-primary">
              <Icon name="check_circle" className="mr-1 align-middle text-[14px] text-leaf" />
              {trader.confirmationsToday} farmers confirmed this rate today (verified transaction receipts)
            </div>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 sm:w-[158px] sm:grid-cols-1">
          {trader.phone ? (
            <a
              href={`tel:${trader.phone}`}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-3 text-[12px] font-semibold ${flagged ? 'border border-[#D49B35]/60 text-[#8D4B0C]' : 'bg-primary text-on-primary'}`}
            >
              <Icon name="call" className="text-[15px]" />
              {flagged ? 'Call' : 'Call Trader'}
            </a>
          ) : (
            <button type="button" disabled title="Contact details are unavailable for this listing" className="inline-flex min-h-[40px] cursor-not-allowed items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[12px] text-on-surface-variant opacity-70">
              <Icon name="call" className="text-[15px]" />
              {flagged ? 'Call' : 'Call Trader'}
            </button>
          )}
          {flagged ? (
            <button
              type="button"
              onClick={() => onReport(trader)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#D49B35]/60 px-3 text-[12px] font-semibold text-[#8D4B0C]"
            >
              <Icon name="flag" className="text-[15px]" />
              Report Trader
            </button>
          ) : (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[12px] font-medium text-primary"
            >
              <Icon name="location_on" className="text-[15px]" />
              Directions{trader.shopNumber ? ` (Shop #${trader.shopNumber})` : ''}
            </a>
          )}
          {canInquire && trader.traderId && (
            <button
              type="button"
              onClick={() => onInquiry(trader)}
              className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-leaf/30 bg-sprout px-3 text-[12px] font-semibold text-primary sm:col-span-1"
            >
              <Icon name="send" className="text-[15px]" />
              Send Inquiry
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function MandiTradersPage() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const { mandiId } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const crop = searchParams.get('crop') || 'wheat';
  const fallbackMandi = location.state?.mandi || null;
  const [sort, setSort] = useState('highestRate');
  const [grade, setGrade] = useState('all');
  const [payment, setPayment] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState(reportReasons[0].value);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [toast, setToast] = useState('');
  const [inquiryTarget, setInquiryTarget] = useState(null);
  const [inquiryQuantity, setInquiryQuantity] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryError, setInquiryError] = useState('');
  const [inquirySubmitting, setInquirySubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getMandiTraders({
      mandiId,
      crop,
      grade,
      payment,
      verifiedOnly,
      sort,
      fallbackMandi,
    })
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((requestError) => {
        if (active) setError(`Trader data could not be loaded: ${requestError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mandiId, crop, grade, payment, verifiedOnly, sort, fallbackMandi]);

  const traders = detail?.traders || [];
  const summary = detail?.summary || {};
  const mandi = detail?.mandi || fallbackMandi || { id: mandiId, name: mandiId };
  const displayMandiName = localizeMandiName(mandi, lang);
  const cropLabel = detail?.crop?.nameEn || crop;
  const mspRate = Number(summary.msp?.rate || 0);
  const referenceRate = mspRate || Number(summary.officialAverage || 0);
  const referenceLabel = mspRate ? 'MSP' : 'benchmark';
  const modalDifference = Number(summary.modalRate || 0) - referenceRate;
  const minRate = Number(summary.minRate || 0);
  const maxRate = Number(summary.maxRate || 0);
  const showEmpty = !loading && !error && traders.length === 0;

  const submitReport = async (event) => {
    event.preventDefault();
    if (!reportTarget) return;
    setReportSubmitting(true);
    setReportError('');
    try {
      const result = await submitTraderReport({
        trader: reportTarget,
        mandiId: mandi.id || mandiId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      setToast(result.message);
    } catch (requestError) {
      setReportError(requestError.message);
    } finally {
      setReportSubmitting(false);
    }
  };

  const submitInquiry = async (event) => {
    event.preventDefault();
    if (!inquiryTarget) return;
    setInquirySubmitting(true);
    setInquiryError('');
    try {
      const result = await apiRequest(
        `/api/offers/${encodeURIComponent(inquiryTarget.id)}/inquiries`,
        {
          method: 'POST',
          body: { quantityQ: Number(inquiryQuantity), message: inquiryMessage },
        }
      );
      setInquiryTarget(null);
      setInquiryMessage('');
      setToast(result.message || 'Inquiry sent to the trader.');
    } catch (requestError) {
      setInquiryError(requestError.message);
    } finally {
      setInquirySubmitting(false);
    }
  };

  const showToast = (message) => setToast(message);
  const canInquire = user?.role === 'farmer' || user?.role === 'verifier';

  return (
    <MobileShell wide>
      <div className="flex flex-col gap-4 lg:gap-5">
        <header>
          <div className="mb-2 inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-primary/10 bg-white/80 px-3 py-1.5 text-[11px] text-on-surface-variant shadow-card-soft">
            <Link to={`/prices?crop=${encodeURIComponent(crop)}`} className="font-medium text-leaf hover:underline">
              Prices
            </Link>
            <Icon name="chevron_right" className="text-[14px]" />
            <span>{displayMandiName}</span>
            <Icon name="chevron_right" className="text-[14px]" />
            <span className="truncate">{cropLabel}</span>
          </div>
          <h1 className="font-headline text-[25px] font-semibold leading-tight text-primary sm:text-[30px]">
            {displayMandiName} — Active Traders
          </h1>
          <p className="mt-1 font-body text-[13px] text-on-surface-variant">
            {summary.activeCount || traders.length} active traders buying {cropLabel} today • Updated {timeAgo(summary.latestUpdatedAt)}
          </p>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

        {loading ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-[18px] bg-white shadow-card-soft" />)}
            </div>
            <div className="soft-surface-card h-[70px] animate-pulse rounded-[16px]" />
            {[1, 2, 3].map((item) => <div key={item} className="soft-surface-card h-40 animate-pulse rounded-[18px]" />)}
          </>
        ) : detail ? (
          <>
            <section className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
              <SummaryCard
                title="Modal / Avg Rate"
                icon="trending_up"
                value={`${formatINR(summary.modalRate)} /q`}
                detail={`Based on ${summary.totalReportsToday || 0} reports today`}
                pill={`${formatSignedINR(modalDifference)} vs ${referenceLabel}`}
              />
              <SummaryCard
                title="Today's Price Range"
                icon="show_chart"
                value={`${formatINR(minRate)} – ${formatINR(maxRate)} /q`}
                detail={`Variation across ${summary.activeCount || traders.length} traders`}
                pill={`Min: ${formatINR(minRate)} • Max: ${formatINR(maxRate)}`}
                gold
              />
              <SummaryCard
                title={mspRate ? 'Official Gov MSP' : 'Official Agmarknet Avg'}
                icon="workspace_premium"
                value={`${formatINR(referenceRate)} /q`}
                detail={`${mspRate ? 'AGMARKNET' : 'AGMARKNET'} • ${cropLabel} (${summary.msp?.season || 'Daily rates'})`}
                pill={mspRate ? 'Gov Guaranteed Price' : 'Market Benchmark'}
                gold
              />
            </section>

            <section className="soft-surface-card flex flex-col gap-3 rounded-[16px] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
              <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                <label className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-primary/10 bg-surface-container-low/60 px-2 py-1.5 text-center text-[10px] font-semibold uppercase leading-tight tracking-wide text-on-surface-variant transition-colors focus-within:border-leaf/50 focus-within:ring-2 focus-within:ring-leaf/15 sm:min-h-[38px] sm:flex-row sm:items-center sm:gap-1.5 sm:rounded-lg sm:bg-white sm:px-2.5 sm:py-0 sm:text-left sm:text-[11px] sm:font-normal sm:tracking-normal">
                  Sort
                  <select value={sort} onChange={(event) => setSort(event.target.value)} className="w-full min-w-0 max-w-full cursor-pointer truncate border-0 bg-transparent py-1 pl-0 pr-5 text-center text-[11px] font-semibold normal-case tracking-normal text-primary focus:ring-0 sm:w-auto sm:text-left sm:text-[11px]">
                    <option value="highestRate">Highest Rate</option>
                    <option value="highestRated">Highest Rated</option>
                    <option value="mostConfirmed">Most Confirmed</option>
                  </select>
                </label>
                <label className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-primary/10 bg-surface-container-low/60 px-2 py-1.5 text-center text-[10px] font-semibold uppercase leading-tight tracking-wide text-on-surface-variant transition-colors focus-within:border-leaf/50 focus-within:ring-2 focus-within:ring-leaf/15 sm:min-h-[38px] sm:flex-row sm:items-center sm:gap-1.5 sm:rounded-lg sm:bg-white sm:px-2.5 sm:py-0 sm:text-left sm:text-[11px] sm:font-normal sm:tracking-normal">
                  Grade
                  <select value={grade} onChange={(event) => setGrade(event.target.value)} className="w-full min-w-0 max-w-full cursor-pointer truncate border-0 bg-transparent py-1 pl-0 pr-5 text-center text-[11px] font-semibold normal-case tracking-normal text-primary focus:ring-0 sm:w-auto sm:text-left sm:text-[11px]">
                    <option value="all">All Qualities</option>
                    <option value="A">Grade A</option>
                    <option value="FAQ">FAQ / Standard</option>
                  </select>
                </label>
                <label className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-primary/10 bg-surface-container-low/60 px-2 py-1.5 text-center text-[10px] font-semibold uppercase leading-tight tracking-wide text-on-surface-variant transition-colors focus-within:border-leaf/50 focus-within:ring-2 focus-within:ring-leaf/15 sm:min-h-[38px] sm:flex-row sm:items-center sm:gap-1.5 sm:rounded-lg sm:bg-white sm:px-2.5 sm:py-0 sm:text-left sm:text-[11px] sm:font-normal sm:tracking-normal">
                  Payment
                  <select value={payment} onChange={(event) => setPayment(event.target.value)} className="w-full min-w-0 max-w-full cursor-pointer truncate border-0 bg-transparent py-1 pl-0 pr-5 text-center text-[11px] font-semibold normal-case tracking-normal text-primary focus:ring-0 sm:w-auto sm:text-left sm:text-[11px]">
                    <option value="all">All Modes</option>
                    <option value="upi">Same-Day / UPI</option>
                    <option value="bank">Bank / Cash</option>
                  </select>
                </label>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-primary">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(event) => setVerifiedOnly(event.target.checked)}
                    className="h-4 w-4 rounded border-primary/30 text-primary focus:ring-leaf"
                  />
                  Verified Traders Only
                </label>
                <span className="text-[11px] text-on-surface-variant">Showing {traders.length} active buyers</span>
              </div>
            </section>

            {showEmpty ? (
              <div className="soft-surface-card rounded-[18px] p-7 text-center">
                <Icon name="person_search" className="text-[34px] text-outline" />
                <h2 className="mt-2 font-headline text-lg font-semibold text-primary">No active traders match these filters</h2>
                <p className="mt-1 text-sm text-on-surface-variant">Try a different grade, payment mode, or verification setting.</p>
              </div>
            ) : (
              <section className="flex flex-col gap-3">
                {traders.map((trader) => (
                  <TraderCard
                    key={trader.id}
                    trader={trader}
                    mandi={mandi}
                    referenceRate={referenceRate}
                    referenceLabel={referenceLabel}
                    canInquire={canInquire}
                    onInquiry={(target) => {
                      setInquiryTarget(target);
                      setInquiryQuantity(String(target.minQtyQ));
                      setInquiryMessage('');
                      setInquiryError('');
                    }}
                    onReport={(target) => {
                      setReportTarget(target);
                      setReportError('');
                    }}
                  />
                ))}
              </section>
            )}

            {detail.source === 'mock' && (
              <p className="text-[11px] text-on-surface-variant">{detail.sourceMessage}</p>
            )}
          </>
        ) : null}
      </div>

      {canInquire && (
        <div className="mt-4 flex justify-end">
          <Link to="/farmer/inquiries" className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-primary/15 bg-white px-4 text-sm font-medium text-primary">
            <Icon name="receipt_long" className="text-[17px]" />
            My Inquiries
          </Link>
        </div>
      )}

      {inquiryTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !inquirySubmitting) setInquiryTarget(null);
          }}
        >
          <form onSubmit={submitInquiry} role="dialog" aria-modal="true" aria-labelledby="trader-inquiry-title" className="w-full max-w-[440px] rounded-[20px] border border-leaf/25 bg-white p-5 shadow-xl">
            <h2 id="trader-inquiry-title" className="font-headline text-lg font-semibold text-primary">
              Ask {inquiryTarget.name} about this offer
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              {inquiryTarget.grade} · {formatINR(inquiryTarget.rate)}/q · {inquiryTarget.minQtyQ}–{inquiryTarget.maxQtyQ}q
            </p>
            <label className="mt-4 block text-sm font-medium text-primary">
              Quantity (quintals)
              <input
                type="number"
                required
                min={inquiryTarget.minQtyQ}
                max={inquiryTarget.maxQtyQ}
                step="0.01"
                value={inquiryQuantity}
                onChange={(event) => setInquiryQuantity(event.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-primary/15"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-primary">
              Message (optional)
              <textarea
                rows={3}
                maxLength={240}
                value={inquiryMessage}
                onChange={(event) => setInquiryMessage(event.target.value)}
                className="mt-1 w-full rounded-lg border border-primary/15"
              />
            </label>
            {inquiryError && <p role="alert" className="mt-2 text-sm text-red-700">{inquiryError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setInquiryTarget(null)} disabled={inquirySubmitting} className="min-h-[40px] rounded-lg border border-primary/15 px-4 text-sm text-primary disabled:opacity-60">Cancel</button>
              <button type="submit" disabled={inquirySubmitting} className="min-h-[40px] rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-60">
                {inquirySubmitting ? 'Sending…' : 'Send Inquiry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {reportTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !reportSubmitting) setReportTarget(null);
          }}
        >
          <form onSubmit={submitReport} role="dialog" aria-modal="true" aria-labelledby="trader-report-title" className="w-full max-w-[440px] rounded-[20px] border border-[#D49B35]/30 bg-white p-5 shadow-xl">
            <h2 id="trader-report-title" className="font-headline text-lg font-semibold text-primary">Report {reportTarget.name}</h2>
            <fieldset className="mt-4 flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium text-primary">Why are you reporting this trader?</legend>
              {reportReasons.map((reason) => (
                <label key={reason.value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-primary/10 px-3 py-2 text-sm text-on-surface">
                  <input
                    type="radio"
                    name="trader-report-reason"
                    value={reason.value}
                    checked={reportReason === reason.value}
                    onChange={(event) => setReportReason(event.target.value)}
                    className="h-4 w-4 border-primary/30 text-primary focus:ring-leaf"
                  />
                  {reason.label}
                </label>
              ))}
            </fieldset>
            <label className="mt-3 block text-sm font-medium text-primary">
              Note (optional)
              <textarea
                value={reportDetails}
                onChange={(event) => setReportDetails(event.target.value)}
                maxLength={500}
                rows={3}
                className="mt-1 w-full rounded-lg border border-primary/15 text-sm text-primary focus:border-leaf focus:ring-leaf/25"
              />
            </label>
            {reportError && <p role="alert" className="mt-2 text-sm text-red-700">{reportError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} disabled={reportSubmitting} className="min-h-[40px] rounded-lg border border-primary/15 px-4 text-sm text-primary disabled:opacity-60">Cancel</button>
              <button type="submit" disabled={reportSubmitting} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#8D4B0C] px-4 text-sm font-semibold text-white disabled:opacity-60">
                {reportSubmitting && <Icon name="progress_activity" className="animate-spin text-[15px]" />}
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[70] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-primary px-4 py-3 text-sm text-on-primary shadow-lg" role="status">
          <span>{toast}</span>
          <button type="button" onClick={() => showToast('')} aria-label="Dismiss" className="text-lg leading-none">×</button>
        </div>
      )}
    </MobileShell>
  );
}
