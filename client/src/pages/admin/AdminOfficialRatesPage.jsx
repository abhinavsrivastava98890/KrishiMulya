import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { formatINR } from '../../utils/format';

export function AdminOfficialRatesPage() {
  const [crops, setCrops] = useState([]);
  const [mandis, setMandis] = useState([]);
  const [prices, setPrices] = useState([]);
  const [mandi, setMandi] = useState('');
  const [crop, setCrop] = useState('');
  const [grade, setGrade] = useState('A');
  const [pricePerQ, setPricePerQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const loadData = useCallback(async () => {
    const [cRes, mRes, pRes] = await Promise.all([
      apiRequest('/api/crops'),
      apiRequest('/api/mandis'),
      apiRequest('/api/admin/official-prices'),
    ]);
    const cs = cRes.crops || [];
    const ms = mRes.mandis || [];
    setCrops(cs);
    setMandis(ms);
    if (cs[0]) setCrop((prev) => prev || cs[0].slug);
    if (ms[0]) setMandi((prev) => prev || ms[0].slug);
    setPrices(pRes.prices || []);
  }, []);

  useEffect(() => {
    loadData().catch(() => {});
  }, [loadData]);

  const handleUpsert = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await apiRequest('/api/admin/official-prices', {
        method: 'POST',
        body: { mandi, crop, grade, pricePerQ: Number(pricePerQ) },
      });
      setMsg('Official Agmarknet baseline updated!');
      await loadData();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileShell wide subtitle="Official Agmarknet Rate Management">
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-headline-md text-primary">
            Official Agmarknet Baselines
          </h1>
          <p className="font-body text-[13.5px] text-on-surface-variant">
            These official rates anchor blended pricing, Trust Scores, and anomaly flagging
          </p>
        </div>

        <form
          onSubmit={handleUpsert}
          className="soft-surface-card rounded-[22px] p-4 grid grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Mandi</span>
            <select
              value={mandi}
              onChange={(e) => setMandi(e.target.value)}
              className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant"
            >
              {mandis.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Crop</span>
            <select
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant"
            >
              {crops.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name_en}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Grade</span>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant"
            >
              <option value="A">Grade A</option>
              <option value="B">Grade B</option>
              <option value="C">Grade C</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">Price (₹/q)</span>
            <input
              type="number"
              required
              min={1}
              value={pricePerQ}
              onChange={(e) => setPricePerQ(e.target.value)}
              className="min-h-[44px] px-3 rounded-[14px] bg-surface-container-low border border-outline-variant tabular-nums"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="col-span-2 lg:col-span-1 min-h-[44px] rounded-full bg-primary text-on-primary shadow-pill font-label text-label-lg flex items-center justify-center gap-1.5"
          >
            <Icon name="save" className="text-[18px]" />
            <span>{saving ? 'Saving…' : 'Update Rate'}</span>
          </button>
        </form>

        {msg && (
          <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">
            {msg}
          </div>
        )}

        <div className="soft-surface-card rounded-[22px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[520px]">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low font-label text-[12px] text-on-surface-variant">
                <th className="py-3 px-4">Mandi</th>
                <th className="py-3 px-4">Crop</th>
                <th className="py-3 px-4">Grade</th>
                <th className="py-3 px-4">Official Price</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/50 font-body text-body-md">
              {prices.map((p) => (
                <tr key={p.id} className="hover:bg-sprout/25 transition-colors">
                  <td className="py-3 px-4 font-headline font-semibold text-primary">{p.mandiName}</td>
                  <td className="py-3 px-4">{p.cropName}</td>
                  <td className="py-3 px-4">Grade {p.grade}</td>
                  <td className="py-3 px-4 font-headline font-medium text-leaf tabular-nums">
                    {formatINR(p.price_per_q)}/q
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm text-on-surface-variant">
                    {p.recorded_date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </MobileShell>
  );
}
