import L from 'leaflet';
import { Fragment, useMemo } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';
import { Icon } from '../ui/Icon';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createMandiIcon(m, bestNetLabel, lang) {
  const bg = m.isBest ? '#183928' : '#FFFFFF';
  const color = m.isBest ? '#FFFFFF' : '#183928';
  const accent = m.isBest ? '#D7EED2' : '#4A8C3C';
  const border = m.isBest ? '#6DA345' : '#D9E1D4';
  const safeName = escapeHtml(localizeMandiName(m, lang).replace(/(?: Mandi| मंडी)$/i, ''));
  const safeDist = escapeHtml(m.distanceKm);
  const safePrice = escapeHtml(formatINR(m.displayPrice));

  return L.divIcon({
    className: 'km-marker-pin',
    html: `<div style="background:${bg};color:${color};border:2px solid ${border};border-radius:14px;padding:4px 9px;box-shadow:0 4px 12px rgba(24,57,40,0.18);white-space:nowrap;transform:translate(-50%,-100%);display:inline-flex;flex-direction:column;line-height:1.18;">
      ${m.isBest ? `<span style="font-size:9px;font-weight:700;color:#B8E0A0;text-transform:uppercase;">${escapeHtml(bestNetLabel)}</span>` : ''}
      <span style="font-size:11px;font-weight:700;">${safeName} · ${safeDist}km</span>
      <span style="font-size:12px;font-weight:800;color:${accent};">${safePrice}/q</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createOriginIcon() {
  return L.divIcon({
    className: 'km-marker-pin',
    html: `<div style="width:18px;height:18px;border-radius:999px;background:#4A8C3C;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(109,163,69,0.35);transform:translate(-50%,-50%);"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function MandiMapView({ mandis, origin, cropSlug, quantityQ, className = '' }) {
  const { lang, t } = useLanguage();
  const tx = t.pricesPage;
  const center = useMemo(() => {
    if (origin?.lat && origin?.lng) return [origin.lat, origin.lng];
    if (mandis.length > 0) return [mandis[0].lat, mandis[0].lng];
    return [26.4499, 80.3319];
  }, [origin, mandis]);

  const originIcon = useMemo(() => createOriginIcon(), []);

  return (
    <div className={`soft-surface-card overflow-hidden rounded-[22px] ${className}`}>
      <div className="relative h-[min(65vh,560px)] min-h-[320px] w-full">
        <MapContainer center={center} zoom={8} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {origin?.lat && origin?.lng && (
            <Marker position={[origin.lat, origin.lng]} icon={originIcon}>
              <Popup>
                <div className="text-sm">
                  <p className="font-medium text-primary">{tx.yourFarm}</p>
                  <p className="text-gray-600">{origin.label}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {mandis.map((m) => (
            <Fragment key={m.mandiId}>
              {m.isBest && origin?.lat && origin?.lng && (
                <Polyline
                  positions={[
                    [origin.lat, origin.lng],
                    [m.lat, m.lng],
                  ]}
                  pathOptions={{ color: '#183928', weight: 3, dashArray: '6 6', opacity: 0.85 }}
                />
              )}
              <Marker position={[m.lat, m.lng]} icon={createMandiIcon(m, tx.bestNet, lang)}>
                <Popup>
                  <div className="min-w-[160px] flex flex-col gap-1">
                    <p className="font-medium text-sm text-[#183928]">
                      {localizeMandiName(m, lang)}
                    </p>
                    <p className="text-xs text-gray-600">
                      {m.distanceKm} km · {t.profitPage.trust} {m.trustScore}/100
                    </p>
                    <p className="text-xs">
                      {tx.rate}: <b>{formatINR(m.displayPrice)}/q</b>
                    </p>
                    <p className="text-xs">
                      {tx.net} ({quantityQ}q): <b className="text-[#183928]">{formatINR(m.netEarnings)}</b>
                    </p>
                    <Link
                      to={`/farmer/calculator?crop=${cropSlug}&mandi=${m.slug}&qty=${quantityQ}`}
                      className="mt-1 inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#183928] text-white text-xs font-semibold no-underline"
                    >
                      {tx.openCalculator} →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            </Fragment>
          ))}
        </MapContainer>
      </div>

      <div className="px-4 py-2.5 bg-surface-container-low border-t border-outline-variant/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon name="my_location" className="text-leaf text-[18px] shrink-0" />
          <span className="font-label text-[12px] text-primary truncate">
            {tx.yourFarm}: {origin?.label || 'Kanpur Dehat, UP'}
          </span>
        </div>
        <Link
          to={`/farmer/calculator?crop=${cropSlug}&qty=${quantityQ}`}
          className="font-label text-[12px] text-leaf font-semibold shrink-0 hover:underline"
        >
          {tx.calculate} →
        </Link>
      </div>
    </div>
  );
}
