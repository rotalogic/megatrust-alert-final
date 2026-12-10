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
import { ElevationHazardDiagram } from '../components/ElevationHazardDiagram';
import { getSafePointsForLocation, fetchEvacuationRoute, noSafePointMessage, HigherGroundStatus, RouteResult } from '../utils/routeService';
import { climbMetres, elevationZone, knownElevation, pointElevation, pointElevationShort } from '../utils/elevation';
import { lookupCoordinates } from '../utils/geolocation';
import { GoogleMapsLink } from '../components/GoogleMapsLink';
import { SafePointSource } from '../components/SafePointSource';
import { t } from '../i18n';
import { LocationAccuracyNotice } from '../components/LocationAccuracyNotice';

interface PetaViewProps {
  initialSubTab?: MapSubTab;
  userLocation: UserLocation;
  earthquake: Earthquake | null;
  safePoints?: SafePoint[];
  higherGroundStatus?: HigherGroundStatus;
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
  higherGroundStatus = 'idle',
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

  const allSafePoints = useMemo(
    () => safePoints ?? getSafePointsForLocation(userLocation),
    [safePoints, userLocation]
  );

  const activeDestination: SafePoint | undefined = selectedSafePoint ?? allSafePoints[0];

  const handleSelectSafePoint = (sp: SafePoint) => onSelectSafePoint?.(sp);

  // Dynamic route state calculated from user location & selected destination
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setRouteResult(null);
    if (!activeDestination) {
      setIsLoadingRoute(false);
      return;
    }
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
  const myElevation = knownElevation(userLocation);
  const zone = elevationZone(userLocation);
  const rawClimb = activeDestination ? climbMetres(activeDestination, myElevation) : null;
  const elevationDifference = rawClimb === null ? null : Math.max(rawClimb, 0);
  const climb = elevationDifference === null ? '?' : `+${elevationDifference}`;
  const myMetres = myElevation === null ? '?' : `${myElevation}`;

  // Dynamic duration calculation according to travel mode
  // Only shown next to a destination, so the zero fallback never reaches the screen.
  const effectiveDistanceKm = routeResult?.distanceKm ?? activeDestination?.jarakKm ?? 0;
  const effectiveDurationMinutes = travelMode === 'bike'
    ? Math.max(Math.round(effectiveDistanceKm * 2.5), 2)
    : (routeResult?.durationMinutes ?? activeDestination?.waktuMenit ?? 0);

  // Dynamic turn-by-turn navigation instructions
  const instructions: TurnInstruction[] = routeResult?.instructions || [];

  // Handler for user clicking directly on the map to test different points
  const handleMapClick = async (lat: number, lng: number) => {
    onUpdateUserLocation?.(await lookupCoordinates(lat, lng));
  };

  return (
    <div className="space-y-6">
      {onOpenLocationModal && <LocationAccuracyNotice location={userLocation} onSetManually={onOpenLocationModal} />}

      {/* Subtab Navigation Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-panel p-3 rounded-2xl border border-line shadow-xs">
        <div className="flex p-1 rounded-xl bg-panel-raised text-xs font-bold w-full sm:w-auto">
          <button
            id="subtab-peta-evakuasi"
            onClick={() => setActiveSubTab('peta-evakuasi')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'peta-evakuasi'
                ? 'bg-panel text-fg shadow-xs font-black'
                : 'text-fg-3 hover:text-fg'
            }`}
          >
            {t('Peta Evakuasi')}
          </button>
          <button
            id="subtab-elevasi-saya"
            onClick={() => setActiveSubTab('elevasi-saya')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'elevasi-saya'
                ? 'bg-panel text-fg shadow-xs font-black'
                : 'text-fg-3 hover:text-fg'
            }`}
          >
            {t('Elevasi Saya')}
          </button>
          <button
            id="subtab-rute-aman"
            onClick={() => setActiveSubTab('rute-aman')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'rute-aman'
                ? 'bg-panel text-fg shadow-xs font-black'
                : 'text-fg-3 hover:text-fg'
            }`}
          >
            {t('Rute ke Titik Aman')}
          </button>
        </div>

        {/* Current Location Sync Pill with Quick Switcher */}
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-panel-raised border border-line text-fg-2">
            <MapPin className="w-3.5 h-3.5 text-tone-red-300 shrink-0" />
            <span className="font-bold truncate max-w-[140px] sm:max-w-[200px]">{t(userLocation.nama)}</span>
            <span className="text-[11px] font-black px-1.5 py-0.2 rounded-full bg-ink text-fg">
              {t('{myMetres} mdpl', { myMetres })}
            </span>
          </div>

          {onOpenLocationModal && (
            <button
              onClick={onOpenLocationModal}
              className="px-2.5 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-tone-blue-200 font-bold text-xs border border-blue-400/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              title={t('Ganti Lokasi')}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('Ganti Lokasi')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-panel border border-line shadow-xs space-y-3">
        {!activeDestination && (
          <p role="note" className="text-xs font-bold text-tone-amber-100 leading-relaxed">
            {noSafePointMessage(higherGroundStatus)}
          </p>
        )}
        <GoogleMapsLink destination={activeDestination} onDark />
        {activeDestination && (
          <>
            <p className="text-xs font-bold text-fg">
              {t('Tujuan: {nama}, {alamat}', { nama: activeDestination.nama, alamat: activeDestination.alamat })}
            </p>
            <SafePointSource point={activeDestination} onDark />
          </>
        )}
      </div>

      {/* SUBVIEW 1: PETA EVAKUASI */}
      {activeSubTab === 'peta-evakuasi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Map Left Area (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-panel rounded-2xl border border-line overflow-hidden shadow-xs relative">
              {/* Map Search Bar */}
              {activeDestination && (
                <div className="p-3 border-b border-line flex items-center gap-3 bg-panel">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-fg-4" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('Cari titik evakuasi, bukit, atau sekolah...')}
                      className="w-full bg-panel-raised border border-line rounded-xl pl-10 pr-4 py-2 text-xs font-semibold text-fg focus:outline-hidden focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div className="hidden sm:flex items-center gap-2 text-xs text-fg-3 font-medium whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>{t('{length} Titik Aman Terdekat', { length: filteredSafePoints.length })}</span>
                  </div>
                </div>
              )}

              {/* Dynamic Interactive Real Leaflet Map */}
              <RealLeafletMap
                userLocation={userLocation}
                selectedSafePoint={activeDestination}
                safePoints={filteredSafePoints}
                onSelectSafePoint={handleSelectSafePoint}
                onUpdateUserLocation={onUpdateUserLocation}
                onMapClickLocation={handleMapClick}
                routeCoordinates={routeResult?.coordinates}
                isStreetRoute={routeResult?.isRealStreetRoute}
                earthquake={earthquake ?? undefined}
                showEpicenter={true}
                showRoute={true}
                showSafePoints={true}
                showElevationZones={true}
                heightClassName="h-[460px] sm:h-[520px]"
                allowFullscreen={true}
              />
            </div>

            <div className="text-[11px] text-fg-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-panel">
              <span className="flex items-center gap-1.5">
                <LocateFixed className="w-3.5 h-3.5 text-tone-red-300" />
                <span>{t('Tip: Klik atau geser pin merah pada peta untuk menyesuaikan lokasi awal Anda.')}</span>
              </span>
              {routeResult && (
                <span className={`font-semibold px-2 py-0.5 rounded-md border ${
                  routeResult.isRealStreetRoute
                    ? 'text-tone-emerald-200 bg-emerald-500/10 border-emerald-400/40'
                    : 'text-tone-amber-100 bg-amber-500/10 border-amber-400/50'
                }`}>
                  {routeResult.isRealStreetRoute ? t('Mengikuti jalan (OSRM)') : t('Garis perkiraan, bukan jalan')}
                </span>
              )}
            </div>
          </div>

          {/* Right Side Panel (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Card Lokasi Saya */}
            <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-fg-4">{t('Lokasi Anda Saat Ini')}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                  zone === 'low' ? 'bg-red-500/20 text-tone-red-200' : zone === 'high' ? 'bg-emerald-500/20 text-tone-emerald-100' : 'bg-panel-raised text-fg-2'
                }`}>
                  {zone === 'low' ? t('Zona Berisiko Pesisir') : zone === 'high' ? t('Di atas 40 m') : t('Elevasi belum terbaca')}
                </span>
              </div>

              <div>
                <h3 className="font-extrabold text-fg text-base">{t(userLocation.nama)}</h3>
                <p className="text-xs text-fg-3 mt-0.5 font-medium">
                  {t('Koordinat: {v}, {v2}', { v: userLocation.lat.toFixed(4), v2: userLocation.lng.toFixed(4) })}
                </p>
              </div>

              <div className={`grid gap-3 pt-1 ${activeDestination ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                  <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Elevasi')}</span>
                  <div className="text-xl font-black text-fg mt-0.5">{t('{myMetres} mdpl', { myMetres })}</div>
                  <span className={`text-[10px] font-semibold ${zone === 'low' ? 'text-tone-red-200' : zone === 'high' ? 'text-tone-emerald-200' : 'text-fg-3'}`}>
                    {zone === 'low' ? t('Di bawah 40m') : zone === 'high' ? t('Di atas 40m') : t('Belum diketahui')}
                  </span>
                </div>
                {activeDestination && (
                  <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                    <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Ke Titik Aman')}</span>
                    <div className="text-xl font-black text-fg mt-0.5">{effectiveDistanceKm} km</div>
                    <span className="text-[10px] font-semibold text-tone-emerald-300">{t('± {effectiveDurationMinutes} menit', { effectiveDurationMinutes })}</span>
                  </div>
                )}
              </div>

              {/* Red Warning Banner */}
              {zone !== 'high' ? (
                <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-400/40 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-tone-red-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-tone-red-100 leading-relaxed font-medium">
                    {zone === 'low'
                      ? t('Anda berada di bawah ketinggian aman 40 mdpl. Saat ada peringatan tsunami, segera naik ke tempat tinggi.')
                      : t('Ketinggian Anda belum diketahui. Jika di pesisir dan gempa terasa kuat atau lama, anggap Anda berisiko dan naik.')}
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-tone-emerald-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-tone-emerald-100 leading-relaxed font-medium">
                    {t('Elevasi Anda saat ini ({myMetres} mdpl) di atas ambang 40 mdpl.', { myMetres })}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {activeDestination && (
                  <button
                    id="btn-open-route-tab"
                    onClick={() => setActiveSubTab('rute-aman')}
                    className="w-full py-3 px-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/20 transition-all cursor-pointer"
                  >
                    <Compass className="w-4 h-4" />
                    <span>{t('Petunjuk Arah Rute Menuju {nama}', { nama: activeDestination.nama })}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                {onUseRealGps && (
                  <button
                    onClick={onUseRealGps}
                    className="w-full py-2 px-3 rounded-xl bg-panel-raised hover:bg-ink text-fg-2 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-tone-blue-300" />
                    <span>{t('Gunakan Sensor GPS Asli')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Card Titik Aman Terdekat (Adjusted dynamically) */}
            {activeDestination && <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-fg">{t('Titik Aman Terdekat')}</h4>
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
                          ? 'border-emerald-500 bg-emerald-500/10 shadow-xs ring-1 ring-emerald-400'
                          : 'border-line hover:border-line hover:bg-panel-raised'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-fg">{sp.nama}</span>
                            {pointElevationShort(sp) && (
                              <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-tone-emerald-100 font-extrabold text-[10px]">
                                {pointElevationShort(sp)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-fg-3 mt-0.5 truncate max-w-[190px]">{sp.alamat}</p>
                          <div className="text-[10px] text-fg-3 font-bold mt-1">
                            {t('{jarakKm} km • ± {waktuMenit} menit', { jarakKm: sp.jarakKm, waktuMenit: sp.waktuMenit })}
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
                              : 'bg-panel-raised hover:bg-emerald-600 hover:text-white text-fg-2'
                          }`}
                        >
                          {t('Rute')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>}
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
              <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-fg-4">{t('Elevasi Lokasi Anda')}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        zone === 'low' ? 'bg-red-500/20 text-tone-red-200' : zone === 'high' ? 'bg-emerald-500/20 text-tone-emerald-100' : 'bg-panel-raised text-fg-2'
                      }`}>
                        {zone === 'low' ? t('Zona Berisiko Limpasan') : zone === 'high' ? t('Di atas 40 m') : t('Belum terbaca')}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-black text-fg tracking-tight">{myMetres}</span>
                      <span className="text-lg font-bold text-fg-4">{t('mdpl')}</span>
                      <span className="text-xs font-semibold text-fg-3 ml-2">
                        ({t(userLocation.nama)})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-fg-3 bg-panel-raised px-3 py-2 rounded-xl border border-line">
                    <MapPin className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{t('Lat: {v}, Long: {v2}', { v: userLocation.lat.toFixed(4), v2: userLocation.lng.toFixed(4) })}</span>
                  </div>
                </div>

                {/* Warning Callout */}
                <div className={`mt-5 p-4 rounded-2xl border flex items-start gap-3 ${
                  zone === 'high' ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-red-500/10 border-red-400/40'
                }`}>
                  {zone === 'high' ? (
                    <ShieldCheck className="w-5 h-5 text-tone-emerald-300 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-tone-red-300 shrink-0 mt-0.5" />
                  )}
                  <p className={`text-xs leading-relaxed font-medium ${zone === 'high' ? 'text-tone-emerald-100' : 'text-tone-red-100'}`}>
                    {zone === 'unknown'
                      ? t('Ketinggian lokasi Anda belum diketahui, jadi belum bisa dinilai aman atau tidak.')
                      : zone === 'low'
                      ? t('Ketinggian lokasi Anda ({myMetres} mdpl) di bawah ambang 40 mdpl.', { myMetres })
                      : t('Ketinggian lokasi Anda ({myMetres} mdpl) di atas ambang 40 mdpl. Tetap waspada terhadap gempa susulan.', { myMetres })}
                  </p>
                </div>

                {/* Diagram Penampang Elevasi & Bahaya Gelombang, dihitung nyata dari data lokasi & gempa aktif */}
                <div className="mt-6 pt-4 border-t border-line">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-extrabold text-sm text-fg">{t('Diagram Penampang Elevasi & Bahaya Gelombang')}</h4>
                    {activeDestination && (
                      <span className="text-[11px] font-bold text-fg-3">
                        {t('Target: {nama}', { nama: activeDestination.nama })}
                        {pointElevationShort(activeDestination) && ` (${pointElevationShort(activeDestination)})`}
                      </span>
                    )}
                  </div>
                  {zone === 'unknown' ? (
                    <p className="p-4 rounded-2xl bg-panel-raised border border-line text-xs text-fg-3">
                      {t('Diagram butuh ketinggian lokasi Anda. Aktifkan GPS atau pilih lokasi lain.')}
                    </p>
                  ) : (
                    <ElevationHazardDiagram
                      userLocation={userLocation}
                      destination={activeDestination}
                      earthquake={earthquake}
                    />
                  )}
                </div>
              </div>

              {activeDestination && <>
              {/* 3 Metric Cards Under Gauge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-panel border border-line shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-fg-4">{t('Jarak ke Titik Aman')}</span>
                  <div className="text-3xl font-black text-fg mt-1">{effectiveDistanceKm} km</div>
                  <span className="text-xs text-fg-3 mt-0.5 block">{t('Disesuaikan dari koordinat Anda')}</span>
                </div>
                <div className="p-5 rounded-2xl bg-panel border border-line shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-fg-4">{t('Estimasi Waktu')}</span>
                  <div className="text-3xl font-black text-fg mt-1">{t('± {effectiveDurationMinutes} mnt', { effectiveDurationMinutes })}</div>
                  <span className="text-xs text-fg-3 mt-0.5 block">
                    {travelMode === 'bike' ? t('Mode Sepeda Motor') : t('Jalan Kaki / Lari Darurat')}
                  </span>
                </div>
                <div className="p-5 rounded-2xl bg-panel border border-line shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-fg-4">{t('Kenaikan Elevasi')}</span>
                  <div className="text-3xl font-black text-tone-emerald-200 mt-1">{climb} m</div>
                  <span className="text-xs text-fg-3 mt-0.5 block">
                    {activeDestination.elevasi === null
                      ? t('Elevasi titik tujuan tidak tercantum di sumber')
                      : t('{myMetres}m ke {elevasi}m', { myMetres, elevasi: activeDestination.elevasi })}
                  </span>
                </div>
              </div>
              </>}
            </div>

            {/* Right Educational & Points (4 cols) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Educational Card */}
              <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-tone-blue-300 flex items-center justify-center">
                    <Info className="w-4 h-4" />
                  </div>
                  <h4 className="font-extrabold text-sm text-fg">{t('Kenapa Minimal 40 mdpl?')}</h4>
                </div>

                <p className="text-xs text-fg-3 leading-relaxed">
                  {t('Berdasarkan pemodelan tsunami BMKG dan ITB, limpasan air laut di kawasan pesisir dapat melipatgandakan tinggi gelombang:')}
                </p>

                <ul className="space-y-2 text-xs text-fg-3">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0 mt-0.5" />
                    <span>{t('Tinggi rayapan gelombang (run-up) dapat mencapai 2x lipat ketinggian di laut lepas.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0 mt-0.5" />
                    <span>{t('Ketinggian ≥ 40 meter memberikan margin keselamatan dari gelombang susulan.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0 mt-0.5" />
                    <span>{t('Menjauh dari muara sungai yang rawan menjadi lorong laju air tsunami.')}</span>
                  </li>
                </ul>

                {activeDestination && (
                  <div className="pt-2">
                    <button
                      onClick={() => setActiveSubTab('rute-aman')}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{t('Buka Rute ke {nama}', { nama: activeDestination.nama })}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Titik Alternatif */}
              {allSafePoints.length > 1 && <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
                <h4 className="font-extrabold text-sm text-fg">{t('Pilihan Titik Ketinggian Lain')}</h4>
                <div className="space-y-2">
                  {allSafePoints.slice(1).map((sp) => (
                    <div key={sp.id} className="p-3 rounded-2xl border border-line bg-panel-raised flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-fg">{sp.nama}</div>
                        <div className="text-[11px] text-fg-3">
                          {pointElevation(sp) ? `${pointElevation(sp)} • ` : ''}{sp.jarakKm} km
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          handleSelectSafePoint(sp);
                          setActiveSubTab('rute-aman');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-panel border border-line text-xs font-bold text-fg-2 hover:bg-panel-raised cursor-pointer"
                      >
                        {t('Pilih')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: RUTE KE TITIK AMAN */}
      {activeSubTab === 'rute-aman' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Route Overview & Steps (7 cols) */}
          {activeDestination && <div className="lg:col-span-7 space-y-5">
            {/* Header info banner */}
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-4">{t('Rute Evakuasi Aktif')}</span>
                  <h3 className="text-xl font-extrabold text-fg mt-0.5">
                    {t('Menuju {nama}', { nama: activeDestination.nama })}
                    {pointElevation(activeDestination) && ` (${pointElevation(activeDestination)})`}
                  </h3>
                  <p className="text-xs text-fg-3 mt-0.5">
                    {t('Titik awal:')}{' '} <strong className="text-fg-2">{t(userLocation.nama)}</strong> {' '}{t('({myMetres} mdpl)', { myMetres })}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Mode transport toggle */}
                  <div className="flex p-1 rounded-xl bg-panel-raised text-xs font-bold">
                    <button
                      onClick={() => setTravelMode('foot')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        travelMode === 'foot' ? 'bg-panel text-fg shadow-xs' : 'text-fg-3'
                      }`}
                      title={t('Jalan Kaki / Lari Evakuasi')}
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      <span>{t('Jalan/Lari')}</span>
                    </button>
                    <button
                      onClick={() => setTravelMode('bike')}
                      className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                        travelMode === 'bike' ? 'bg-panel text-fg shadow-xs' : 'text-fg-3'
                      }`}
                      title={t('Sepeda Motor')}
                    >
                      <Bike className="w-3.5 h-3.5" />
                      <span>{t('Motor')}</span>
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
                    <span>{isNavigating ? t('Navigasi Berjalan') : t('Mulai Navigasi')}</span>
                  </button>
                </div>
              </div>

              {/* 4 Metric Summary Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                  <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Jarak')}</span>
                  <div className="text-base font-black text-fg mt-0.5">{effectiveDistanceKm} km</div>
                </div>
                <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                  <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Estimasi Waktu')}</span>
                  <div className="text-base font-black text-fg mt-0.5">{t('± {effectiveDurationMinutes} mnt', { effectiveDurationMinutes })}</div>
                </div>
                <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                  <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Elevasi Target')}</span>
                  <div className="text-base font-black text-tone-emerald-300 mt-0.5">
                    {pointElevation(activeDestination) ?? t('Tidak tercantum')}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-panel-raised border border-line">
                  <span className="text-[10px] font-bold text-fg-4 uppercase">{t('Kenaikan')}</span>
                  <div className="text-base font-black text-fg mt-0.5">{climb} m</div>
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
                  isStreetRoute={routeResult?.isRealStreetRoute}
                  earthquake={earthquake ?? undefined}
                  showEpicenter={false}
                  showRoute={true}
                  showSafePoints={true}
                  showElevationZones={true}
                  heightClassName="h-64 sm:h-72"
                  allowFullscreen={false}
                />
              </div>

              {/* Travel mode note */}
              <div className="flex items-center gap-3 text-xs text-fg-3 bg-amber-500/10 p-3 rounded-xl border border-amber-400/40">
                <Footprints className="w-4 h-4 text-tone-amber-200 shrink-0" />
                <span>
                  <strong>{t('Rekomendasi Evakuasi Cepat:')}</strong> {' '}{t('Berjalan cepat atau lari menjauhi pantai. Bila menggunakan motor, utamakan keselamatan dan waspadai puing atau rekahan jalan akibat gempa.')}
                </span>
              </div>
            </div>

            {/* Dynamic Turn by Turn steps list */}
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-sm text-fg">{t('Petunjuk Arah Jalur Evakuasi')}</h4>
                  <p className="text-[11px] text-fg-3">
                    {routeResult?.isRealStreetRoute
                      ? t('Mengikuti jalan menurut OpenStreetMap. Kondisi jalan setelah gempa tidak diketahui.')
                      : routeResult
                      ? t('Garis perkiraan, bukan jalan')
                      : t('Dari lokasi Anda ke titik tujuan')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isLoadingRoute && (
                    <span className="flex items-center gap-1 text-[11px] text-fg-4">
                      <RefreshCw className="w-3 h-3 animate-spin" /> {' '}{t('Menghitung rute...')}
                    </span>
                  )}
                  <span className="text-xs text-fg-3 font-bold">{t('{length} Langkah', { length: instructions.length })}</span>
                </div>
              </div>

              <div className="space-y-3 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-ink">
                {instructions.map((inst) => {
                  const isCurrent = isNavigating && activeStep === inst.step;
                  return (
                    <div
                      key={inst.step}
                      onClick={() => setActiveStep(inst.step)}
                      className={`relative flex items-start gap-4 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-400'
                          : 'border-line bg-panel hover:bg-panel-raised'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 z-10 ${
                        isCurrent
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'bg-panel-raised text-fg-2'
                      }`}>
                        {inst.step}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="font-extrabold text-xs text-fg">{inst.judul}</h5>
                          <span className="text-[11px] font-bold text-fg-4">{inst.jarak}</span>
                        </div>
                        <p className="text-xs text-fg-3 mt-1 leading-relaxed">{inst.deskripsi}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Navigation Controls when active */}
              {isNavigating && (
                <div className="pt-3 border-t border-line flex items-center justify-between">
                  <button
                    disabled={activeStep <= 1}
                    onClick={() => setActiveStep((s) => s - 1)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold text-fg-3 disabled:opacity-40 cursor-pointer"
                  >
                    {t('Langkah Sebelumnya')}
                  </button>
                  <span className="text-xs font-bold text-tone-emerald-200">
                    {t('Langkah {activeStep} dari {length}', { activeStep, length: instructions.length })}
                  </span>
                  <button
                    disabled={activeStep >= instructions.length}
                    onClick={() => setActiveStep((s) => s + 1)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    {t('Langkah Berikutnya')}
                  </button>
                </div>
              )}
            </div>
          </div>}

          {/* Right Checklist & Safety Notes (5 cols) */}
          <div className={`space-y-4 ${activeDestination ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
            {/* Safety Checklist Card */}
            <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-fg font-extrabold text-sm">
                <ShieldCheck className="w-4 h-4 text-tone-emerald-300" />
                <span>{t('Perhatian Selama Perjalanan Evakuasi')}</span>
              </div>

              <div className="space-y-2 text-xs text-fg-3">
                <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-tone-emerald-300 shrink-0 mt-0.5" />
                  <span>{t('Waspada tiang listrik roboh, kabel terkelupas, atau retakan tanah akibat gempa.')}</span>
                </div>
                <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-tone-emerald-300 shrink-0 mt-0.5" />
                  <span>{t('Jangan menyeberangi jembatan atau gorong-gorong yang terlihat retak atau melengkung.')}</span>
                </div>
                <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-tone-emerald-300 shrink-0 mt-0.5" />
                  <span>{t('Prioritaskan membantu anak-anak, lansia, dan penyandang disabilitas di sekitar Anda.')}</span>
                </div>
                <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-tone-emerald-300 shrink-0 mt-0.5" />
                  <span>{t('Bila terjadi kemacetan total, segera tinggalkan kendaraan dan lanjutkan dengan berlari ke dataran tinggi.')}</span>
                </div>
              </div>
            </div>

            {/* Alternatif Titik Tujuan Disesuaikan */}
            {activeDestination && <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-fg">{t('Ganti Titik Aman Tujuan')}</h4>
                <span className="text-[11px] text-fg-4 font-medium">{t('Diurutkan dari terdekat')}</span>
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
                          ? 'border-emerald-500 bg-emerald-500/10 text-tone-emerald-100 font-bold ring-1 ring-emerald-400'
                          : 'border-line hover:bg-panel-raised text-fg-2'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold">{sp.nama}</div>
                        <div className="text-[10px] text-fg-3">
                          {pointElevation(sp) ? `${pointElevation(sp)} • ` : ''}{t('{jarakKm} km (± {waktuMenit} mnt)', { jarakKm: sp.jarakKm, waktuMenit: sp.waktuMenit })}
                        </div>
                      </div>
                      {isCurrent && (
                        <Check className="w-4 h-4 text-tone-emerald-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>}
          </div>
        </div>
      )}
    </div>
  );
};
