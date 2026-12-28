import { useState } from 'react';
import { Icon } from '../ui/Icon';

const LOT_PRESETS = [10, 20, 50, 100];

export function ArbitrageFilters({
  values,
  onChange,
  onReset,
  commodities = [],
  outlierCount = 0,
  t,
}) {
  const [showAssumptions, setShowAssumptions] = useState(false);

  const update = (key, value) => onChange({ ...values, [key]: value });

  return (
    <section className="dashboard-card p-4 sm:p-5">
      {/* Row 1: Quantity slider + Crop + Search */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="arb-qty" className="text-[12px] font-medium text-on-surface-variant">
              {t.lotSize}
            </label>
            <div className="flex items-center gap-1">
              {LOT_PRESETS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => update('qty', q)}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] tabular-nums transition ${
                    Number(values.qty) === q
                      ? 'bg-primary text-white font-medium'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high hover:text-primary'
                  }`}
                >
                  {q}q
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="arb-qty"
              type="range"
              min={5}
              max={200}
              step={5}
              value={values.qty}
              onChange={(e) => update('qty', Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-container-high accent-[#183928]"
            />
            <span className="min-w-[54px] rounded-xl border border-primary/10 bg-surface-container-low px-2.5 py-1 text-center font-mono text-[13px] font-medium tabular-nums text-primary">
              {values.qty}q
            </span>
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="arb-crop" className="block text-[12px] font-medium text-on-surface-variant">
            {t.colCrop.split('/')[0].trim()}
          </label>
          <select
            id="arb-crop"
            value={values.commodity}
            onChange={(e) => update('commodity', e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-outline-variant bg-white px-3 py-2 text-[13px] text-primary focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
          >
            <option value="">{t.allCrops}</option>
            {commodities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label htmlFor="arb-search" className="block text-[12px] font-medium text-on-surface-variant">
            {t.searchPlaceholder.replace('…', '')}
          </label>
          <div className="relative mt-1.5">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
            />
            <input
              id="arb-search"
              type="text"
              value={values.search}
              onChange={(e) => update('search', e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-outline-variant bg-white py-2 pl-9 pr-3 text-[13px] text-primary placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            />
          </div>
        </div>
      </div>

      {/* Row 2: Sort pills + toggles + expandable cost drawer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-primary/[0.06] pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11.5px] text-on-surface-variant">{t.sortBy}:</span>
          {[
            { id: 'net', label: t.sortNet },
            { id: 'roi', label: t.sortRoi },
            { id: 'spread', label: t.sortSpread },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => update('sortBy', opt.id)}
              className={`rounded-full px-3 py-1 text-[12px] transition ${
                values.sortBy === opt.id
                  ? 'bg-sprout font-medium text-primary border border-secondary/30'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-primary border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => update('onlyProfitable', !values.onlyProfitable)}
            aria-pressed={values.onlyProfitable}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] transition ${
              values.onlyProfitable
                ? 'border-secondary/40 bg-secondary-container font-medium text-on-secondary-container'
                : 'border-outline-variant bg-white text-on-surface-variant hover:text-primary'
            }`}
          >
            <Icon name={values.onlyProfitable ? 'check_circle' : 'radio_button_unchecked'} className="text-[15px]" />
            <span>{t.profitableOnly}</span>
          </button>

          {outlierCount > 0 && (
            <button
              type="button"
              onClick={() => update('includeOutliers', !values.includeOutliers)}
              aria-pressed={values.includeOutliers}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] transition ${
                values.includeOutliers
                  ? 'border-warning/40 bg-warning-container font-medium text-on-warning-container'
                  : 'border-outline-variant bg-white text-on-surface-variant hover:text-primary'
              }`}
            >
              <span>{t.showOutliers}</span>
              <span className="font-mono text-[10.5px] opacity-80">({outlierCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAssumptions((s) => !s)}
            aria-expanded={showAssumptions}
            className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-white px-3 py-1 text-[12px] font-medium text-primary transition hover:bg-surface-container-low"
          >
            <Icon name="tune" className="text-[15px]" />
            <span>{t.costAssumptions}</span>
            <Icon name={showAssumptions ? 'expand_less' : 'expand_more'} className="text-[16px]" />
          </button>
        </div>
      </div>

      {/* Collapsible Cost Assumptions */}
      {showAssumptions && (
        <div className="mt-3.5 rounded-2xl border border-primary/[0.08] bg-surface-container-low/80 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="text-[11.5px] text-on-surface-variant">
              {t.ratePerKm}
              <input
                type="number"
                min={0}
                max={300}
                step={5}
                value={values.transportRatePerKm}
                onChange={(e) => update('transportRatePerKm', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
            <label className="text-[11.5px] text-on-surface-variant">
              {t.minTruckFee}
              <input
                type="number"
                min={0}
                max={50000}
                step={100}
                value={values.minTruckFee}
                onChange={(e) => update('minTruckFee', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
            <label className="text-[11.5px] text-on-surface-variant">
              {t.sellFeePct}
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={values.mandiFeePct}
                onChange={(e) => update('mandiFeePct', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
            <label className="text-[11.5px] text-on-surface-variant">
              {t.buyFeePct}
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={values.buyFeePct}
                onChange={(e) => update('buyFeePct', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
            <label className="text-[11.5px] text-on-surface-variant">
              {t.handlingPerQ}
              <input
                type="number"
                min={0}
                max={500}
                step={5}
                value={values.handlingPerQ}
                onChange={(e) => update('handlingPerQ', Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
            <label className="text-[11.5px] text-on-surface-variant">
              {t.maxKm}
              <input
                type="number"
                min={20}
                max={2500}
                step={25}
                value={values.maxKm}
                placeholder="Any"
                onChange={(e) => update('maxKm', e.target.value)}
                className="mt-1 w-full rounded-xl border border-outline-variant bg-white px-2.5 py-1.5 font-mono text-[13px] tabular-nums text-primary"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-primary">
              <input
                type="checkbox"
                checked={values.includeSpoilage}
                onChange={(e) => update('includeSpoilage', e.target.checked)}
                className="h-4 w-4 rounded border-outline-variant text-secondary focus:ring-secondary/30"
              />
              <span>{t.spoilageToggle}</span>
            </label>
            <button
              type="button"
              onClick={onReset}
              className="text-[12px] font-medium text-secondary hover:text-primary transition"
            >
              {t.resetDefaults}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
