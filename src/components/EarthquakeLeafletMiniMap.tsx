import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Earthquake, UserLocation } from '../types';
import { escapeHtml as esc } from '../utils/escapeHtml';
import { t, useLang } from '../i18n';
import { placeText } from '../utils/quakeText';
import { useTheme } from '../hooks/useTheme';

interface EarthquakeLeafletMiniMapProps {
  earthquake: Earthquake;
  userLocation: UserLocation;
  heightClassName?: string;
  /** Dark basemap for the dark home screen. */
  dark?: boolean;
  /** False while the position is only a placeholder, so no made-up marker or line is drawn. */
  showUser?: boolean;
}

export const EarthquakeLeafletMiniMap: React.FC<EarthquakeLeafletMiniMapProps> = ({
  earthquake,
  userLocation,
  heightClassName = 'h-52 w-full',
  dark: darkRequested = false,
  showUser = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<{ layer: L.TileLayer; dark: boolean } | null>(null);
  const [lang] = useLang();
  const [theme] = useTheme();
  // The dark basemap only suits the dark theme; the light theme gets plain OpenStreetMap.
  const dark = darkRequested && theme === 'dark';

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        scrollWheelZoom: false,
      });

      mapRef.current = map;
    }

    const map = mapRef.current;

    // CARTO basemaps now ask for an API key, so: Esri dark grey for the dark theme, OpenStreetMap elsewhere.
    if (tileRef.current?.dark !== dark) {
      tileRef.current?.layer.remove();
      const layer = L.tileLayer(
        dark
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        { maxZoom: dark ? 16 : 18 }
      ).addTo(map);
      tileRef.current = { layer, dark };
    }

    // Remove existing layers (except tileLayer)
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline || layer instanceof L.Circle) {
        map.removeLayer(layer);
      }
    });

    // 1. Epicenter Marker
    const epicenterIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `
        <div class="relative flex flex-col items-center">
          <div class="absolute -inset-3 bg-red-600/30 rounded-full animate-ping"></div>
          <div class="w-8 h-8 rounded-full bg-red-600 border-2 border-white shadow-lg flex items-center justify-center text-white font-black text-[10px]">
            M${esc(earthquake.magnitudo)}
          </div>
          <div class="mt-0.5 px-1.5 py-0.2 rounded bg-slate-900 text-white text-[9px] font-bold shadow whitespace-nowrap">
            Epicenter
          </div>
        </div>
      `,
      iconSize: [80, 48],
      iconAnchor: [40, 20],
    });

    const epicenterMarker = L.marker([earthquake.lat, earthquake.lng], { icon: epicenterIcon }).addTo(map);
    epicenterMarker.bindPopup(`
      <div class="p-2 text-xs">
        <div class="font-extrabold text-red-600">${esc(t('Gempa M {mag}', { mag: earthquake.magnitudo }))}</div>
        <div class="font-semibold text-slate-800">${esc(placeText(earthquake.lokasi))}</div>
        <div class="text-slate-500 text-[10px] mt-0.5">${esc(t('Kedalaman:'))} ${esc(earthquake.kedalaman)}</div>
      </div>
    `);

    // Impact Circle
    L.circle([earthquake.lat, earthquake.lng], {
      radius: 45000,
      color: '#dc2626',
      fillColor: '#dc2626',
      fillOpacity: 0.12,
      weight: 1.5,
    }).addTo(map);

    if (showUser) {
    // 2. User Location Marker
    const userIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `
        <div class="relative flex flex-col items-center">
          <div class="w-6 h-6 rounded-full bg-blue-600 border-2 border-white shadow flex items-center justify-center text-white text-[9px] font-bold">
            ${esc(t('Anda'))}
          </div>
        </div>
      `,
      iconSize: [40, 30],
      iconAnchor: [20, 15],
    });

    L.marker([userLocation.lat, userLocation.lng], { icon: userIcon }).addTo(map);

    // 3. Distance line
    const line = L.polyline(
      [
        [earthquake.lat, earthquake.lng],
        [userLocation.lat, userLocation.lng],
      ],
      {
        color: '#dc2626',
        weight: 2,
        dashArray: '4, 4',
        opacity: 0.7,
      }
    ).addTo(map);

    line.bindTooltip(
      `<div class="text-[10px] font-bold text-slate-800">${esc(t('Jarak:'))} ${esc(earthquake.jarak)}</div>`,
      { permanent: false, sticky: true }
    );

    // Fit bounds
    const bounds = L.latLngBounds([
      [earthquake.lat, earthquake.lng],
      [userLocation.lat, userLocation.lng],
    ]);
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 });
    } else {
      map.setView([earthquake.lat, earthquake.lng], 7);
    }

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [earthquake, userLocation, showUser, lang, dark]);

  return (
    <div className={`relative isolate ${heightClassName} rounded-2xl overflow-hidden border ${dark ? 'border-line bg-ink' : 'border-slate-200 bg-slate-100 shadow-xs'}`}>
      <div ref={containerRef} className="w-full h-full" />
      <div className={`absolute bottom-2 left-2 z-[400] px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 ${dark ? 'bg-ink/90 border-line text-fg-2' : 'bg-white/90 border-slate-200 text-slate-700'}`}>
        <span className="w-2 h-2 rounded-full bg-red-600"></span>
        <span>{dark ? t('Esri, HERE, Garmin, OpenStreetMap contributors') : t('© OpenStreetMap contributors')}</span>
      </div>
    </div>
  );
};
