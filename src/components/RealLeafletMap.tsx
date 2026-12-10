import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  ZoomIn, 
  ZoomOut, 
  Compass, 
  Layers, 
  Maximize2, 
  ShieldCheck, 
  AlertTriangle,
  LocateFixed,
  Map as MapIcon,
  Mountain
} from 'lucide-react';
import { Earthquake, SafePoint, UserLocation } from '../types';
import { elevationZone, knownElevation, pointElevation, pointElevationShort } from '../utils/elevation';
import { escapeHtml as esc } from '../utils/escapeHtml';
import { lookupCoordinates } from '../utils/geolocation';
import { t, useLang } from '../i18n';
import { placeText } from '../utils/quakeText';

export type MapTileLayer = 'osm' | 'topo' | 'satellite';

interface RealLeafletMapProps {
  userLocation: UserLocation;
  selectedSafePoint?: SafePoint;
  safePoints?: SafePoint[];
  onSelectSafePoint?: (point: SafePoint) => void;
  onUpdateUserLocation?: (newLoc: UserLocation) => void;
  onMapClickLocation?: (lat: number, lng: number) => void;
  routeCoordinates?: [number, number][];
  /** False unless routeCoordinates came from a router; the line is then labelled as not a road. */
  isStreetRoute?: boolean;
  earthquake?: Earthquake;
  showEpicenter?: boolean;
  showRoute?: boolean;
  showSafePoints?: boolean;
  showElevationZones?: boolean;
  activeNavStep?: number;
  heightClassName?: string;
  allowFullscreen?: boolean;
}

export const RealLeafletMap: React.FC<RealLeafletMapProps> = ({
  userLocation,
  selectedSafePoint,
  safePoints = [],
  onSelectSafePoint,
  onUpdateUserLocation,
  onMapClickLocation,
  routeCoordinates,
  isStreetRoute = false,
  earthquake,
  showEpicenter = false,
  showRoute = true,
  showSafePoints = true,
  showElevationZones = true,
  activeNavStep,
  heightClassName = 'h-[440px] sm:h-[500px]',
  allowFullscreen = false,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [activeLayer, setActiveLayer] = useState<MapTileLayer>('osm');
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lang] = useLang();

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [userLocation.lat, userLocation.lng],
        zoom: 14,
        zoomControl: false,
        attributionControl: false,
      });

      // Subtle attribution
      L.control.attribution({ position: 'bottomright', prefix: false })
        .addAttribution(t('&copy; OpenStreetMap &bull; InaTEWS BMKG'))
        .addTo(map);

      // Scale control
      L.control.scale({ imperial: false, metric: true, position: 'bottomleft' }).addTo(map);

      mapInstanceRef.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);
    }

    const map = mapInstanceRef.current;

    // Invalidate size observer to prevent tile loading issues
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Update Base Tile Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    let maxZoom = 19;
    let subdomains: string | string[] = 'abc';

    if (activeLayer === 'topo') {
      // OpenTopoMap for topographic elevation contours
      url = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      maxZoom = 17;
    } else if (activeLayer === 'satellite') {
      // Esri World Imagery (Satellite)
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      maxZoom = 18;
      subdomains = [];
    }

    const newTileLayer = L.tileLayer(url, {
      maxZoom,
      subdomains,
    }).addTo(map);

    tileLayerRef.current = newTileLayer;
  }, [activeLayer]);

  // Update Markers, Routes, and Polygons
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // 1. Tsunami Hazard / Low Elevation Inundation Buffer Zone
    if (showElevationZones && elevationZone(userLocation) === 'low') {
      const hazardCircle = L.circle([userLocation.lat, userLocation.lng], {
        radius: 750,
        color: '#dc2626',
        fillColor: '#ef4444',
        fillOpacity: 0.15,
        weight: 2,
        dashArray: '6, 6',
      });
      hazardCircle.bindTooltip(
        `<div class="text-[11px] font-bold text-red-600">${esc(t('Zona Rendah Pesisir (< 40 mdpl)'))}</div>`,
        { permanent: false, direction: 'top' }
      );
      layerGroup.addLayer(hazardCircle);
    }

    // The GPS reading is only as sharp as its accuracy, so show how far off it could be.
    if (userLocation.isRealGps && userLocation.accuracyMeters && userLocation.accuracyMeters > 30) {
      const accuracyCircle = L.circle([userLocation.lat, userLocation.lng], {
        radius: userLocation.accuracyMeters,
        color: '#2563eb',
        fillColor: '#3b82f6',
        fillOpacity: 0.12,
        weight: 1,
        interactive: false,
      });
      layerGroup.addLayer(accuracyCircle);
    }

    // 2. Safe Points (Titik Evakuasi)
    if (showSafePoints && safePoints.length > 0) {
      safePoints.forEach((sp) => {
        const isSelected = selectedSafePoint && sp.id === selectedSafePoint.id;
        
        const safeIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `
            <div class="relative group cursor-pointer flex flex-col items-center">
              ${isSelected ? `
                <div class="absolute -inset-2 bg-emerald-500/30 rounded-full animate-ping"></div>
                <div class="absolute -inset-1 bg-emerald-500/40 rounded-full"></div>
              ` : ''}
              <div class="relative px-2 py-1 rounded-xl shadow-md border ${
                isSelected 
                  ? 'bg-emerald-600 border-white text-white scale-110' 
                  : 'bg-white border-emerald-500 text-emerald-800 hover:scale-105'
              } flex items-center gap-1 font-extrabold text-[11px] transition-all whitespace-nowrap">
                <span class="w-2 h-2 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-500'}"></span>
                <span>${esc(sp.nama)}</span>
                ${
                  pointElevationShort(sp)
                    ? `<span class="text-[9px] px-1 rounded ${isSelected ? 'bg-emerald-700 text-emerald-100' : 'bg-emerald-100 text-emerald-800'}">${esc(pointElevationShort(sp))}</span>`
                    : ''
                }
              </div>
              <div class="w-1.5 h-2 bg-emerald-600 -mt-0.5"></div>
            </div>
          `,
          iconSize: [120, 36],
          iconAnchor: [60, 34],
        });

        const marker = L.marker([sp.lat, sp.lng], { icon: safeIcon });
        
        marker.on('click', () => {
          if (onSelectSafePoint) {
            onSelectSafePoint(sp);
          }
        });

        marker.bindPopup(`
          <div class="p-3 max-w-xs text-slate-800">
            <div class="flex items-center gap-1.5 text-emerald-600 font-extrabold text-xs mb-1">
              <span>${sp.jenis === 'perkiraan' ? t('TANAH LEBIH TINGGI (PERKIRAAN)') : t('TITIK AMAN EVAKUASI')}</span>
            </div>
            <div class="font-black text-sm text-slate-900">${esc(sp.nama)}</div>
            <p class="text-[11px] text-slate-500 mt-1">${esc(sp.alamat)}</p>
            <p class="text-[10px] text-slate-500">${
              sp.jenis === 'perkiraan'
                ? t('Dari data elevasi, belum dicek jalan dan akses.')
                : t('Sumber: {esc}, diakses {esc2}', { esc: esc(t(sp.sumber.instansi)), esc2: esc(sp.sumber.tanggalAkses) })
            }</p>
            ${sp.catatan ? `<p class="text-[10px] text-slate-500 mt-1">${esc(sp.catatan)}</p>` : ''}
            <div class="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
              <div class="bg-emerald-50 text-emerald-800 p-1.5 rounded-lg text-center font-bold">
                ${pointElevation(sp) ? t('Ketinggian: {esc}', { esc: esc(pointElevation(sp)) }) : t('Elevasi tidak tercantum')}
              </div>
              <div class="bg-slate-100 text-slate-700 p-1.5 rounded-lg text-center font-bold">
                ${t('Jarak: {km} km ({menit} mnt)', { km: esc(sp.jarakKm), menit: esc(sp.waktuMenit) })}
              </div>
            </div>
          </div>
        `);

        layerGroup.addLayer(marker);
      });
    }

    // 3. User Location Marker
    const userIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `
        <div class="relative flex flex-col items-center cursor-pointer">
          <div class="absolute -inset-3 bg-red-500/30 rounded-full animate-ping"></div>
          <div class="w-8 h-8 rounded-full bg-red-600 border-2 border-white shadow-lg flex items-center justify-center text-white z-10">
            <div class="w-2.5 h-2.5 rounded-full bg-white animate-pulse"></div>
          </div>
          <div class="mt-1 px-2 py-0.5 rounded-md bg-slate-900/90 backdrop-blur-xs text-white text-[10px] font-extrabold border border-red-500/50 shadow-md whitespace-nowrap z-10">
            ${esc(t('Lokasi Anda ({elevasi} mdpl)', { elevasi: knownElevation(userLocation) ?? '?' }))}
          </div>
        </div>
      `,
      iconSize: [120, 56],
      iconAnchor: [60, 20],
    });

    const userMarker = L.marker([userLocation.lat, userLocation.lng], { 
      icon: userIcon, 
      zIndexOffset: 1000,
      draggable: Boolean(onUpdateUserLocation),
    });

    if (onUpdateUserLocation) {
      userMarker.on('dragend', async (e: any) => {
        const { lat, lng } = e.target.getLatLng();
        // The new spot needs its own elevation, not the one from where the pin was.
        onUpdateUserLocation(await lookupCoordinates(Number(lat.toFixed(5)), Number(lng.toFixed(5))));
      });
    }

    userMarker.bindPopup(`
      <div class="p-3 text-slate-800 max-w-xs">
        <div class="flex items-center gap-1.5 text-red-600 font-extrabold text-xs mb-1">
          <span class="w-2 h-2 rounded-full bg-red-500"></span>
          <span>${esc(t('POSISI ANDA SAAT INI'))}</span>
        </div>
        <div class="font-black text-sm text-slate-900">${esc(userLocation.nama)}</div>
        <div class="mt-2 text-xs space-y-1">
          <div class="flex justify-between text-slate-600">
            <span>${esc(t('Elevasi Saat Ini:'))}</span>
            <span class="font-black ${elevationZone(userLocation) === 'high' ? 'text-emerald-700' : 'text-slate-800'}">
              ${esc(t('{elevasi} mdpl', { elevasi: knownElevation(userLocation) ?? '?' }))}
            </span>
          </div>
          <div class="flex justify-between text-slate-500 text-[11px]">
            <span>${esc(t('Status Wilayah:'))}</span>
            <span class="font-bold ${elevationZone(userLocation) === 'low' ? 'text-red-700' : 'text-slate-700'}">
              ${{ low: t('Di bawah 40 mdpl'), high: t('Di atas 40 mdpl'), unknown: t('Belum diketahui') }[elevationZone(userLocation)]}
            </span>
          </div>
          ${onUpdateUserLocation ? `<div class="text-[10px] text-blue-600 font-bold mt-1">${esc(t('Pin dapat digeser untuk pindah lokasi'))}</div>` : ''}
        </div>
      </div>
    `);
    layerGroup.addLayer(userMarker);

    // 4. Evacuation Route Polyline
    if (showRoute && selectedSafePoint) {
      // Without a router answer the line is straight, so it cannot be mistaken for a road.
      const routePoints: [number, number][] =
        routeCoordinates && routeCoordinates.length >= 2
          ? routeCoordinates
          : [
              [userLocation.lat, userLocation.lng],
              [selectedSafePoint.lat, selectedSafePoint.lng],
            ];

      // Route shadow line
      const routeShadow = L.polyline(routePoints, {
        color: '#ffffff',
        weight: 6,
        opacity: 0.8,
      });
      layerGroup.addLayer(routeShadow);

      // Main dashed emergency evacuation route
      const evacuationLine = L.polyline(routePoints, {
        color: '#dc2626',
        weight: 4,
        dashArray: '8, 6',
        opacity: 0.95,
      });

      // Always visible on a straight line: phones have no hover.
      evacuationLine.bindTooltip(
        `<div class="text-xs font-black text-red-700 bg-white px-2 py-1 rounded shadow">${
          // Broken in two lines so it is not cut off at phone width.
          isStreetRoute ? t('Jalur Evakuasi') : `${esc(t('Garis perkiraan,'))}<br>${esc(t('bukan jalan'))}`
        }</div>`,
        { permanent: !isStreetRoute, sticky: isStreetRoute, direction: 'center' }
      );
      layerGroup.addLayer(evacuationLine);
    }

    // 5. Earthquake Epicenter (if enabled)
    if (showEpicenter && earthquake) {
      const epicenterIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `
          <div class="relative flex flex-col items-center">
            <div class="absolute -inset-4 bg-red-600/30 rounded-full animate-ping"></div>
            <div class="w-9 h-9 rounded-full bg-red-700 border-2 border-white shadow-xl flex items-center justify-center text-white">
              <span class="font-black text-[11px]">M${esc(earthquake.magnitudo)}</span>
            </div>
            <div class="mt-1 px-2 py-0.5 rounded bg-red-950/90 text-tone-red-200 text-[9px] font-bold border border-red-500 whitespace-nowrap shadow">
              ${esc(t('Pusat Gempa BMKG'))}
            </div>
          </div>
        `,
        iconSize: [120, 60],
        iconAnchor: [60, 25],
      });

      const epicenterMarker = L.marker([earthquake.lat, earthquake.lng], { icon: epicenterIcon });
      epicenterMarker.bindPopup(`
        <div class="p-3 text-slate-800 max-w-xs">
          <div class="text-xs font-black text-red-600 uppercase tracking-wider">${esc(t('Pusat Gempa Megathrust'))}</div>
          <div class="font-black text-base text-slate-900 mt-1">M ${esc(earthquake.magnitudo)} &bull; ${esc(placeText(earthquake.lokasi))}</div>
          <div class="text-xs text-slate-600 mt-2 space-y-1">
            <div>${esc(t('Kedalaman:'))} <span class="font-bold text-slate-900">${esc(earthquake.kedalaman)}</span></div>
            <div>${esc(t('Waktu:'))} <span class="font-bold text-slate-900">${esc(earthquake.waktu)}</span></div>
            <div class="text-red-700 font-bold mt-1">${esc(t('Status: Potensi Gelombang Tsunami Tinggi'))}</div>
          </div>
        </div>
      `);
      layerGroup.addLayer(epicenterMarker);

      // Concentric seismic waves
      const wave1 = L.circle([earthquake.lat, earthquake.lng], {
        radius: 25000,
        color: '#dc2626',
        fillColor: '#dc2626',
        fillOpacity: 0.1,
        weight: 2,
      });
      const wave2 = L.circle([earthquake.lat, earthquake.lng], {
        radius: 50000,
        color: '#dc2626',
        fillColor: '#dc2626',
        fillOpacity: 0.05,
        weight: 1,
        dashArray: '4, 4',
      });
      layerGroup.addLayer(wave1);
      layerGroup.addLayer(wave2);
    }
  }, [userLocation, selectedSafePoint, safePoints, showEpicenter, earthquake, showRoute, showSafePoints, showElevationZones, routeCoordinates, isStreetRoute, onUpdateUserLocation, lang]);

  // Map click listener to allow adjusting user location on map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !onMapClickLocation) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onMapClickLocation(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onMapClickLocation]);

  // Auto-fit bounds whenever user location or destination changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (showRoute && selectedSafePoint) {
      const bounds = L.latLngBounds([
        [userLocation.lat, userLocation.lng],
        [selectedSafePoint.lat, selectedSafePoint.lng],
      ]);
      if (routeCoordinates && routeCoordinates.length > 0) {
        routeCoordinates.forEach((c) => bounds.extend(c));
      }
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
    } else if (userLocation.isRealGps && userLocation.accuracyMeters) {
      // Zoom to match the reading: a sharp fix gets a close view, a coarse one shows its whole circle.
      const accuracy = userLocation.accuracyMeters;
      if (accuracy <= 60) map.setView([userLocation.lat, userLocation.lng], 17);
      else if (accuracy <= 250) map.setView([userLocation.lat, userLocation.lng], 16);
      else map.fitBounds(L.latLng(userLocation.lat, userLocation.lng).toBounds(accuracy * 2), { maxZoom: 15 });
    } else {
      map.panTo([userLocation.lat, userLocation.lng]);
    }
  }, [userLocation.lat, userLocation.lng, userLocation.accuracyMeters, userLocation.isRealGps, selectedSafePoint?.id, selectedSafePoint?.lat, selectedSafePoint?.lng, showRoute, routeCoordinates]);

  // Recenter to user
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([userLocation.lat, userLocation.lng], 15, {
        duration: 1,
      });
    }
  };

  // Fit bounds to show both user and destination safe point
  const handleFitRoute = () => {
    if (mapInstanceRef.current && selectedSafePoint) {
      const bounds = L.latLngBounds([
        [userLocation.lat, userLocation.lng],
        [selectedSafePoint.lat, selectedSafePoint.lng],
      ]);
      if (routeCoordinates && routeCoordinates.length > 0) {
        routeCoordinates.forEach((c) => bounds.extend(c));
      }
      mapInstanceRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
    }
  };

  // Zoom handlers
  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  return (
    <div className={`relative isolate ${heightClassName} w-full rounded-2xl overflow-hidden border border-slate-200 shadow-xs bg-slate-100 select-none ${isFullscreen ? 'fixed inset-0 z-50 rounded-none h-screen w-screen' : ''}`}>
      {/* Real Leaflet Map DOM Element */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top Left Floating Status Badge */}
      <div className="absolute top-3 left-3 z-[400] flex flex-col gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-200/90 shadow-sm flex items-center gap-2 text-xs">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600 status-pulse shrink-0"></span>
          <div>
            <div className="font-extrabold text-slate-900 leading-tight">{t('Peta GIS Interaktif Nyata')}</div>
            <div className="text-[10px] text-slate-500 font-medium">
              {t('GPS: {v}, {v2} •', { v: userLocation.lat.toFixed(4), v2: userLocation.lng.toFixed(4) })}{' '} {knownElevation(userLocation) ?? '?'} {' '}{t('mdpl')}
            </div>
          </div>
        </div>
      </div>

      {/* Top Right Controls (Layer Switcher, Fullscreen, Recenter, Zoom) */}
      <div className="absolute top-3 right-3 z-[400] flex flex-col items-end gap-2">
        {/* Layer Switcher Button & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowLayerMenu(!showLayerMenu)}
            className="h-9 px-3 rounded-xl bg-white text-slate-800 shadow-sm border border-slate-200 flex items-center gap-1.5 text-xs font-bold hover:bg-slate-50 transition-colors"
            title={t('Ganti Lapisan Peta')}
          >
            <Layers className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">
              {activeLayer === 'osm' ? t('Peta Jalan') : activeLayer === 'topo' ? t('Topografi') : t('Satelit')}
            </span>
          </button>

          {showLayerMenu && (
            <div className="absolute right-0 top-11 bg-white rounded-xl shadow-xl border border-slate-200 p-2 w-44 space-y-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  setActiveLayer('osm');
                  setShowLayerMenu(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 font-bold transition-colors ${
                  activeLayer === 'osm' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{t('Peta Jalan (OSM)')}</span>
              </button>

              <button
                onClick={() => {
                  setActiveLayer('topo');
                  setShowLayerMenu(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 font-bold transition-colors ${
                  activeLayer === 'topo' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Mountain className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('Kontur Topografi')}</span>
              </button>

              <button
                onClick={() => {
                  setActiveLayer('satellite');
                  setShowLayerMenu(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 font-bold transition-colors ${
                  activeLayer === 'satellite' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t('Citra Satelit Esri')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Navigation & Zoom controls */}
        <div className="flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <button
            onClick={handleRecenter}
            className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-100 transition-colors"
            title={t('Pusatkan ke Lokasi Saya')}
          >
            <LocateFixed className="w-4 h-4 text-red-600" />
          </button>
          {selectedSafePoint && (
            <button
              onClick={handleFitRoute}
              className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-100 transition-colors"
              title={t('Lihat Seluruh Rute Evakuasi')}
            >
              <Compass className="w-4 h-4 text-emerald-600" />
            </button>
          )}
          <button
            onClick={handleZoomIn}
            className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 border-b border-slate-100 transition-colors"
            title={t('Perbesar')}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-50 transition-colors"
            title={t('Perkecil')}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        {allowFullscreen && (
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="w-9 h-9 rounded-xl bg-white text-slate-700 shadow-sm border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors"
            title={isFullscreen ? t('Keluar Layar Penuh') : t('Layar Penuh')}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Bottom Floating Legend Bar */}
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-[400] pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-200/90 shadow-sm text-[11px] text-slate-600 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
            <span>{t('Anda ({elevasi} mdpl)', { elevasi: knownElevation(userLocation) ?? '?' })}</span>
          </div>

          {selectedSafePoint && (
            <div className="flex items-center gap-1.5 font-bold text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
              <span>
                {t('Tujuan: {nama}', { nama: selectedSafePoint.nama })}
                {pointElevationShort(selectedSafePoint) && ` (${pointElevationShort(selectedSafePoint)})`}
              </span>
            </div>
          )}

          <div className="hidden md:flex items-center gap-2 border-l border-slate-200 pl-2 text-slate-500">
            <span className="text-[10px] font-bold uppercase text-slate-600">{t('Standar Evakuasi:')}</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
              {t('≥ 40 mdpl')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
