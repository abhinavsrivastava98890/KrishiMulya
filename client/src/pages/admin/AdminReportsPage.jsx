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
          <h1 className="font-headline text-headline-md text-primary">
            {tab === 'flagged'
              ? 'Suspicious Reports'
              : tab === 'pending'
              ? 'Price Verification Queue'
              : 'Submission Management'}
          </h1>
          <p className="font-body text-[13.5px] text-on-surface-variant">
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

        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-48 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="soft-surface-card rounded-[22px] p-8 text-center">
            <Icon name="task_alt" className="text-[40px] text-leaf" />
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
                  className={`soft-surface-card rounded-[20px] p-4 flex flex-col gap-3 ${
                    r.status === 'flagged' ? 'ring-1 ring-warning/45' : ''
                  }`}
                >
                  <header className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-headline text-[15px] font-medium text-primary">
                          {r.mandiName} · {r.cropName} (Grade {r.grade})
                        </h2>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="font-body text-[12px] text-on-surface-variant mt-0.5">
                        By {r.reporter_name} · {r.quantity_q}q · {timeAgo(r.created_at)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-[20px] font-semibold text-primary tabular-nums">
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
                    <div className="p-2.5 rounded-[12px] bg-warning-container text-on-warning-container text-label-sm font-body flex items-start gap-2">
                      <Icon name="warning" className="text-[18px] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Anomaly Score: {r.anomaly_score}/100</p>
                        {r.flag_reason && <p className="mt-0.5">{r.flag_reason}</p>}
                      </div>
                    </div>
                  )}

                  {/* Receipt Info */}
                  <div className="flex items-center justify-between gap-2 bg-surface-container-low rounded-[12px] px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        name={r.receiptUrl ? 'receipt_long' : 'image_not_supported'}
                        className={`text-[18px] shrink-0 ${
                          r.receiptUrl ? 'text-leaf' : 'text-outline'
                        }`}
                      />
                      <span className="font-label text-[12px] text-primary truncate">
                        {r.receipt_name || 'No receipt attached'}
                      </span>
                    </div>
                    {r.receiptUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewReport(r)}
                        className="font-label text-[12px] text-leaf font-semibold hover:underline shrink-0"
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
                    className="min-h-[38px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-body-md"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'verified')}
                      className="min-h-[40px] rounded-full bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container disabled:opacity-50 transition"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'flagged')}
                      className="min-h-[40px] rounded-full bg-warning-container text-on-warning-container font-label text-label-sm disabled:opacity-50 transition"
                    >
                      Flag
                    </button>
                    <button
                      type="button"
                      disabled={actingId === r.id}
                      onClick={() => handleReview(r.id, 'rejected')}
                      className="min-h-[40px] rounded-full bg-error-container text-on-error-container font-label text-label-sm disabled:opacity-50 transition"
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
          className="fixed inset-0 z-50 bg-forest/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPreviewReport(null)}
        >
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[24px] border border-white/80 bg-surface shadow-nav"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between bg-white">
              <h3 className="font-headline text-title-md text-primary truncate">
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
                className="max-h-[60vh] rounded-[14px] border border-outline-variant object-contain bg-white"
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
