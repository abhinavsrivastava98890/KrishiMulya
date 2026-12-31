import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { formatINR, timeAgo } from '../../utils/format';

function statusStyle(status) {
  if (status === 'confirmed' || status === 'accepted') return 'bg-sprout text-leaf';
  if (status === 'rejected' || status === 'disputed') return 'bg-error-container text-on-error-container';
  return 'bg-warning-container text-on-warning-container';
}

export function FarmerInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [receiptInputs, setReceiptInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadInquiries = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiRequest('/api/inquiries/mine');
      setInquiries(data.inquiries || []);
    } catch (requestError) {
      setLoadError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInquiries();
  }, []);

  const updateReceiptInput = (inquiryId, patch) => {
    setReceiptInputs((current) => ({
      ...current,
      [inquiryId]: { ...current[inquiryId], ...patch },
    }));
  };

  const submitReceipt = async (event, inquiry) => {
    event.preventDefault();
    const fields = receiptInputs[inquiry.id] || {};
    if (!fields.file) {
      setError('Attach the mandi receipt or purchase slip.');
      return;
    }

    setSubmittingId(inquiry.id);
    setError('');
    setMessage('');
    const body = new FormData();
    body.append('quantityQ', fields.quantityQ || String(inquiry.quantity_q));
    body.append('pricePerQ', fields.pricePerQ || String(inquiry.offer_price_per_q));
    body.append('receipt', fields.file);
    try {
      const result = await apiRequest(`/api/inquiries/${inquiry.id}/receipt`, {
        method: 'POST',
        body,
        isFormData: true,
      });
      setMessage(result.message || 'Receipt submitted for trader confirmation.');
      await loadInquiries();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <MobileShell wide subtitle="My farmer inquiries">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-md text-primary">My Inquiries & Receipts</h1>
            <p className="mt-1 text-sm text-on-surface-variant">
              Follow trader responses and submit a real purchase slip after an inquiry is accepted.
            </p>
          </div>
          <Link to="/farmer/compare" className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-primary px-4 text-sm font-medium text-on-primary">
            <Icon name="storefront" className="text-[17px]" />
            Find buyers
          </Link>
        </header>

        {message && <p role="status" className="rounded-xl bg-sprout px-3 py-2 text-sm text-primary">{message}</p>}
        {error && <p role="alert" className="rounded-xl bg-error-container px-3 py-2 text-sm text-on-error-container">{error}</p>}

        {loading ? (
          <div className="h-36 animate-pulse rounded-[20px] bg-white shadow-card-soft" />
        ) : loadError ? (
          <section className="rounded-[20px] bg-error-container p-5 text-sm text-on-error-container">
            Your inquiries could not be loaded: {loadError}
          </section>
        ) : inquiries.length === 0 ? (
          <section className="soft-surface-card rounded-[22px] p-8 text-center">
            <Icon name="inbox" className="text-[36px] text-outline" />
            <h2 className="mt-2 font-headline text-lg font-semibold text-primary">No inquiries yet</h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Choose a live trader offer and send an inquiry to start a purchase conversation.
            </p>
          </section>
        ) : (
          <section className="flex flex-col gap-3">
            {inquiries.map((inquiry) => (
              <article key={inquiry.id} className="soft-surface-card rounded-[20px] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-headline text-base font-semibold text-primary">
                      {inquiry.trader_name} · {inquiry.crop_name} · {inquiry.mandi_name}
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                      Grade {inquiry.grade} · {inquiry.quantity_q}q · Offer {formatINR(inquiry.offer_price_per_q)}/q · {timeAgo(inquiry.created_at)}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle(inquiry.receipt_status || inquiry.status)}`}>
                    {inquiry.receipt_status ? `Receipt ${inquiry.receipt_status}` : inquiry.status}
                  </span>
                </div>

                {inquiry.message && <p className="mt-3 rounded-xl bg-surface-container-low px-3 py-2 text-sm text-on-surface-variant">{inquiry.message}</p>}
                {inquiry.status === 'rejected' && (
                  <p className="mt-3 text-sm text-on-surface-variant">The trader declined this inquiry.</p>
                )}

                {inquiry.receipt_id ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/10 bg-white px-3 py-2 text-sm">
                    <span>
                      {inquiry.receipt_quantity_q}q · {formatINR(inquiry.receipt_price_per_q)}/q · {inquiry.receipt_name}
                    </span>
                    {inquiry.receiptUrl && (
                      <a href={inquiry.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-leaf hover:underline">
                        <Icon name="receipt_long" className="text-[17px]" />
                        View slip
                      </a>
                    )}
                    {inquiry.trader_note && <p className="w-full text-xs text-on-surface-variant">{inquiry.trader_note}</p>}
                  </div>
                ) : inquiry.status === 'accepted' ? (
                  <form onSubmit={(event) => submitReceipt(event, inquiry)} className="mt-4 grid gap-3 rounded-xl border border-leaf/20 bg-sprout/30 p-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-on-surface-variant">
                      Actual sold quantity (q)
                      <input
                        type="number"
                        required
                        min="0.01"
                        max={inquiry.quantity_q}
                        step="0.01"
                        value={receiptInputs[inquiry.id]?.quantityQ ?? String(inquiry.quantity_q)}
                        onChange={(event) => updateReceiptInput(inquiry.id, { quantityQ: event.target.value })}
                        className="mt-1 min-h-[42px] w-full rounded-lg border border-primary/15"
                      />
                    </label>
                    <label className="text-xs font-medium text-on-surface-variant">
                      Actual sale rate (₹/q)
                      <input
                        type="number"
                        required
                        min="1"
                        max="500000"
                        value={receiptInputs[inquiry.id]?.pricePerQ ?? String(inquiry.offer_price_per_q)}
                        onChange={(event) => updateReceiptInput(inquiry.id, { pricePerQ: event.target.value })}
                        className="mt-1 min-h-[42px] w-full rounded-lg border border-primary/15"
                      />
                    </label>
                    <label className="text-xs font-medium text-on-surface-variant sm:col-span-2">
                      Mandi receipt / purchase slip (JPG, PNG, WebP or PDF; max 5 MB)
                      <input
                        type="file"
                        required
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(event) => updateReceiptInput(inquiry.id, { file: event.target.files?.[0] || null })}
                        className="mt-1 block w-full text-sm"
                      />
                    </label>
                    <button type="submit" disabled={submittingId === inquiry.id} className="min-h-[42px] rounded-full bg-primary px-4 text-sm font-semibold text-on-primary disabled:opacity-60 sm:col-span-2">
                      {submittingId === inquiry.id ? 'Submitting…' : 'Submit receipt for confirmation'}
                    </button>
                  </form>
                ) : null}
              </article>
            ))}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
