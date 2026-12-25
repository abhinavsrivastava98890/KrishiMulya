import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatShortDateTime, timeAgo } from '../../utils/format';

export function ReportPricePage() {
  const [searchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const fileRef = useRef(null);

  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [myReports, setMyReports] = useState([]);

  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || 'wheat');
  const [mandiSlug, setMandiSlug] = useState('kanpur');
  const [pricePerQ, setPricePerQ] = useState('2450');
  const [quantityQ, setQuantityQ] = useState('20');
  const [grade, setGrade] = useState('A');
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [gps, setGps] = useState({ lat: null, lng: null, label: 'Kanpur Mandi Gate #2' });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  const loadMyReports = () => {
    apiRequest('/api/reports/mine')
      .then((res) => setMyReports(res.reports || []))
      .catch(() => {});
  };

  useEffect(() => {
    Promise.all([apiRequest('/api/crops'), apiRequest('/api/mandis')])
      .then(([cRes, mRes]) => {
        setCrops(cRes.crops || []);
        const ms = mRes.mandis || [];
        setMandis(ms);
        if (ms[0]) setGps((prev) => ({ ...prev, label: ms[0].gate_label || ms[0].name }));
      })
      .catch(() => {});
    loadMyReports();

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGps((prev) => ({
            ...prev,
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
          }));
        },
        () => {}
      );
    }
  }, []);

  const handleMandiChange = (slug) => {
    setMandiSlug(slug);
    const m = mandis.find((x) => x.slug === slug);
    if (m) setGps((prev) => ({ ...prev, label: m.gate_label || m.name }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Receipt file must be 5 MB or smaller.');
      return;
    }
    setError('');
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setReceiptPreview(URL.createObjectURL(file));
    } else {
      setReceiptPreview(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('crop', cropSlug);
      formData.append('mandi', mandiSlug);
      formData.append('grade', grade);
      formData.append('pricePerQ', pricePerQ);
      formData.append('quantityQ', quantityQ);
      formData.append('locationLabel', gps.label);
      if (gps.lat !== null) formData.append('lat', String(gps.lat));
      if (gps.lng !== null) formData.append('lng', String(gps.lng));
      if (receiptFile) formData.append('receipt', receiptFile);

      const res = await apiRequest('/api/reports', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
      setSubmitted(res);
      loadMyReports();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(null);
    setReceiptFile(null);
    setReceiptPreview(null);
    setError('');
  };

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">{t.reportPrice}</h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {t.reportSubtitle}
          </p>
        </div>

        {submitted ? (
          <section
            className={`bg-surface-container-lowest rounded-lg p-6 border-2 shadow-sm flex flex-col items-center text-center gap-3 ${
              submitted.report.status === 'flagged' ? 'border-warning' : 'border-secondary'
            }`}
          >
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center ${
                submitted.report.status === 'flagged'
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              <Icon
                name={submitted.report.status === 'flagged' ? 'flag' : 'verified'}
                filled
                className="text-[32px]"
              />
            </div>
            <h2 className="font-headline text-headline-md text-on-surface">
              {submitted.report.status === 'flagged'
                ? 'Queued for extra verification'
                : 'Price submitted for verification.'}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {submitted.message}
            </p>
            {submitted.report.flag_reason && (
              <div className="w-full text-left p-3 rounded-md bg-warning-container text-on-warning-container font-body text-label-sm">
                <b>Anomaly check:</b> {submitted.report.flag_reason}
              </div>
            )}
            <div className="w-full grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[44px] px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-lg"
              >
                Report Another
              </button>
              <Link
                to={`/farmer/compare?crop=${cropSlug}`}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full bg-primary text-on-primary font-label text-label-lg"
              >
                View Mandis
              </Link>
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && (
              <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
                {error}
              </div>
            )}

            <section className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-lg text-on-surface">Select Crop</span>
                <select
                  value={cropSlug}
                  onChange={(e) => setCropSlug(e.target.value)}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30"
                >
                  {crops.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {lang === 'hi' ? `${c.name_hi} (${c.name_en})` : `${c.name_en} (${c.name_hi})`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-lg text-on-surface">Select Mandi</span>
                <select
                  value={mandiSlug}
                  onChange={(e) => handleMandiChange(e.target.value)}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30"
                >
                  {mandis.map((m) => (
                    <option key={m.slug} value={m.slug}>
                      {m.name} ({m.default_distance_km} km)
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">Price (₹/q)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pricePerQ}
                    onChange={(e) => setPricePerQ(e.target.value)}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-title text-title-md tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/30"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">Quantity (q)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantityQ}
                    onChange={(e) => setQuantityQ(e.target.value)}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-title text-title-md tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/30"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-on-surface">Crop Quality Grade</span>
                <div className="grid grid-cols-3 gap-2">
                  {['A', 'B', 'C'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(g)}
                      aria-pressed={grade === g}
                      className={`min-h-[44px] rounded-md font-label text-label-lg transition-colors ${
                        grade === g
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      Grade {g}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Real Receipt Upload */}
            <section className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-3">
              <span className="font-label text-label-lg text-on-surface">{t.uploadSlip}</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`w-full min-h-[104px] p-4 rounded-md border-2 border-dashed flex flex-col items-center justify-center gap-1.5 transition-colors ${
                  receiptFile
                    ? 'border-secondary bg-secondary-container/20'
                    : 'border-outline-variant bg-surface-container-low hover:border-primary'
                }`}
              >
                {receiptPreview ? (
                  <img
                    src={receiptPreview}
                    alt="Receipt preview"
                    className="h-24 rounded-md object-cover border border-outline-variant"
                  />
                ) : (
                  <Icon
                    name={receiptFile ? 'receipt_long' : 'add_a_photo'}
                    className="text-[28px] text-primary"
                  />
                )}
                <span className="font-label text-label-lg text-on-surface truncate max-w-full">
                  {receiptFile ? receiptFile.name : t.tapCapture}
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  {receiptFile ? 'SHA-256 duplicate check enabled (+25 pts)' : t.boostTrust}
                </span>
              </button>

              {receiptFile && (
                <button
                  type="button"
                  onClick={() => {
                    setReceiptFile(null);
                    setReceiptPreview(null);
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                  className="self-end font-label text-label-sm text-error hover:underline"
                >
                  Remove attachment
                </button>
              )}

              <div className="flex items-center justify-between gap-2 bg-surface-variant/60 rounded-md px-3 py-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon name="gps_fixed" className="text-[16px] text-primary shrink-0" />
                  <span className="font-label text-label-sm text-on-surface truncate">
                    {gps.label}
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                  {formatShortDateTime()}
                </span>
              </div>
            </section>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-sm hover:bg-primary-container disabled:opacity-60 transition"
            >
              <Icon name="check_circle" className="text-[20px]" />
              <span>{submitting ? 'Checking & Submitting…' : t.submitPrice}</span>
            </button>
          </form>
        )}

        {/* Farmer's Recent Submissions */}
        {myReports.length > 0 && (
          <section className="flex flex-col gap-2.5 pt-2">
            <h2 className="font-title text-title-md text-on-surface">Your Recent Reports</h2>
            {myReports.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="bg-surface-container-lowest rounded-lg p-3.5 border border-outline-variant/60 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-title text-label-lg text-on-surface">
                      {r.mandiName} · {r.cropName}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="font-mono text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                    {formatINR(r.price_per_q)}/q · {r.quantity_q}q · Grade {r.grade} ·{' '}
                    {timeAgo(r.created_at)}
                  </p>
                </div>
                {r.trust_points_awarded > 0 && (
                  <span className="px-2 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] shrink-0">
                    +{r.trust_points_awarded} pts
                  </span>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
