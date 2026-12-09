import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Earthquake, UserLocation } from '../types';
import { escapeHtml as esc } from '../utils/escapeHtml';

interface EarthquakeLeafletMiniMapProps {
  earthquake: Earthquake;
  userLocation: UserLocation;
  heightClassName?: string;
}

export const EarthquakeLeafletMiniMap: React.FC<EarthquakeLeafletMiniMapProps> = ({
  earthquake,
  userLocation,
  heightClassName = 'h-52 w-full',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        scrollWheelZoom: false,
      });

      // CartoDB Positron / Clean Light tiles for high legibility
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 18,
        subdomains: 'abcd',
      }).addTo(map);

      mapRef.current = map;
    }

    const map = mapRef.current;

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
        <div class="font-extrabold text-red-600">Gempa M ${esc(earthquake.magnitudo)}</div>
        <div class="font-semibold text-slate-800">${esc(earthquake.lokasi)}</div>
        <div class="text-slate-500 text-[10px] mt-0.5">Kedalaman: ${esc(earthquake.kedalaman)}</div>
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

    // 2. User Location Marker
    const userIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `
        <div class="relative flex flex-col items-center">
          <div class="w-6 h-6 rounded-full bg-blue-600 border-2 border-white shadow flex items-center justify-center text-white text-[9px] font-bold">
            Anda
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
      `<div class="text-[10px] font-bold text-slate-800">Jarak: ${esc(earthquake.jarak)}</div>`,
      { permanent: false, sticky: true }
    );

    // Fit bounds
    const bounds = L.latLngBounds([
      [earthquake.lat, earthquake.lng],
      [userLocation.lat, userLocation.lng],
    ]);
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [earthquake, userLocation]);

  return (
    <div className={`relative ${heightClassName} rounded-2xl overflow-hidden border border-slate-200 shadow-xs bg-slate-100`}>
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-2 left-2 z-[400] bg-white/90 backdrop-blur-xs px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-700 shadow-xs flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-red-600"></span>
        <span>Peta Seismik Riil OpenStreetMap</span>
      </div>
    </div>
  );
};
