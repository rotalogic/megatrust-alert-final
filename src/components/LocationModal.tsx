import React, { useState } from 'react';
import { 
  MapPin, 
  Navigation, 
  Check, 
  X, 
  Crosshair, 
  Search, 
  Loader2, 
  Compass, 
  Layers,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { UserLocation } from '../types';
import { 
  getRealDeviceLocation, 
  searchRealLocation, 
  lookupCoordinates,
  fetchElevation,
  REAL_INDONESIA_COASTAL_REGIONS
} from '../utils/geolocation';
import { elevationText, elevationZone, knownElevation } from '../utils/elevation';
import { t } from '../i18n';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocation: UserLocation;
  onSelectLocation: (loc: UserLocation) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  onClose,
  currentLocation,
  onSelectLocation,
}) => {
  const [activeTab, setActiveTab] = useState<'gps' | 'search' | 'coords' | 'coastal'>('gps');
  
  // GPS State
  const [isDetecting, setIsDetecting] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [gpsSuccessMsg, setGpsSuccessMsg] = useState('');

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<UserLocation[]>([]);
  const [searchError, setSearchError] = useState('');

  // Coordinate Input State
  const [latInput, setLatInput] = useState(currentLocation.lat.toString());
  const [lngInput, setLngInput] = useState(currentLocation.lng.toString());
  const [isLookingUpCoords, setIsLookingUpCoords] = useState(false);
  const [coordError, setCoordError] = useState('');

  const [loadingRegion, setLoadingRegion] = useState('');

  if (!isOpen) return null;

  const handleSelectRegion = async (region: UserLocation) => {
    setLoadingRegion(region.nama);
    const terrain = await fetchElevation(region.lat, region.lng);
    const loc = { ...region, elevasi: terrain ?? 0, elevationUnknown: terrain === null };
    onSelectLocation(loc);
    setLoadingRegion('');
    onClose();
  };

  const handleDetectGPS = async () => {
    setIsDetecting(true);
    setGpsError('');
    setGpsSuccessMsg('');
    try {
      const result = await getRealDeviceLocation();
      setGpsSuccessMsg(t('GPS Terhubung: {nama} ({elevationText})', { nama: result.location.nama, elevationText: elevationText(result.location) }));
      setTimeout(() => {
        onSelectLocation(result.location);
        setIsDetecting(false);
        onClose();
      }, 600);
    } catch (err: unknown) {
      setIsDetecting(false);
      const msg = err instanceof Error ? err.message : t('Izin lokasi tidak diberikan atau GPS belum aktif.');
      setGpsError(msg);
    }
  };

  const handleExecuteSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery || searchQuery.trim().length < 2) return;

    setIsSearching(true);
    setSearchError('');
    try {
      const results = await searchRealLocation(searchQuery);
      if (results.length === 0) {
        setSearchError(t('Wilayah tidak ditemukan. Coba masukkan nama kota atau pantai di Indonesia.'));
      }
      setSearchResults(results);
    } catch {
      setSearchError(t('Gagal menghubungi server pencarian geocoding.'));
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (loc: UserLocation) => {
    onSelectLocation(loc);
    onClose();
  };

  const handleApplyCoordinates = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoordError('');
    const lat = parseFloat(latInput);
    const lng = parseFloat(lngInput);

    if (isNaN(lat) || isNaN(lng)) {
      setCoordError(t('Format koordinat tidak valid.'));
      return;
    }

    if (lat < -15 || lat > 10 || lng < 94 || lng > 142) {
      setCoordError(t('Koordinat di luar jangkauan wilayah Indonesia (-15° s.d 10° LS, 94° s.d 142° BT).'));
      return;
    }

    setIsLookingUpCoords(true);
    try {
      const resolvedLoc = await lookupCoordinates(lat, lng);
      onSelectLocation(resolvedLoc);
      onClose();
    } catch {
      setCoordError(t('Gagal memverifikasi elevasi koordinat.'));
    } finally {
      setIsLookingUpCoords(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-panel rounded-2xl shadow-2xl border border-line overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-500/20 text-red-300 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-sm">{t('Lokasi Pemantauan Riil 100%')}</h3>
              <p className="text-[11px] text-slate-300">{t('Koordinat GPS aktual, sensor perangkat, & data elevasi satelit')}</p>
            </div>
          </div>
          <button
            id="btn-close-location-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-300 hover:bg-panel-raised transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 border-b border-line bg-panel-raised text-xs font-bold text-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('gps')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'gps'
                ? 'border-blue-600 text-blue-300 bg-panel'
                : 'border-transparent hover:text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{t('GPS Sensor')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'search'
                ? 'border-blue-600 text-blue-300 bg-panel'
                : 'border-transparent hover:text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{t('Cari Wilayah')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coords')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'coords'
                ? 'border-blue-600 text-blue-300 bg-panel'
                : 'border-transparent hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{t('Koordinat')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coastal')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'coastal'
                ? 'border-blue-600 text-blue-300 bg-panel'
                : 'border-transparent hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t('Pesisir Riil')}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Tab 1: Real GPS Device Sensor */}
          {activeTab === 'gps' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-400/40 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-blue-300" />
                    <span className="font-extrabold text-xs text-blue-100">{t('Sensor GPS Perangkat Anda')}</span>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-600 text-white">
                    {t('100% Real')}
                  </span>
                </div>

                <p className="text-[11px] text-blue-100 leading-relaxed">
                  {t('Menghubungkan langsung ke chip GPS ponsel atau browser komputer Anda. Sistem akan menghitung elevasi tanah asli (mdpl) via satelit topografi di titik berdiri Anda saat ini.')}
                </p>

                <button
                  id="btn-detect-gps-now"
                  type="button"
                  onClick={handleDetectGPS}
                  disabled={isDetecting}
                  className="w-full py-3 px-4 rounded-xl font-black text-xs bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-75"
                >
                  <Navigation className={`w-4 h-4 ${isDetecting ? 'animate-spin' : ''}`} />
                  <span>{isDetecting ? t('Membaca Koordinat Sensor GPS...') : t('Gunakan Posisi GPS Asli Saya')}</span>
                </button>
              </div>

              {gpsSuccessMsg && (
                <div className="text-xs text-emerald-100 bg-emerald-500/10 p-3 rounded-xl border border-emerald-400/40 font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>{gpsSuccessMsg}</span>
                </div>
              )}

              {gpsError && (
                <div className="text-[11px] text-red-100 bg-red-500/10 p-3 rounded-xl border border-red-400/40 leading-snug flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">{t('Akses GPS Gagal:')}</div>
                    <div>{t('{gpsError} Anda dapat memilih tab "Cari Wilayah" atau "Koordinat" di atas untuk menentukan posisi riil Anda.', { gpsError })}</div>
                  </div>
                </div>
              )}

              {/* Current Active Location Overview */}
              <div className="p-3.5 rounded-xl border border-line bg-panel-raised space-y-1.5">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  {t('Posisi Terpasang Saat Ini:')}
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-xs text-white">{t(currentLocation.nama)}</div>
                    <div className="text-[11px] text-slate-300 font-mono">
                      {t('{v}°, {v2}° • Elevasi:', { v: currentLocation.lat.toFixed(4), v2: currentLocation.lng.toFixed(4) })}{' '} {knownElevation(currentLocation) ?? '?'} {' '}{t('mdpl')}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                    elevationZone(currentLocation) === 'low'
                      ? 'bg-red-500/20 text-red-200'
                      : elevationZone(currentLocation) === 'high'
                      ? 'bg-emerald-500/20 text-emerald-100'
                      : 'bg-ink text-slate-200'
                  }`}>
                    {{ low: t('Di bawah 40 mdpl'), high: t('Di atas 40 mdpl'), unknown: t('Elevasi belum diketahui') }[elevationZone(currentLocation)]}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Real Place Search (Geocoding) */}
          {activeTab === 'search' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                {t('Ketik nama kota, kabupaten, kecamatan, pantai, atau jalan di Indonesia untuk mencari koordinat riil:')}
              </p>

              <form onSubmit={handleExecuteSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder={t('Contoh: Pantai Kuta, Padang, Cilacap, Pelabuhan Ratu...')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>{t('Cari')}</span>
                </button>
              </form>

              {searchError && (
                <div className="p-2.5 bg-amber-500/10 border border-amber-400/40 text-amber-100 text-xs rounded-xl">
                  {searchError}
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {t('Hasil Pencarian Geografis Riil:')}
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {searchResults.map((res, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSelectSearchResult(res)}
                        className="w-full p-3 rounded-xl border border-line hover:border-blue-400 hover:bg-blue-500/10 text-left transition-all flex items-center justify-between cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-white">{res.nama}</div>
                          <div className="text-[10px] text-slate-300 font-mono">
                            {t('{v}°, {v2}° • Elevasi:', { v: res.lat.toFixed(4), v2: res.lng.toFixed(4) })}{' '} {knownElevation(res) ?? '?'} {' '}{t('mdpl')}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-blue-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Precise Coordinate Input */}
          {activeTab === 'coords' && (
            <form onSubmit={handleApplyCoordinates} className="space-y-3.5">
              <p className="text-xs text-slate-300">
                {t('Masukkan titik koordinat Latitude dan Longitude presisi untuk menghitung topografi dan peta evakuasi:')}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200">{t('Latitude (LS/LU)')}</label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="-6.2088"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full p-2.5 text-xs font-mono border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400">{t('Contoh: -8.4971')}</span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200">{t('Longitude (BT)')}</label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="106.8456"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    className="w-full p-2.5 text-xs font-mono border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400">{t('Contoh: 116.0375')}</span>
                </div>
              </div>

              {coordError && (
                <div className="p-2.5 bg-red-500/10 border border-red-400/40 text-red-200 text-xs rounded-xl">
                  {coordError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLookingUpCoords}
                className="w-full py-2.5 bg-ink hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLookingUpCoords ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('Mengambil Data Elevasi Satelit...')}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('Verifikasi & Terapkan Koordinat Riil')}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Tab 4: Real Indonesia Coastal Monitoring Regions */}
          {activeTab === 'coastal' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {t('Zona Pesisir Megathrust Riil Indonesia:')}
                </span>
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {REAL_INDONESIA_COASTAL_REGIONS.map((loc, idx) => {
                  const isSelected = currentLocation.nama === loc.nama;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectRegion(loc)}
                      disabled={loadingRegion !== ''}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 bg-blue-500/10 text-blue-100 shadow-xs'
                          : 'border-line hover:border-line hover:bg-panel-raised text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-white">{t(loc.nama)}</div>
                          <div className="text-[10px] text-slate-300 font-mono">
                            {loadingRegion === loc.nama
                              ? t('Mengambil elevasi...')
                              : `${loc.lat.toFixed(4)}°, ${loc.lng.toFixed(4)}°`}
                          </div>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
