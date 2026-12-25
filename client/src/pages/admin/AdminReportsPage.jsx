import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatINR, timeAgo } from '../../utils/format';

export function AdminReportsPage({ initialTab = 'pending' }) {
  const [tab, setTab] = useState(initialTab);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesMap, setNotesMap] = useState({});
  const [previewReport, setPreviewReport] = useState(null);
  const [actingId, setActingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/admin/reports?status=${tab}`);
      setReports(data.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleReview = async (reportId, status) => {
    setActingId(reportId);
    setError('');
    try {
      await apiRequest(`/api/admin/reports/${reportId}/review`, {
        method: 'PATCH',
        body: { status, adminNotes: notesMap[reportId] || '' },
      });
      await loadReports();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const tabs = [
    { id: 'pending', label: 'Pending Queue' },
    { id: 'flagged', label: 'Suspicious' },
    { id: 'verified', label: 'Verified' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'all', label: 'All' },
  ];

  return (
    <MobileShell wide subtitle="Admin Verification & Moderation">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">
            {tab === 'flagged'
              ? 'Suspicious Reports'
              : tab === 'pending'
              ? 'Price Verification Queue'
              : 'Submission Management'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Inspect receipt proofs, deviation vs Agmarknet, and approve or reject submissions
          </p>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 min-h-[38px] px-4 rounded-full font-label text-label-sm transition ${
                tab === item.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface border border-outline-variant'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-48 rounded-lg bg-surface-container-lowest animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-lg p-8 text-center border border-outline-variant/60">
            <Icon name="task_alt" className="text-[40px] text-secondary" />
            <p className="font-body text-body-md text-on-surface-variant mt-2">
              No {tab === 'all' ? '' : tab} reports in this queue right now.
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {reports.map((r) => {
              const diffPct =
                r.officialPrice && r.officialPrice > 0
                  ? ((Number(r.price_per_q) - r.officialPrice) / r.officialPrice) * 100
                  : null;

              return (
                <article
                  key={r.id}
                  className={`bg-surface-container-lowest rounded-lg p-4 shadow-sm flex flex-col gap-3 border ${
                    r.status === 'flagged'
                      ? 'border-2 border-warning'
                      : 'border-outline-variant/70'
                  }`}
                >
                  <header className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-title text-title-md text-on-surface">
                          {r.mandiName} · {r.cropName} (Grade {r.grade})
                        </h2>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="font-body text-label-sm text-on-surface-variant mt-0.5">
                        By {r.reporter_name} · {r.quantity_q}q · {timeAgo(r.created_at)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-headline-md text-primary tabular-nums">
                        {formatINR(r.price_per_q)}/q
                      </span>
                      {diffPct !== null && (
                        <p
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            Math.abs(diffPct) > 20 ? 'text-error' : 'text-on-surface-variant'
                          }`}
                        >
                          {diffPct >= 0 ? '+' : ''}
                          {diffPct.toFixed(1)}% vs official ({formatINR(r.officialPrice)})
                        </p>
                      )}
                    </div>
                  </header>

                  {/* Anomaly alert box */}
                  {(r.anomaly_score > 0 || r.flag_reason) && (
                    <div className="p-2.5 rounded-md bg-warning-container text-on-warning-container text-label-sm font-body flex items-start gap-2">
                      <Icon name="warning" className="text-[18px] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Anomaly Score: {r.anomaly_score}/100
                        </p>
                        {r.flag_reason && <p className="mt-0.5">{r.flag_reason}</p>}
                      </div>
                    </div>
                  )}

                  {/* Receipt Info */}
                  <div className="flex items-center justify-between gap-2 bg-surface-container-low rounded-md px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        name={r.receiptUrl ? 'receipt_long' : 'image_not_supported'}
                        className={`text-[18px] shrink-0 ${
                          r.receiptUrl ? 'text-secondary' : 'text-outline'
                        }`}
                      />
                      <span className="font-label text-label-sm text-on-surface truncate">
                        {r.receipt_name || 'No receipt attached'}
                      </span>
                    </div>
                    {r.receiptUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewReport(r)}
                        className="font-label text-label-sm text-primary hover:underline shrink-0"
                      >
                        Preview Slip
                      </button>
                    )}
                  </div>

                  {/* Admin Notes & Actions */}
                  <input
                    type="text"
                    placeholder={r.admin_notes || 'Add review note (optional)'}
                    value={notesMap[r.id] || ''}
                    onChange={(e) => setNotesMap((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className="min-h-[38px] px-3 rounded-md bg-surface-container-low border border-outline-variant text-body-md"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'verified')}
                      className="min-h-[40px] rounded-full bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'flagged')}
                      className="min-h-[40px] rounded-full bg-warning-container text-on-warning-container font-label text-label-sm disabled:opacity-50"
                    >
                      Flag
                    </button>
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'rejected')}
                      className="min-h-[40px] rounded-full bg-error-container text-on-error-container font-label text-label-sm disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Receipt Preview Modal */}
      {previewReport && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setPreviewReport(null)}
        >
          <div
            className="w-full max-w-lg bg-surface rounded-xl border border-outline-variant shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between bg-surface-container-lowest">
              <h3 className="font-title text-title-md text-on-surface truncate">
                {previewReport.receipt_name || 'Mandi Slip'}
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
              <img
                src={previewReport.receiptUrl}
                alt="Uploaded mandi slip"
                className="max-h-[60vh] rounded-md border border-outline-variant object-contain bg-white"
              />
              {previewReport.receipt_hash && (
                <p className="font-mono text-[11px] text-on-surface-variant break-all text-center">
                  SHA-256: {previewReport.receipt_hash}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
