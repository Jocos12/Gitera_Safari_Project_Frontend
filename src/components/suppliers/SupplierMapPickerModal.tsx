import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useI18n } from '@/i18n/I18nContext';

/** Kigali — sensible default for Rwanda-focused app */
const DEFAULT_CENTER: L.LatLngTuple = [-1.9536, 30.0606];

function fixLeafletDefaultIcons() {
  delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl:
      'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called with numeric lat/lng (WGS84). */
  onConfirm: (lat: number, lng: number) => void;
  initialLat?: number;
  initialLng?: number;
};

export function SupplierMapPickerModal({ open, onClose, onConfirm, initialLat, initialLng }: Props) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!open) {
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      setPicked(null);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const lat0 =
      initialLat != null && Number.isFinite(initialLat) ? initialLat : DEFAULT_CENTER[0];
    const lng0 =
      initialLng != null && Number.isFinite(initialLng) ? initialLng : DEFAULT_CENTER[1];

    fixLeafletDefaultIcons();

    const zoom = initialLat != null && initialLng != null ? 14 : 12;
    const map = L.map(el).setView([lat0, lng0], zoom);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    const marker = L.marker([lat0, lng0], { draggable: true }).addTo(map);
    markerRef.current = marker;

    const sync = (ll: L.LatLng) =>
      setPicked({ lat: Math.round(ll.lat * 1e6) / 1e6, lng: Math.round(ll.lng * 1e6) / 1e6 });

    sync(marker.getLatLng());
    marker.on('dragend', () => sync(marker.getLatLng()));
    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      sync(e.latlng);
    });

    const tmr = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(tmr);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open, initialLat, initialLng]);

  if (!open) return null;

  return (
    <div className="modal-overlay open supplier-map-picker-overlay" style={{ zIndex: 450 }} onClick={onClose}>
      <div className="supplier-map-picker" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="supplier-map-picker__head">
          <h2 id="supplier-map-picker-title">{t('suppliers.mapPickerTitle')}</h2>
          <p className="muted">{t('suppliers.mapPickerHint')}</p>
          <button type="button" className="supplier-map-picker__close" onClick={onClose} aria-label={t('suppliers.mapPickerClose')}>
            ✕
          </button>
        </div>
        <div ref={containerRef} className="supplier-map-picker__map" />
        {picked && (
          <p className="supplier-map-picker__coords muted">
            {t('suppliers.lat')}: <strong>{picked.lat}</strong> · {t('suppliers.lng')}: <strong>{picked.lng}</strong>
          </p>
        )}
        <div className="supplier-map-picker__actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {t('suppliers.mapPickerCancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!picked}
            onClick={() => {
              if (picked) onConfirm(picked.lat, picked.lng);
            }}
          >
            {t('suppliers.mapPickerApply')}
          </button>
        </div>
      </div>
    </div>
  );
}
