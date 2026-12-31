import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, timeAgo } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';

export function VerifierQueuePage() {
  const { user, refreshProfile } = useAuth();
  const { lang, t } = useLanguage();
  const tx = t.verifierQueuePage;
  const isValidator =
    user?.role === 'verifier' ||
    ((user?.role === 'farmer' || user?.role === 'trader') && Number(user?.trust_score || 0) >= 80);

  const [tab, setTab] = useState(isValidator ? 'flagged' : 'pending');
  const [queue, setQueue] = useState([]);
  const [validatorStatus, setValidatorStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reasonMap, setReasonMap] = useState({});
  const [previewReport, setPreviewReport] = useState(null);
  const [actingId, setActingId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const formatRelativeTime = (timestamp) => {
    const elapsed = timeAgo(timestamp);
    if (lang !== 'hi') return elapsed;
    if (elapsed === 'Just now') return tx.justNow;
    const [, count, unit] = elapsed.match(/^(\d+)([mhd]) ago$/) || [];
    if (!count) return elapsed;
    const key = unit === 'm' ? 'minutesAgo' : unit === 'h' ? 'hoursAgo' : 'daysAgo';
    return tx[key].replace('{count}', count);
  };
  const localizeVoteReason = (reason) => {
    if (lang !== 'hi') return reason;
    const translationsByReason = {
      'Account cannot vote.': tx.voteReasons.account,
      'System Admin cannot verify or vote on market prices.': tx.voteReasons.admin,
      'You cannot vote on your own price report.': tx.voteReasons.ownReport,
      'This report has already been resolved by consensus.': tx.voteReasons.resolved,
      'Flagged outlier reports require a Community Verifier or Trust Score >= 80.': tx.voteReasons.flagged,
      'Requires Verifier role, Trader with Trust >= 65, or Trust >= 80.': tx.voteReasons.trustRequired,
    };
    return translationsByReason[reason] || reason;
  };
  const localizeFlagReason = (reason) => {
    if (lang !== 'hi' || !reason) return reason;
    return reason
      .replace(/Price ([+-]?\d+(?:\.\d+)?)% vs Agmarknet baseline \(₹([\d,]+)\/q\)/g, (_match, percent, price) =>
        tx.priceVsAgmarknet.replace('{percent}', percent).replace('{price}', price)
      )
      .replace(/Price ([+-]?\d+(?:\.\d+)?)% above Agmarknet baseline \(₹([\d,]+)\/q\)/g, (_match, percent, price) =>
        tx.priceAboveAgmarknet.replace('{percent}', percent).replace('{price}', price)
      )
      .replace(/Price ([+-]?\d+(?:\.\d+)?)% below official rate/g, (_match, percent) =>
        tx.priceBelowOfficial.replace('{percent}', percent)
      )
      .replace(/Duplicate receipt slip hash detected(?: \(already submitted earlier\))?/g, tx.duplicateReceipt)
      .replace(/No receipt slip attached|no receipt proof attached/gi, tx.noReceiptReason);
  };

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/verifier/queue?status=${tab}`);
      setQueue(data.queue || []);
      setValidatorStatus(data.validatorStatus || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleVote = async (reportId, vote) => {
    setActingId(reportId);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest(`/api/reports/${reportId}/vote`, {
        method: 'POST',
        body: { vote, reason: reasonMap[reportId] || '' },
      });
      setFeedback(
        res.resolved
          ? tx.voteResolved.replace(
              '{status}',
              tx.statusLabels[res.consensus?.resolvedStatus] || res.consensus?.resolvedStatus || ''
            )
          : tx.voteRecorded
      );
      if (res.resolved) refreshProfile();
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const tabs = isValidator
    ? [
        { id: 'flagged', label: t.flaggedOutliers || 'Flagged Outliers' },
        { id: 'pending', label: t.pendingQueue || 'Pending Rates' },
        { id: 'resolved', label: t.resolved || 'Resolved' },
      ]
    : [
        { id: 'pending', label: t.pendingQueue || 'Pending Rates' },
        { id: 'resolved', label: t.resolved || 'Resolved' },
      ];

  return (
    <MobileShell wide subtitle={t.verifierDesk || 'Community Consensus Validator'}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-md text-primary">
              {t.verifierQueueTitle || 'Community Verification Queue'}
            </h1>
            <p className="font-body text-[13.5px] text-on-surface-variant">
              {t.verifierQueueSub ||
                'Upvote accurate mandi rates or dispute outliers. Reports resolve automatically at consensus quorum.'}
            </p>
          </div>
          <Link
            to="/verifier/history"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-white border border-primary/10 shadow-card-soft font-label text-label-sm text-primary hover:bg-sprout/60 transition self-start sm:self-auto"
          >
            <Icon name="history" className="text-[18px] text-leaf" />
            <span>{t.myVotes || 'My Votes'}</span>
          </Link>
        </div>

        {/* Validator Weight Strip */}
        <section className="glass-price-card rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-sprout text-leaf flex items-center justify-center shrink-0">
              <Icon name="verified_user" filled className="text-[22px]" />
            </div>
            <div>
              <p className="font-headline text-[14px] font-medium text-primary">
                        {validatorStatus?.isValidator || isValidator
                          ? tx.trustedValidator
                          : tx.peerTraderConfirm}
              </p>
              <p className="font-body text-[12px] text-on-surface-variant">
                {tx.quorum}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sprout border border-leaf/20 font-label text-[12px] text-primary tabular-nums">
            {tx.trust.replace('{score}', user?.trust_score ?? 60)}
          </span>
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setFeedback('');
                setError('');
              }}
              className={`shrink-0 min-h-[38px] px-4 rounded-full font-label text-label-sm transition-all ${
                tab === item.id
                  ? 'bg-primary text-on-primary shadow-pill'
                  : 'bg-white text-on-surface border border-primary/10 shadow-card-soft'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm flex items-center gap-2">
            <Icon name="check_circle" filled className="text-[18px] text-leaf" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-52 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
            ))}
          </div>
        ) : queue.length === 0 ? (
          <div className="soft-surface-card rounded-[22px] p-8 text-center">
            <Icon name="task_alt" className="text-[40px] text-leaf" />
            <p className="font-body text-body-md text-on-surface-variant mt-2">
              {tx.noReports.replace('{status}', tx.statusNames[tab] || tab)}
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {queue.map((r) => {
              const c = r.consensus || {};
              const diffPct =
                r.officialPrice && r.officialPrice > 0
                  ? ((Number(r.price_per_q) - r.officialPrice) / r.officialPrice) * 100
                  : null;
              const progressPct = Math.min(100, Math.round((Math.abs(c.netMargin || 0) / (c.threshold || 4)) * 100));
              const leadingUp = (c.netMargin || 0) >= 0;

              return (
                <article
                  key={r.id}
                  className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-3 ${
                    r.status === 'flagged' ? 'ring-1 ring-warning/45' : ''
                  }`}
                >
                  <header className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-headline text-[15px] font-medium text-primary">
                          {lang === 'hi' && r.mandiName === 'Unknown Mandi'
                            ? tx.unknownMandi
                            : localizeMandiName({ name: r.mandiName, slug: r.mandiSlug }, lang)} · {lang === 'hi'
                            ? r.cropNameHi || (r.cropName === 'Unknown Crop' ? tx.unknownCrop : r.cropName)
                            : r.cropName} ({tx.grade} {r.grade})
                        </h2>
                        <StatusBadge status={r.status} label={tx.statusLabels[r.status]} />
                        {c.needsValidator && r.status !== 'verified' && r.status !== 'rejected' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container/80 text-on-warning-container font-label text-[10.5px]">
                            {tx.needsValidator}
                          </span>
                        )}
                      </div>
                      <p className="font-body text-[12px] text-on-surface-variant mt-0.5">
                        {tx.reportBy
                          .replace(
                            '{name}',
                            lang === 'hi' && r.reporter_name === 'Unknown Caller'
                              ? tx.unknownReporter
                              : r.reporter_name
                          )
                          .replace('{quantity}', r.quantity_q)
                          .replace('{time}', formatRelativeTime(r.created_at))}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-[20px] font-semibold text-primary tabular-nums">
                        {formatINR(r.price_per_q)}/q
                      </span>
                      {diffPct !== null && (
                        <p
                          className={`font-mono text-[11px] font-medium tabular-nums ${
                            Math.abs(diffPct) > 20 ? 'text-error' : 'text-on-surface-variant'
                          }`}
                        >
                          {tx.officialComparison
                            .replace('{percent}', `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}`)
                            .replace('{price}', formatINR(r.officialPrice))}
                        </p>
                      )}
                    </div>
                  </header>

                  {/* Anomaly alert */}
                  {(r.anomaly_score > 0 || r.flag_reason) && (
                    <div className="p-2.5 rounded-[12px] bg-warning-container text-on-warning-container text-label-sm font-body flex items-start gap-2">
                      <Icon name="warning" className="text-[18px] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium">{tx.anomalyScore.replace('{score}', r.anomaly_score)}</p>
                        {r.flag_reason && <p className="mt-0.5">{localizeFlagReason(r.flag_reason)}</p>}
                      </div>
                    </div>
                  )}

                  {/* Receipt & GPS proof */}
                  <div className="flex items-center justify-between gap-2 bg-surface-container-low rounded-[12px] px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        name={r.receiptUrl ? 'receipt_long' : 'image_not_supported'}
                        className={`text-[18px] shrink-0 ${r.receiptUrl ? 'text-leaf' : 'text-outline'}`}
                      />
                      <span className="font-label text-[12px] text-primary truncate">
                        {r.receipt_name || tx.noReceipt}
                      </span>
                    </div>
                    {r.receiptUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewReport(r)}
                        className="font-label text-[12px] text-leaf font-medium hover:underline shrink-0"
                      >
                        {tx.previewSlip}
                      </button>
                    )}
                  </div>

                  {/* Consensus progress bar */}
                  <div className="rounded-[12px] border border-outline-variant/60 bg-white/70 px-3 py-2.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11.5px] font-label tabular-nums">
                      <span className="text-leaf">▲ {tx.up}: {c.upvotesWeight ?? 0} ({c.upVoters ?? 0})</span>
                      <span className="text-on-surface-variant">
                        {tx.netMargin
                          .replace('{net}', c.netMargin >= 0 ? `+${c.netMargin}` : c.netMargin)
                          .replace('{threshold}', c.threshold ?? 4)}
                      </span>
                      <span className="text-error">▼ {tx.down}: {c.downvotesWeight ?? 0} ({c.downVoters ?? 0})</span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ease-out ${leadingUp ? 'bg-leaf' : 'bg-error'}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {r.myVote && (
                      <p className="text-[11px] font-label text-primary">
                        {tx.yourVote} <strong className="uppercase">{r.myVote.vote}</strong> {tx.voteWeight.replace('{weight}', r.myVote.weight)}
                      </p>
                    )}
                  </div>

                  {r.canVote ? (
                    <>
                      <input
                        type="text"
                        placeholder={tx.optionalNote}
                        value={reasonMap[r.id] || ''}
                        onChange={(e) => setReasonMap((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        className="min-h-[38px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-body-md"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={actingId === r.id}
                          onClick={() => handleVote(r.id, 'up')}
                          className={`min-h-[42px] rounded-full font-label text-label-sm inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 ${
                            r.myVote?.vote === 'up'
                              ? 'bg-leaf text-white shadow-pill'
                              : 'bg-primary text-on-primary shadow-pill hover:bg-primary-container'
                          }`}
                        >
                          <Icon name="thumb_up" filled={r.myVote?.vote === 'up'} className="text-[17px]" />
                          <span>{t.upvoteVerify || 'Upvote (Verify)'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={actingId === r.id}
                          onClick={() => handleVote(r.id, 'down')}
                          className={`min-h-[42px] rounded-full font-label text-label-sm inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 ${
                            r.myVote?.vote === 'down'
                              ? 'bg-error text-white'
                              : 'bg-error-container text-on-error-container hover:brightness-95'
                          }`}
                        >
                          <Icon name="thumb_down" filled={r.myVote?.vote === 'down'} className="text-[17px]" />
                          <span>{t.downvoteDispute || 'Downvote (Dispute)'}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-[12px] font-label text-on-surface-variant bg-surface-container-low rounded-[10px] px-3 py-2">
                      {localizeVoteReason(r.cannotVoteReason || tx.votingLocked)}
                    </p>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>

      {previewReport && (
        <div
          className="fixed inset-0 z-50 bg-forest/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPreviewReport(null)}
        >
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[24px] border border-white/80 bg-surface shadow-nav"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between bg-white">
              <h3 className="font-headline text-title-md text-primary truncate">
                {previewReport.receipt_name || tx.mandiSlip}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewReport(null)}
                className="w-8 h-8 rounded-full hover:bg-surface-container-low flex items-center justify-center"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="p-4 bg-surface-container-low flex flex-col gap-3 items-center">
              {/\.pdf(\?|$)/i.test(previewReport.receiptUrl || '') ||
              /\.pdf$/i.test(previewReport.receipt_name || '') ? (
                <div className="w-full flex flex-col gap-2 items-center">
                  <iframe
                    src={previewReport.receiptUrl}
                    title={tx.uploadedPdf}
                    className="w-full h-[55vh] rounded-[14px] border border-outline-variant bg-white"
                  />
                  <a
                    href={previewReport.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-label text-[12px] text-leaf font-medium hover:underline"
                  >
                    {tx.openPdf}
                  </a>
                </div>
              ) : (
                <img
                  src={previewReport.receiptUrl}
                  alt={tx.uploadedSlip}
                  className="max-h-[60vh] rounded-[14px] border border-outline-variant object-contain bg-white"
                />
              )}
              {previewReport.location_label && (
                <p className="font-label text-[12px] text-primary">
                  {tx.gpsGate} {previewReport.location_label}
                </p>
              )}
              {previewReport.receipt_hash && (
                <p className="font-mono text-[11px] text-on-surface-variant break-all text-center">
                  {tx.sha256} {previewReport.receipt_hash}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
