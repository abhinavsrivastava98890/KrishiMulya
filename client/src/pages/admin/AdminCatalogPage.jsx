import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';

export function AdminCatalogPage() {
  const [mandis, setMandis] = useState([]);
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [mandiForm, setMandiForm] = useState({
    name: '',
    district: '',
    state: 'Uttar Pradesh',
    lat: '',
    lng: '',
    defaultDistanceKm: '',
    transportRatePerKm: '50',
    mandiFeePct: '0.02',
    handlingFeeFlat: '300',
  });
  const [showFees, setShowFees] = useState(false);
  const [cropForm, setCropForm] = useState({
    nameEn: '',
    nameHi: '',
    defaultVariety: 'Grade A',
    iconFile: null,
  });

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/admin/catalog');
      setMandis(data.mandis || []);
      setCrops(data.crops || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const handleAddMandi = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await apiRequest('/api/admin/mandis', {
        method: 'POST',
        body: {
          ...mandiForm,
          lat: Number(mandiForm.lat),
          lng: Number(mandiForm.lng),
          defaultDistanceKm: Number(mandiForm.defaultDistanceKm),
          transportRatePerKm: Number(mandiForm.transportRatePerKm),
          mandiFeePct: Number(mandiForm.mandiFeePct),
          handlingFeeFlat: Number(mandiForm.handlingFeeFlat),
        },
      });
      setMandiForm({
        name: '',
        district: '',
        state: 'Uttar Pradesh',
        lat: '',
        lng: '',
        defaultDistanceKm: '',
        transportRatePerKm: '50',
        mandiFeePct: '0.02',
        handlingFeeFlat: '300',
      });
      setMsg('New mandi added to catalog.');
      await loadCatalog();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleMandi = async (mandi) => {
    try {
      await apiRequest(`/api/admin/mandis/${mandi.id}`, {
        method: 'PATCH',
        body: { isActive: !mandi.is_active },
      });
      await loadCatalog();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddCrop = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const fd = new FormData();
      fd.append('nameEn', cropForm.nameEn);
      fd.append('nameHi', cropForm.nameHi || cropForm.nameEn);
      fd.append('defaultVariety', cropForm.defaultVariety);
      if (cropForm.iconFile) fd.append('icon', cropForm.iconFile);
      await apiRequest('/api/admin/crops', { method: 'POST', body: fd, isFormData: true });
      setCropForm({ nameEn: '', nameHi: '', defaultVariety: 'Grade A', iconFile: null });
      setMsg('New crop added to catalog.');
      await loadCatalog();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleCrop = async (crop) => {
    try {
      await apiRequest(`/api/admin/crops/${crop.id}`, {
        method: 'PATCH',
        body: { isActive: !crop.is_active },
      });
      await loadCatalog();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <MobileShell wide subtitle="Catalog Governance (Mandis & Crops)">
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-headline-md text-primary">Mandis &amp; Crops</h1>
          <p className="font-body text-[13px] text-on-surface-variant">
            Add new mandis or crops and toggle visibility across the network (inactive items remain visible here)
          </p>
        </div>

        {msg && <div className="p-3 rounded-[14px] bg-sprout text-on-secondary-container font-label text-label-sm">{msg}</div>}
        {error && <div className="p-3 rounded-[14px] bg-error-container text-on-error-container font-body text-body-md">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Add Mandi + List */}
          <section className="flex flex-col gap-4">
            <form onSubmit={handleAddMandi} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2.5">
              <h2 className="font-headline text-title-md text-primary">Add New Mandi</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  required
                  placeholder="Mandi name (e.g. Lucknow Mandi)"
                  value={mandiForm.name}
                  onChange={(e) => setMandiForm((p) => ({ ...p, name: e.target.value }))}
                  className="sm:col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  required
                  placeholder="District"
                  value={mandiForm.district}
                  onChange={(e) => setMandiForm((p) => ({ ...p, district: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  required
                  type="number"
                  placeholder="Distance (km)"
                  value={mandiForm.defaultDistanceKm}
                  onChange={(e) => setMandiForm((p) => ({ ...p, defaultDistanceKm: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={mandiForm.lat}
                  onChange={(e) => setMandiForm((p) => ({ ...p, lat: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={mandiForm.lng}
                  onChange={(e) => setMandiForm((p) => ({ ...p, lng: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => setShowFees((v) => !v)}
                  className="col-span-2 text-left font-label text-[12px] text-leaf hover:underline"
                >
                  {showFees ? '▾ Hide fee configuration' : '▸ Advanced fee configuration (optional)'}
                </button>
                {showFees && (
                  <>
                    <input
                      type="number"
                      step="any"
                      placeholder="Transport ₹/km (default 50)"
                      value={mandiForm.transportRatePerKm}
                      onChange={(e) => setMandiForm((p) => ({ ...p, transportRatePerKm: e.target.value }))}
                      className="min-h-[40px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[12.5px]"
                    />
                    <input
                      type="number"
                      step="0.005"
                      placeholder="Mandi fee pct (e.g. 0.02)"
                      value={mandiForm.mandiFeePct}
                      onChange={(e) => setMandiForm((p) => ({ ...p, mandiFeePct: e.target.value }))}
                      className="min-h-[40px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[12.5px]"
                    />
                    <input
                      type="number"
                      placeholder="Handling flat ₹ (default 300)"
                      value={mandiForm.handlingFeeFlat}
                      onChange={(e) => setMandiForm((p) => ({ ...p, handlingFeeFlat: e.target.value }))}
                      className="col-span-2 min-h-[40px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[12.5px]"
                    />
                  </>
                )}
              </div>
              <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary font-label text-label-sm shadow-pill mt-1">
                Add Mandi
              </button>
            </form>

            <div className="soft-surface-card rounded-[20px] divide-y divide-outline-variant/60 overflow-hidden">
              {loading ? (
                <div className="p-4 text-[13px] text-on-surface-variant">Loading mandis…</div>
              ) : (
                mandis.map((m) => (
                  <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-headline text-[14px] font-medium text-primary truncate">
                        {m.name} {!m.is_active && <span className="text-[11px] text-error">(Disabled)</span>}
                      </p>
                      <p className="font-body text-[12px] text-on-surface-variant truncate">
                        {m.district}, {m.state} · {m.default_distance_km} km
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleMandi(m)}
                      className={`min-h-[34px] px-3 rounded-full font-label text-[11.5px] shrink-0 ${
                        m.is_active ? 'bg-surface-container-low text-primary border border-primary/10' : 'bg-sprout text-leaf'
                      }`}
                    >
                      {m.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Add Crop + List */}
          <section className="flex flex-col gap-4">
            <form onSubmit={handleAddCrop} className="soft-surface-card rounded-[20px] p-4 flex flex-col gap-2.5">
              <h2 className="font-headline text-title-md text-primary">Add New Crop</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  required
                  placeholder="English name (e.g. Mustard)"
                  value={cropForm.nameEn}
                  onChange={(e) => setCropForm((p) => ({ ...p, nameEn: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  placeholder="Hindi name (e.g. सरसों)"
                  value={cropForm.nameHi}
                  onChange={(e) => setCropForm((p) => ({ ...p, nameHi: e.target.value }))}
                  className="min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <input
                  placeholder="Default variety"
                  value={cropForm.defaultVariety}
                  onChange={(e) => setCropForm((p) => ({ ...p, defaultVariety: e.target.value }))}
                  className="col-span-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-outline-variant text-[13px]"
                />
                <label className="col-span-2 flex items-center gap-2 min-h-[42px] px-3 rounded-[12px] bg-surface-container-low border border-dashed border-outline-variant text-[12.5px] cursor-pointer">
                  <Icon name="image" className="text-[18px] text-leaf" />
                  <span className="truncate text-on-surface-variant">
                    {cropForm.iconFile ? cropForm.iconFile.name : 'Upload crop icon (JPG/PNG/WebP — saved to krishimulya/crops)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setCropForm((p) => ({ ...p, iconFile: e.target.files?.[0] || null }))}
                  />
                </label>
              </div>
              <button type="submit" className="min-h-[42px] rounded-full bg-primary text-on-primary font-label text-label-sm shadow-pill mt-1">
                Add Crop
              </button>
            </form>

            <div className="soft-surface-card rounded-[20px] divide-y divide-outline-variant/60 overflow-hidden">
              {loading ? (
                <div className="p-4 text-[13px] text-on-surface-variant">Loading crops…</div>
              ) : (
                crops.map((c) => (
                  <div key={c.id} className="p-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={c.icon_url} alt="" className="w-9 h-9 rounded-full object-cover bg-sprout shrink-0" />
                      <div className="min-w-0">
                        <p className="font-headline text-[14px] font-medium text-primary truncate">
                          {c.name_en} ({c.name_hi}){' '}
                          {!c.is_active && <span className="text-[11px] text-error">(Disabled)</span>}
                        </p>
                        <p className="font-body text-[12px] text-on-surface-variant truncate">
                          {c.default_variety}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCrop(c)}
                      className={`min-h-[34px] px-3 rounded-full font-label text-[11.5px] shrink-0 ${
                        c.is_active ? 'bg-surface-container-low text-primary border border-primary/10' : 'bg-sprout text-leaf'
                      }`}
                    >
                      {c.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </MobileShell>
  );
}
