import { formatInr } from './arbitrageCopy';

function cellTone(deltaPct) {
  if (deltaPct <= -12) return 'bg-[#FEE8E6] text-[#841C13] border-[#F5C5C0]';
  if (deltaPct <= -4) return 'bg-[#FFF1E1] text-[#6F3B00] border-[#F2D5B3]';
  if (deltaPct >= 15) return 'bg-[#183928] text-white border-[#183928]';
  if (deltaPct >= 5) return 'bg-[#D8EBD0] text-[#1A3B1E] border-[#B6D7A8]';
  return 'bg-[#F1F4EA] text-[#183928] border-[#E1E7DA]';
}

function shortMarket(name) {
  return String(name || '')
    .replace(/\s*APMC\s*/gi, '')
    .replace(/\s*Mandi\s*/gi, '')
    .replace(/\(.*?\)/g, '')
    .trim()
    .slice(0, 10);
}

export function PriceSpreadHeatmap({ heatmap, selectedCommodity, onSelectCommodity, t }) {
  const markets = heatmap?.markets || [];
  const rows = heatmap?.rows || [];

  if (!rows.length || !markets.length) return null;

  return (
    <div className="dashboard-card flex h-full flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-headline text-[16px] font-semibold text-primary">{t.heatmapTitle}</h3>
          <p className="mt-0.5 text-[12px] text-on-surface-variant">{t.heatmapSubtitle}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[10.5px] text-on-surface-variant">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-[#F5C5C0] bg-[#FEE8E6]" />
          {t.cheapZone}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-[#E1E7DA] bg-[#F1F4EA]" />
          {t.medianZone}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#183928]" />
          {t.highZone}
        </span>
      </div>

      <div className="mt-3 overflow-x-auto pb-1">
        <table className="w-full border-separate border-spacing-1 text-[11px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-white pr-2 text-left font-medium text-on-surface-variant">
                Crop
              </th>
              {markets.map((m) => (
                <th
                  key={m}
                  title={m}
                  className="min-w-[58px] px-1 py-1 text-center font-medium text-on-surface-variant"
                >
                  {shortMarket(m)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isSelected =
                selectedCommodity && selectedCommodity.toLowerCase() === row.commodity.toLowerCase();
              return (
                <tr key={row.commodity}>
                  <td className="sticky left-0 z-10 bg-white pr-2">
                    <button
                      type="button"
                      onClick={() => onSelectCommodity(isSelected ? '' : row.commodity)}
                      className={`group flex flex-col items-start rounded-lg px-1.5 py-1 text-left transition ${
                        isSelected ? 'bg-sprout ring-1 ring-secondary/40' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="max-w-[92px] truncate text-[11.5px] font-medium text-primary">
                        {row.commodity.split('(')[0]}
                      </span>
                      <span className="font-mono text-[9.5px] text-secondary tabular-nums">
                        ±{row.spreadPct}%
                      </span>
                    </button>
                  </td>
                  {markets.map((m) => {
                    const cell = row.cells?.[m];
                    if (!cell) {
                      return (
                        <td
                          key={m}
                          className="rounded-lg bg-surface-container-low/50 text-center font-mono text-[10px] text-outline/60"
                        >
                          —
                        </td>
                      );
                    }
                    const sign = cell.deltaVsMedianPct > 0 ? '+' : '';
                    return (
                      <td key={m}>
                        <div
                          title={`${row.commodity} @ ${cell.market} (${cell.district})\nModal: ${formatInr(cell.modalPrice)}/q (${sign}${cell.deltaVsMedianPct}% vs median)${cell.arrivalDate ? `\nDate: ${cell.arrivalDate}` : ''}`}
                          className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 font-mono tabular-nums transition hover:scale-[1.03] ${cellTone(
                            cell.deltaVsMedianPct
                          )}`}
                        >
                          <span className="text-[10.5px] font-medium leading-none">
                            {cell.modalPrice.toLocaleString('en-IN')}
                          </span>
                          <span className="mt-0.5 text-[9px] leading-none opacity-80">
                            {sign}
                            {Math.round(cell.deltaVsMedianPct)}%
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
