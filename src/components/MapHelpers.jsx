import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

export function MapViewportController({ center, zoom }) {
  const map = useMap();

  useEffect(() => {
    if (center && Array.isArray(center) && center.length === 2) {
      map.flyTo(center, zoom || 12, { duration: 0.75 });
    }
  }, [center, zoom, map]);

  return null;
}

export function RouteBoundsController({ path }) {
  const map = useMap();

  useEffect(() => {
    if (Array.isArray(path) && path.length >= 2) {
      try {
        const bounds = L.latLngBounds(path);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
        }
      } catch {
        // ignore invalid bounds
      }
    }
  }, [path, map]);

  return null;
}

const SEVERITY_COLORS = {
  critical: { fill: '#ef4444', ring: '#fecaca', label: 'CRITICAL' },
  high: { fill: '#f59e0b', ring: '#fde68a', label: 'HIGH' },
  normal: { fill: '#10b981', ring: '#a7f3d0', label: 'NORMAL' },
  resolved: { fill: '#64748b', ring: '#cbd5e1', label: 'RESOLVED' },
};

export function createIssueMarkerIcon(severity, status, isSelected = false) {
  const key = status === 'resolved' ? 'resolved' : severity || 'normal';
  const palette = SEVERITY_COLORS[key] || SEVERITY_COLORS.normal;
  const size = isSelected ? 34 : 26;
  const pulseHtml =
    key === 'critical' && status !== 'resolved'
      ? `<span class="marker-pulse-ring" style="position:absolute;inset:-6px;border-radius:9999px;background:${palette.fill};opacity:0.35;"></span>`
      : '';

  return L.divIcon({
    className: 'custom-civic-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${pulseHtml}
        <div style="
          position:relative;
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${palette.fill};
          border:3px solid #ffffff;
          box-shadow:0 4px 12px rgba(15,23,42,0.35);
          display:flex;
          align-items:center;
          justify-content:center;
          color:#fff;
          font-weight:800;
          font-size:${isSelected ? 12 : 10}px;
        ">${status === 'resolved' ? '✓' : '!'}</div>
      </div>
    `,
  });
}

export function createAmenityMarkerIcon(type, source = 'municipal') {
  const isParking = type === 'parking';
  const isGoogle = source === 'google_places';
  const bg = isGoogle
    ? isParking
      ? '#1e40af'
      : '#0d9488'
    : isParking
    ? '#0f172a'
    : '#059669';
  const symbol = isParking ? 'P' : 'WC';

  return L.divIcon({
    className: 'custom-civic-marker',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
    html: `
      <div style="
        width:30px;
        height:30px;
        border-radius:10px;
        background:${bg};
        border:2.5px solid #ffffff;
        box-shadow:0 4px 12px rgba(15,23,42,0.3);
        display:flex;
        align-items:center;
        justify-content:center;
        color:#ffffff;
        font-weight:800;
        font-size:11px;
        letter-spacing:-0.02em;
      ">${symbol}</div>
    `,
  });
}

export function createUserLocationMarkerIcon() {
  return L.divIcon({
    className: 'custom-civic-marker',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
    html: `
      <div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
        <span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;background:#3b82f6;opacity:0.35;"></span>
        <div style="
          position:relative;
          width:18px;
          height:18px;
          border-radius:9999px;
          background:#2563eb;
          border:3px solid #ffffff;
          box-shadow:0 4px 12px rgba(37,99,235,0.45);
        "></div>
      </div>
    `,
  });
}
