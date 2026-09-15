import React, { useState, useEffect, useMemo } from 'react';
import { 
  MapPin, 
  Navigation, 
  ShieldCheck, 
  Compass, 
  Layers, 
  AlertTriangle, 
  Search, 
  ArrowRight, 
  Footprints, 
  Bike, 
  Info, 
  Check, 
  Crosshair,
  TrendingUp,
  RefreshCw,
  LocateFixed
} from 'lucide-react';
import { Earthquake, SafePoint, UserLocation, MapSubTab, TurnInstruction } from '../types';
import { RealLeafletMap } from '../components/RealLeafletMap';
import { getSafePointsForLocation, fetchEvacuationRoute, RouteResult } from '../utils/routeService';

interface PetaViewProps {
  initialSubTab?: MapSubTab;
  userLocation: UserLocation;
  earthquake: Earthquake;
  safePoints?: SafePoint[];
  selectedSafePoint?: SafePoint;
  onSelectSafePoint?: (point: SafePoint) => void;
  onUpdateUserLocation?: (loc: UserLocation) => void;
  onOpenAlarm: () => void;
  onOpenLocationModal?: () => void;
  onUseRealGps?: () => void;
}

export const PetaView: React.FC<PetaViewProps> = ({
  initialSubTab = 'peta-evakuasi',
  userLocation,
  earthquake,
  safePoints,
  selectedSafePoint,
  onSelectSafePoint,
  onUpdateUserLocation,
  onOpenAlarm,
  onOpenLocationModal,
  onUseRealGps,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<MapSubTab>(initialSubTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [isNavigating, setIsNavigating] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [travelMode, setTravelMode] = useState<'foot' | 'bike'>('foot');

  // Compute safe points tailored to the current user location
  const allSafePoints = useMemo(() => {
    if (safePoints && safePoints.length > 0) return safePoints;
    return getSafePointsForLocation(userLocation);
  }, [safePoints, userLocation]);

  // Track active selected safe point
  const [internalSafePoint, setInternalSafePoint] = useState<SafePoint>(allSafePoints[0]);

  useEffect(() => {
    if (selectedSafePoint) {
      setInternalSafePoint(selectedSafePoint);
    } else if (allSafePoints.length > 0) {
      setInternalSafePoint(allSafePoints[0]);
    }
  }, [selectedSafePoint, allSafePoints]);

  const activeDestination = selectedSafePoint || internalSafePoint || allSafePoints[0];

  const handleSelectSafePoint = (sp: SafePoint) => {
    setInternalSafePoint(sp);
    if (onSelectSafePoint) {
      onSelectSafePoint(sp);
    }
  };

  // Dynamic route state calculated from user location & selected destination
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingRoute(true);

    fetchEvacuationRoute(userLocation, activeDestination)
      .then((res) => {
        if (!cancelled) {
          setRouteResult(res);
          setIsLoadingRoute(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsLoadingRoute(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    userLocation.lat,
    userLocation.lng,
    userLocation.elevasi,
    activeDestination?.id,
    activeDestination?.lat,
    activeDestination?.lng,
  ]);

  const filteredSafePoints = allSafePoints.filter((sp) =>
    sp.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
    sp.alamat.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Elevation calculation
  const elevationDifference = Math.max(activeDestination.elevasi - userLocation.elevasi, 0);

  // Dynamic duration calculation according to travel mode
  const effectiveDistanceKm = routeResult ? routeResult.distanceKm : activeDestination.jarakKm;
  const effectiveDurationMinutes = travelMode === 'bike'
    ? Math.max(Math.round(effectiveDistanceKm * 2.5), 2)
    : (routeResult ? routeResult.durationMinutes : activeDestination.waktuMenit);

  // Dynamic turn-by-turn navigation instructions
  const instructions: TurnInstruction[] = routeResult?.instructions || [];

  // Handler for user clicking directly on the map to test different points
  const handleMapClick = (lat: number, lng: number) => {
    if (onUpdateUserLocation) {
      onUpdateUserLocation({
        ...userLocation,
        lat,
        lng,
        nama: `Titik Peta (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        isRealGps: false,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Subtab Navigation Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex p-1 rounded-xl bg-slate-100 text-xs font-bold w-full sm:w-auto">
          <button
            id="subtab-peta-evakuasi"
            onClick={() => setActiveSubTab('peta-evakuasi')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'peta-evakuasi'
                ? 'bg-white text-slate-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Peta Evakuasi
          </button>
          <button
            id="subtab-elevasi-saya"
            onClick={() => setActiveSubTab('elevasi-saya')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'elevasi-saya'
                ? 'bg-white text-slate-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Elevasi Saya
          </button>
          <button
            id="subtab-rute-aman"
            onClick={() => setActiveSubTab('rute-aman')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'rute-aman'
                ? 'bg-white text-slate-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rute ke Titik Aman
          </button>
        </div>

        {/* Current Location Sync Pill with Quick Switcher */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
            <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span className="font-bold truncate max-w-[140px] sm:max-w-[200px]">{userLocation.nama}</span>
            <span className="text-[11px] font-black px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-800">
              {userLocation.elevasi} mdpl
            </span>
          </div>

          {onOpenLocationModal && (
            <button
              onClick={onOpenLocationModal}
              className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs border border-blue-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Ganti Lokasi"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ganti Lokasi</span>
            </button>
          )}
        </div>
      </div>

      {/* SUBVIEW 1: PETA EVAKUASI */}
      {activeSubTab === 'peta-evakuasi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Map Left Area (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs relative">
              {/* Map Search Bar */}
              <div className="p-3 border-b border-slate-100 flex items-center gap-3 bg-white">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari titik evakuasi, bukit, atau sekolah..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-medium whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>{filteredSafePoints.length} Titik Aman Terdekat</span>
                </div>
              </div>

              {/* Dynamic Interactive Real Leaflet Map */}
              <RealLeafletMap
                userLocation={userLocation}
                selectedSafePoint={activeDestination}
                safePoints={filteredSafePoints}
                onSelectSafePoint={handleSelectSafePoint}
                onUpdateUserLocation={onUpdateUserLocation}
                onMapClickLocation={handleMapClick}
                routeCoordinates={routeResult?.coordinates}
                earthquake={earthquake}
                showEpicenter={true}
                showRoute={true}
                showSafePoints={true}
                showElevationZones={true}
                heightClassName="h-[460px] sm:h-[520px]"
                allowFullscreen={true}
              />
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between px-2">
              <span className="flex items-center gap-1.5">
                <LocateFixed className="w-3.5 h-3.5 text-red-600" />
                <span>Tip: Klik atau geser pin merah pada peta untuk menyesuaikan lokasi awal Anda.</span>
              </span>
              {routeResult && (
                <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  {routeResult.isRealStreetRoute ? 'Jalur Jalan Kaki (OSRM)' : 'Rute GPS Presisi'}
                </span>
              )}
            </div>
          </div>

          {/* Right Side Panel (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Card Lokasi Saya */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Lokasi Anda Saat Ini</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                  userLocation.elevasi < 40 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {userLocation.elevasi < 40 ? 'Zona Berisiko Pesisir' : 'Zona Aman'}
                </span>
              </div>

              <div>
                <h3 className="font-extrabold text-slate-900 text-base">{userLocation.nama}</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Koordinat: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Elevasi</span>
                  <div className="text-xl font-black text-slate-900 mt-0.5">{userLocation.elevasi} mdpl</div>
                  <span className={`text-[10px] font-semibold ${userLocation.elevasi < 40 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {userLocation.elevasi < 40 ? 'Di bawah 40m' : 'Aman dari Tsunami'}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Ke Titik Aman</span>
                  <div className="text-xl font-black text-slate-900 mt-0.5">{effectiveDistanceKm} km</div>
                  <span className="text-[10px] font-semibold text-emerald-600">± {effectiveDurationMinutes} menit</span>
                </div>
              </div>

              {/* Red Warning Banner */}
              {userLocation.elevasi < 40 ? (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-800 leading-relaxed font-medium">
                    Anda berada di bawah ketinggian aman 40 mdpl. Segera ikuti rute menuju dataran tinggi terdekat ({activeDestination.nama}).
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-emerald-800 leading-relaxed font-medium">
                    Elevasi Anda saat ini ({userLocation.elevasi} mdpl) memenuhi standar keselamatan tsunami (&ge; 40 mdpl).
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  id="btn-open-route-tab"
                  onClick={() => setActiveSubTab('rute-aman')}
                  className="w-full py-3 px-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/20 transition-all cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Petunjuk Arah Rute Menuju {activeDestination.nama}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {onUseRealGps && (
                  <button
                    onClick={onUseRealGps}
                    className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-blue-600" />
                    <span>Gunakan Sensor GPS Asli</span>
                  </button>
                )}
              </div>
            </div>

            {/* Card Titik Aman Terdekat (Adjusted dynamically) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Titik Aman Terdekat</h4>
                <span className="text-xs font-bold text-emerald-600">&ge; 40 mdpl</span>
              </div>

              <div className="space-y-2">
                {filteredSafePoints.map((sp) => {
                  const isSelected = sp.id === activeDestination.id;
                  return (
                    <div
                      key={sp.id}
                      onClick={() => handleSelectSafePoint(sp)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-400'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-slate-900">{sp.nama}</span>
                            <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                              +{sp.elevasi}m
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[190px]">{sp.alamat}</p>
                          <div className="text-[10px] text-slate-500 font-bold mt-1">
                            {sp.jarakKm} km &bull; &plusmn; {sp.waktuMenit} menit
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectSafePoint(sp);
                            setActiveSubTab('rute-aman');
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors shrink-0 ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700'
                          }`}
                        >
                          Rute
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: ELEVASI SAYA */}
      {activeSubTab === 'elevasi-saya' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Gauge & Cross-section (8 cols) */}
            <div className="lg:col-span-8 space-y-5">
              {/* Big Gauge Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Elevasi Lokasi Anda</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        userLocation.elevasi < 40 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {userLocation.elevasi < 40 ? 'Zona Berisiko Limpasan' : 'Zona Ketinggian Aman'}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-black text-slate-900 tracking-tight">{userLocation.elevasi}</span>
                      <span className="text-lg font-bold text-slate-400">mdpl</span>
                      <span className="text-xs font-semibold text-slate-500 ml-2">
                        ({userLocation.nama})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                    <MapPin className="w-4 h-4 text-red-500 shrink-0" />
                    <span>Lat: {userLocation.lat.toFixed(4)}, Long: {userLocation.lng.toFixed(4)}</span>
                  </div>
                </div>

                {/* Warning Callout */}
                <div className={`mt-5 p-4 rounded-2xl border flex items-start gap-3 ${
                  userLocation.elevasi < 40 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'
                }`}>
                  {userLocation.elevasi < 40 ? (
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <p className={`text-xs leading-relaxed font-medium ${
                    userLocation.elevasi < 40 ? 'text-red-800' : 'text-emerald-800'
                  }`}>
                    {userLocation.elevasi < 40 ? (
                      <>
                        Ketinggian tanah lokasi Anda ({userLocation.elevasi} mdpl) berada di bawah batas ambang kritis tsunami (&ge; 40 mdpl). 
                        Anda perlu menaikkan elevasi sebesar <strong className="font-extrabold text-red-950">+{elevationDifference} meter</strong> menuju {activeDestination.nama} (+{activeDestination.elevasi} mdpl).
                      </>
                    ) : (
                      <>
                        Ketinggian lokasi Anda ({userLocation.elevasi} mdpl) telah aman dari limpasan tsunami standar BMKG (&ge; 40 mdpl). Tetap waspada terhadap gempa susulan.
                      </>
                    )}
                  </p>
                </div>

                {/* 3D Hill Cross Section Dynamic SVG Diagram */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-extrabold text-sm text-slate-900">Diagram Penampang Elevasi & Bahaya Gelombang</h4>
                    <span className="text-[11px] font-bold text-slate-500">
                      Target: {activeDestination.nama} (+{activeDestination.elevasi}m)
                    </span>
                  </div>
                  <div className="relative h-56 w-full rounded-2xl bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100 p-4 border border-slate-200 overflow-hidden">
                    <svg className="w-full h-full" viewBox="0 0 800 200" preserveAspectRatio="none">
                      {/* Sea Water Layer on Left */}
                      <path d="M 0,140 Q 60,135 120,140 Q 180,145 220,140 L 220,200 L 0,200 Z" fill="#0284c7" opacity="0.3" />
                      
                      {/* Tsunami Surge Threat Indicator */}
                      <path d="M 0,100 Q 90,85 180,110 L 180,200 L 0,200 Z" fill="#ef4444" opacity="0.15" />
                      <line x1="0" y1="100" x2="220" y2="100" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="4 4" />
                      <text x="10" y="92" fill="#ef4444" fontSize="10" fontWeight="bold">Potensi Limpasan Gelombang (~15-20m)</text>

                      {/* Terrain Curve: Sea -> Beach -> Slope -> Hilltop */}
                      <path
                        d="M 120,160 Q 220,155 300,150 Q 450,140 550,70 T 780,40 L 800,40 L 800,200 L 120,200 Z"
                        fill="#cbd5e1"
                      />
                      <path
                        d="M 120,160 Q 220,155 300,150 Q 450,140 550,70 T 780,40"
                        stroke="#0f172a"
                        strokeWidth="3"
                        fill="none"
                      />

                      {/* Threshold line at 40m */}
                      <line x1="280" y1="70" x2="800" y2="70" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 4" />
                      <text x="300" y="65" fill="#059669" fontSize="10" fontWeight="bold">Batas Aman Minimal (&ge; 40 mdpl)</text>

                      {/* User Location Pin at Beach/Location */}
                      <g transform={`translate(${userLocation.elevasi >= 40 ? 600 : 250}, ${userLocation.elevasi >= 40 ? 55 : 152})`}>
                        <circle cx="0" cy="0" r="14" fill="rgba(239, 68, 68, 0.2)" className="animate-ping" />
                        <circle cx="0" cy="0" r="6" fill="#ef4444" />
                        <text x="-40" y="-12" fill="#ef4444" fontSize="11" fontWeight="bold">
                          Posisi Anda ({userLocation.elevasi}m)
                        </text>
                      </g>

                      {/* Safe Point Pin at Hilltop */}
                      <g transform="translate(740, 42)">
                        <circle cx="0" cy="0" r="18" fill="rgba(16, 185, 129, 0.25)" className="animate-pulse" />
                        <circle cx="0" cy="0" r="6" fill="#10b981" />
                        <text x="-120" y="-12" fill="#059669" fontSize="11" fontWeight="bold">
                          {activeDestination.nama} (+{activeDestination.elevasi}m)
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              </div>

              {/* 3 Metric Cards Under Gauge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Jarak ke Titik Aman</span>
                  <div className="text-3xl font-black text-slate-900 mt-1">{effectiveDistanceKm} km</div>
                  <span className="text-xs text-slate-500 mt-0.5 block">Disesuaikan dari koordinat Anda</span>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Estimasi Waktu</span>
                  <div className="text-3xl font-black text-slate-900 mt-1">&plusmn; {effectiveDurationMinutes} mnt</div>
                  <span className="text-xs text-slate-500 mt-0.5 block">
                    {travelMode === 'bike' ? 'Mode Sepeda Motor' : 'Jalan Kaki / Lari Darurat'}
                  </span>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Kenaikan Elevasi</span>
                  <div className="text-3xl font-black text-emerald-600 mt-1">+{elevationDifference} mdpl</div>
                  <span className="text-xs text-slate-500 mt-0.5 block">
                    {userLocation.elevasi}m ke {activeDestination.elevasi}m aman
                  </span>
                </div>
              </div>

              {/* Profil Elevasi Rute Chart */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <h4 className="font-extrabold text-sm text-slate-900 mb-1">
                  Profil Elevasi Rute (0 km ke {effectiveDistanceKm} km)
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Gradien kemiringan jalur evakuasi dari {userLocation.nama} menuju {activeDestination.nama}
                </p>
                
                <div className="h-44 w-full bg-slate-50 rounded-2xl border border-slate-200 p-4 relative overflow-hidden">
                  <svg className="w-full h-full" viewBox="0 0 600 120" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="elevationFillDynamic" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    
                    {/* Grid horizontal */}
                    <line x1="0" y1="30" x2="600" y2="30" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
                    <line x1="0" y1="70" x2="600" y2="70" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
                    <line x1="0" y1="100" x2="600" y2="100" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />

                    {/* Area under curve */}
                    <path
                      d="M 20,105 C 100,105 200,95 300,75 C 400,55 500,30 580,25 L 580,115 L 20,115 Z"
                      fill="url(#elevationFillDynamic)"
                    />
                    {/* Stroke */}
                    <path
                      d="M 20,105 C 100,105 200,95 300,75 C 400,55 500,30 580,25"
                      stroke="#10b981"
                      strokeWidth="3"
                      fill="none"
                    />

                    {/* Start point */}
                    <circle cx="20" cy="105" r="4" fill="#ef4444" />
                    <text x="25" y="100" fill="#64748b" fontSize="9" fontWeight="bold">
                      0 km ({userLocation.elevasi}m)
                    </text>

                    {/* Midpoint */}
                    <circle cx="300" cy="75" r="4" fill="#3b82f6" />
                    <text x="305" y="70" fill="#64748b" fontSize="9" fontWeight="bold">
                      {(effectiveDistanceKm / 2).toFixed(1)} km ({Math.round((userLocation.elevasi + activeDestination.elevasi) / 2)}m)
                    </text>

                    {/* End safe point */}
                    <circle cx="580" cy="25" r="4" fill="#10b981" />
                    <text x="470" y="20" fill="#059669" fontSize="9" fontWeight="bold">
                      {effectiveDistanceKm} km ({activeDestination.elevasi}m)
                    </text>
                  </svg>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-bold block text-[10px]">JARAK TOTAL</span>
                    <span className="font-extrabold text-slate-800">{effectiveDistanceKm} km</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-bold block text-[10px]">KENAIKAN ELEVASI</span>
                    <span className="font-extrabold text-slate-800">+{elevationDifference} mdpl</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-bold block text-[10px]">ESTIMASI WAKTU</span>
                    <span className="font-extrabold text-slate-800">{effectiveDurationMinutes} Menit</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-bold block text-[10px]">TINGKAT KESULITAN</span>
                    <span className="font-extrabold text-emerald-600">
                      {elevationDifference > 40 ? 'Tanjakan Curam' : 'Tanjakan Sedang'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Educational & Points (4 cols) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Educational Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                    <Info className="w-4 h-4" />
                  </div>
                  <h4 className="font-extrabold text-sm text-slate-900">Kenapa Minimal 40 mdpl?</h4>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Berdasarkan pemodelan tsunami BMKG dan ITB, limpasan air laut di kawasan pesisir dapat melipatgandakan tinggi gelombang:
                </p>

                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Tinggi rayapan gelombang (run-up) dapat mencapai 2x lipat ketinggian di laut lepas.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Ketinggian &ge; 40 meter memberikan margin keselamatan dari gelombang susulan.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Menjauh dari muara sungai yang rawan menjadi lorong laju air tsunami.</span>
                  </li>
                </ul>

                <div className="pt-2">
                  <button
                    onClick={() => setActiveSubTab('rute-aman')}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Buka Rute ke {activeDestination.nama}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Titik Alternatif */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h4 className="font-extrabold text-sm text-slate-900">Pilihan Titik Ketinggian Lain</h4>
                <div className="space-y-2">
                  {allSafePoints.slice(1).map((sp) => (
                    <div key={sp.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/50 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{sp.nama}</div>
                        <div className="text-[11px] text-slate-500">+{sp.elevasi} mdpl &bull; {sp.jarakKm} km</div>
                      </div>
                      <button
                        onClick={() => {
                          handleSelectSafePoint(sp);
                          setActiveSubTab('rute-aman');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Pilih
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: RUTE KE TITIK AMAN */}
      {activeSubTab === 'rute-aman' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Route Overview & Steps (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Header info banner */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Rute Evakuasi Aktif</span>
                  <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                    Menuju {activeDestination.nama} (+{activeDestination.elevasi} mdpl)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Titik awal: <strong className="text-slate-700">{userLocation.nama}</strong> ({userLocation.elevasi} mdpl)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Mode transport toggle */}
                  <div className="flex p-1 rounded-xl bg-slate-100 text-xs font-bold">
                    <button
                      onClick={() => setTravelMode('foot')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        travelMode === 'foot' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                      title="Jalan Kaki / Lari Evakuasi"
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      <span>Jalan/Lari</span>
                    </button>
                    <button
                      onClick={() => setTravelMode('bike')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        travelMode === 'bike' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                      title="Sepeda Motor"
                    >
                      <Bike className="w-3.5 h-3.5" />
                      <span>Motor</span>
                    </button>
                  </div>

                  <button
                    onClick={() => setIsNavigating(!isNavigating)}
                    className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                      isNavigating
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-600/20'
                    }`}
                  >
                    <Compass className="w-4 h-4" />
                    <span>{isNavigating ? 'Navigasi Berjalan' : 'Mulai Navigasi'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Metric Summary Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Jarak</span>
                  <div className="text-base font-black text-slate-900 mt-0.5">{effectiveDistanceKm} km</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Estimasi Waktu</span>
                  <div className="text-base font-black text-slate-900 mt-0.5">&plusmn; {effectiveDurationMinutes} mnt</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Elevasi Target</span>
                  <div className="text-base font-black text-emerald-600 mt-0.5">+{activeDestination.elevasi} mdpl</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Kenaikan</span>
                  <div className="text-base font-black text-slate-900 mt-0.5">+{elevationDifference} m</div>
                </div>
              </div>

              {/* Real Map Route View */}
              <div className="pt-2">
                <RealLeafletMap
                  userLocation={userLocation}
                  selectedSafePoint={activeDestination}
                  safePoints={allSafePoints}
                  onSelectSafePoint={handleSelectSafePoint}
                  onUpdateUserLocation={onUpdateUserLocation}
                  onMapClickLocation={handleMapClick}
                  routeCoordinates={routeResult?.coordinates}
                  earthquake={earthquake}
                  showEpicenter={false}
                  showRoute={true}
                  showSafePoints={true}
                  showElevationZones={true}
                  heightClassName="h-64 sm:h-72"
                  allowFullscreen={false}
                />
              </div>

              {/* Travel mode note */}
              <div className="flex items-center gap-3 text-xs text-slate-600 bg-amber-50 p-3 rounded-xl border border-amber-200">
                <Footprints className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>Rekomendasi Evakuasi Cepat:</strong> Berjalan cepat atau lari menjauhi pantai. Bila menggunakan motor, utamakan keselamatan dan waspadai puing atau rekahan jalan akibat gempa.
                </span>
              </div>
            </div>

            {/* Dynamic Turn by Turn steps list */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">Petunjuk Arah Jalur Evakuasi</h4>
                  <p className="text-[11px] text-slate-500">Disesuaikan otomatis dengan titik koordinat awal Anda</p>
                </div>
                <div className="flex items-center gap-2">
                  {isLoadingRoute && (
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <RefreshCw className="w-3 h-3 animate-spin" /> Menghitung rute...
                    </span>
                  )}
                  <span className="text-xs text-slate-500 font-bold">{instructions.length} Langkah</span>
                </div>
              </div>

              <div className="space-y-3 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
                {instructions.map((inst) => {
                  const isCurrent = isNavigating && activeStep === inst.step;
                  return (
                    <div
                      key={inst.step}
                      onClick={() => setActiveStep(inst.step)}
                      className={`relative flex items-start gap-4 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-400'
                          : 'border-slate-200/80 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 z-10 ${
                        isCurrent
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {inst.step}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="font-extrabold text-xs text-slate-900">{inst.judul}</h5>
                          <span className="text-[11px] font-bold text-slate-400">{inst.jarak}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">{inst.deskripsi}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Navigation Controls when active */}
              {isNavigating && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    disabled={activeStep <= 1}
                    onClick={() => setActiveStep((s) => s - 1)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold text-slate-600 disabled:opacity-40 cursor-pointer"
                  >
                    Langkah Sebelumnya
                  </button>
                  <span className="text-xs font-bold text-emerald-700">
                    Langkah {activeStep} dari {instructions.length}
                  </span>
                  <button
                    disabled={activeStep >= instructions.length}
                    onClick={() => setActiveStep((s) => s + 1)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Langkah Berikutnya
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Checklist & Safety Notes (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Safety Checklist Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Perhatian Selama Perjalanan Evakuasi</span>
              </div>

              <div className="space-y-2 text-xs text-slate-600">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Waspada tiang listrik roboh, kabel terkelupas, atau retakan tanah akibat gempa.</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Jangan menyeberangi jembatan atau gorong-gorong yang terlihat retak atau melengkung.</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Prioritaskan membantu anak-anak, lansia, dan penyandang disabilitas di sekitar Anda.</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Bila terjadi kemacetan total, segera tinggalkan kendaraan dan lanjutkan dengan berlari ke dataran tinggi.</span>
                </div>
              </div>
            </div>

            {/* Alternatif Titik Tujuan Disesuaikan */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Ganti Titik Aman Tujuan</h4>
                <span className="text-[11px] text-slate-400 font-medium">Diurutkan dari terdekat</span>
              </div>
              <div className="space-y-2">
                {allSafePoints.map((sp) => {
                  const isCurrent = sp.id === activeDestination.id;
                  return (
                    <button
                      key={sp.id}
                      onClick={() => handleSelectSafePoint(sp)}
                      className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-1 ring-emerald-400'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{sp.nama}</div>
                        <div className="text-[10px] text-slate-500">
                          +{sp.elevasi} mdpl &bull; {sp.jarakKm} km (&plusmn; {sp.waktuMenit} mnt)
                        </div>
                      </div>
                      {isCurrent && (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
