import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';

export function TraderOfferFormPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [crop, setCrop] = useState('');
  const [mandi, setMandi] = useState('');
  const [grade, setGrade] = useState('A');
  const [offerPricePerQ, setOfferPricePerQ] = useState('');
  const [minQtyQ, setMinQtyQ] = useState('10');
  const [maxQtyQ, setMaxQtyQ] = useState('100');
  const [buyerType, setBuyerType] = useState('fpo');
  const [buyerName, setBuyerName] = useState(user?.organization_name || user?.full_name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([apiRequest('/api/crops'), apiRequest('/api/mandis')])
      .then(([cRes, mRes]) => {
        const cs = cRes.crops || [];
        const ms = mRes.mandis || [];
        setCrops(cs);
        setMandis(ms);
        if (cs[0]) setCrop((prev) => prev || cs[0].slug);
        if (ms[0]) setMandi((prev) => prev || ms[0].slug);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/offers', {
        method: 'POST',
        body: {
          crop,
          mandi,
          grade,
          offerPricePerQ: Number(offerPricePerQ),
          minQtyQ: Number(minQtyQ),
          maxQtyQ: Number(maxQtyQ),
          buyerType,
          buyerName,
          contactPhone,
          notes,
        },
      });
      navigate('/trader/rates', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell wide subtitle={user?.organization_name || 'Publish Buying Offer'}>
      <div className="flex flex-col gap-4 lg:mx-auto lg:w-full lg:max-w-4xl">
        <div>
          <h1 className="font-headline text-headline-md text-primary">Publish Buying Offer</h1>
          <p className="font-body text-[13px] text-on-surface-variant">
            Visible immediately on Farmer Compare Mandis cards
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="soft-surface-card flex flex-col gap-3.5 rounded-[22px] p-4 lg:grid lg:grid-cols-2 lg:items-start lg:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Crop</span>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="min-h-[46px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              >
                {crops.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name_en} ({c.name_hi})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Mandi</span>
              <select
                value={mandi}
                onChange={(e) => setMandi(e.target.value)}
                className="min-h-[46px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              >
                {mandis.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <span className="font-label text-[12px] text-on-surface-variant">Quality Grade</span>
            <div className="grid grid-cols-3 gap-2">
              {['A', 'B', 'C'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`min-h-[42px] rounded-[14px] font-label text-label-lg transition-all ${
                    grade === g
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low border border-outline-variant text-primary'
                  }`}
                >
                  Grade {g}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">
              Buying Price (₹ / quintal)
            </span>
            <input
              type="number"
              required
              min={1}
              value={offerPricePerQ}
              onChange={(e) => setOfferPricePerQ(e.target.value)}
              className="min-h-[48px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant font-headline text-title-md tabular-nums focus:border-leaf focus:ring-2 focus:ring-leaf/25"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Min Qty (q)</span>
              <input
                type="number"
                required
                min={1}
                value={minQtyQ}
                onChange={(e) => setMinQtyQ(e.target.value)}
                className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">Max Qty (q)</span>
              <input
                type="number"
                required
                min={1}
                value={maxQtyQ}
                onChange={(e) => setMaxQtyQ(e.target.value)}
                className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <button
              type="button"
              onClick={() => setBuyerType('fpo')}
              className={`min-h-[40px] rounded-[14px] font-label text-label-sm transition-all ${
                buyerType === 'fpo'
                  ? 'bg-sprout border border-leaf/25 text-primary font-medium'
                  : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
              }`}
            >
              FPO Buyer
            </button>
            <button
              type="button"
              onClick={() => setBuyerType('trader')}
              className={`min-h-[40px] rounded-[14px] font-label text-label-sm transition-all ${
                buyerType === 'trader'
                  ? 'bg-sprout border border-leaf/25 text-primary font-medium'
                  : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
              }`}
            >
              Private Trader
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Buyer / FPO Name</span>
            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Contact Phone</span>
            <input
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-[14px] bg-surface-container-low border border-outline-variant"
            />
          </label>

          <label className="flex flex-col gap-1 lg:col-span-2">
            <span className="font-label text-[12px] text-on-surface-variant">Terms / Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Same-day RTGS payment, moisture < 12%"
              className="px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-primary text-on-primary shadow-pill font-label text-label-lg transition hover:bg-primary-container disabled:opacity-60 lg:col-span-2"
          >
            <Icon name="check_circle" className="text-[20px]" />
            <span>{submitting ? 'Publishing…' : 'Publish Offer'}</span>
          </button>
        </form>
      </div>
    </MobileShell>
  );
}
