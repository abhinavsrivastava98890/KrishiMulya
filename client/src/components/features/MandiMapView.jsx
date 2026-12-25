import L from 'leaflet';
import { useMemo } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { formatINR } from '../../utils/format';
import { Icon } from '../ui/Icon';

function createMandiIcon(m) {
  const bg = m.isBest ? '#003B1B' : '#FFFFFF';
  const color = m.isBest ? '#FFFFFF' : '#1B1C19';
  const accent = m.isBest ? '#AEF35E' : '#003B1B';
  const border = m.isBest ? '#AEF35E' : '#C0C9BE';

  return L.divIcon({
    className: 'km-marker-pin',
    html: `<div style="background:${bg};color:${color};border:2px solid ${border};border-radius:10px;padding:4px 8px;box-shadow:0 3px 10px rgba(0,0,0,0.18);white-space:nowrap;transform:translate(-50%,-100%);display:inline-flex;flex-direction:column;line-height:1.15;">
      ${m.isBest ? `<span style="font-size:9px;font-weight:700;color:#AEF35E;text-transform:uppercase;">Best Net</span>` : ''}
      <span style="font-size:11px;font-weight:700;">${m.name.replace(' Mandi', '')} · ${m.distanceKm}km</span>
      <span style="font-size:12px;font-weight:800;color:${accent};">${formatINR(m.displayPrice)}/q</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createOriginIcon() {
  return L.divIcon({
    className: 'km-marker-pin',
    html: `<div style="width:18px;height:18px;border-radius:999px;background:#3F6A00;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(174,243,94,0.45);transform:translate(-50%,-50%);"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function MandiMapView({ mandis, origin, cropSlug, quantityQ }) {
  const center = useMemo(() => {
    if (origin?.lat && origin?.lng) return [origin.lat, origin.lng];
    if (mandis.length > 0) return [mandis[0].lat, mandis[0].lng];
    return [26.4499, 80.3319];
  }, [origin, mandis]);

  const originIcon = useMemo(() => createOriginIcon(), []);

  return (
    <div className="rounded-lg border border-outline-variant overflow-hidden bg-surface-container-lowest shadow-sm">
      <div className="h-[380px] w-full relative">
        <MapContainer center={center} zoom={8} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {origin?.lat && origin?.lng && (
            <Marker position={[origin.lat, origin.lng]} icon={originIcon}>
              <Popup>
                <div className="text-sm">
                  <p className="font-bold text-primary">Your Farm</p>
                  <p className="text-gray-600">{origin.label}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {mandis.map((m) => (
            <span key={m.mandiId}>
              {m.isBest && origin?.lat && origin?.lng && (
                <Polyline
                  positions={[
                    [origin.lat, origin.lng],
                    [m.lat, m.lng],
                  ]}
                  pathOptions={{ color: '#003B1B', weight: 3, dashArray: '6 6', opacity: 0.85 }}
                />
              )}
              <Marker position={[m.lat, m.lng]} icon={createMandiIcon(m)}>
                <Popup>
                  <div className="min-w-[160px] flex flex-col gap-1">
                    <p className="font-bold text-sm text-[#003B1B]">{m.name}</p>
                    <p className="text-xs text-gray-600">
                      {m.distanceKm} km · Trust {m.trustScore}/100
                    </p>
                    <p className="text-xs">
                      Rate: <b>{formatINR(m.displayPrice)}/q</b>
                    </p>
                    <p className="text-xs">
                      Net ({quantityQ}q): <b className="text-[#003B1B]">{formatINR(m.netEarnings)}</b>
                    </p>
                    <Link
                      to={`/farmer/calculator?crop=${cropSlug}&mandi=${m.slug}&qty=${quantityQ}`}
                      className="mt-1 inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#003B1B] text-white text-xs font-semibold no-underline"
                    >
                      Open Calculator →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            </span>
          ))}
        </MapContainer>
      </div>

      <div className="px-3 py-2.5 bg-surface-container-low border-t border-outline-variant/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon name="my_location" className="text-primary text-[18px] shrink-0" />
          <span className="font-label text-label-sm text-on-surface truncate">
            Your Farm: {origin?.label || 'Kanpur Dehat, UP'}
          </span>
        </div>
        <Link
          to={`/farmer/calculator?crop=${cropSlug}&qty=${quantityQ}`}
          className="font-label text-label-sm text-primary shrink-0 hover:underline"
        >
          Calculate →
        </Link>
      </div>
    </div>
  );
}
