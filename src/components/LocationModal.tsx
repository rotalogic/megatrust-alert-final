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
import { UserLocation, SafePoint } from '../types';
import { 
  getRealDeviceLocation, 
  searchRealLocation, 
  lookupCoordinates,
  fetchElevation,
  REAL_INDONESIA_COASTAL_REGIONS
} from '../utils/geolocation';
import { getSafePointsForLocation } from '../utils/routeService';
import { elevationText, elevationZone, knownElevation } from '../utils/elevation';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocation: UserLocation;
  onSelectLocation: (loc: UserLocation, dynamicSafePoints?: SafePoint[]) => void;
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
    onSelectLocation(loc, getSafePointsForLocation(loc));
    setLoadingRegion('');
    onClose();
  };

  const handleDetectGPS = async () => {
    setIsDetecting(true);
    setGpsError('');
    setGpsSuccessMsg('');
    try {
      const result = await getRealDeviceLocation();
      setGpsSuccessMsg(`GPS Terhubung: ${result.location.nama} (${elevationText(result.location)})`);
      setTimeout(() => {
        onSelectLocation(result.location, result.dynamicSafePoints);
        setIsDetecting(false);
        onClose();
      }, 600);
    } catch (err: unknown) {
      setIsDetecting(false);
      const msg = err instanceof Error ? err.message : 'Izin lokasi tidak diberikan atau GPS belum aktif.';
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
        setSearchError('Wilayah tidak ditemukan. Coba masukkan nama kota atau pantai di Indonesia.');
      }
      setSearchResults(results);
    } catch {
      setSearchError('Gagal menghubungi server pencarian geocoding.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (loc: UserLocation) => {
    const dynamicSafePoints = getSafePointsForLocation(loc);
    onSelectLocation(loc, dynamicSafePoints);
    onClose();
  };

  const handleApplyCoordinates = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoordError('');
    const lat = parseFloat(latInput);
    const lng = parseFloat(lngInput);

    if (isNaN(lat) || isNaN(lng)) {
      setCoordError('Format koordinat tidak valid.');
      return;
    }

    if (lat < -15 || lat > 10 || lng < 94 || lng > 142) {
      setCoordError('Koordinat di luar jangkauan wilayah Indonesia (-15° s.d 10° LS, 94° s.d 142° BT).');
      return;
    }

    setIsLookingUpCoords(true);
    try {
      const resolvedLoc = await lookupCoordinates(lat, lng);
      const dynamicSafePoints = getSafePointsForLocation(resolvedLoc);
      onSelectLocation(resolvedLoc, dynamicSafePoints);
      onClose();
    } catch {
      setCoordError('Gagal memverifikasi elevasi koordinat.');
    } finally {
      setIsLookingUpCoords(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">Lokasi Pemantauan Riil 100%</h3>
              <p className="text-[11px] text-slate-500">Koordinat GPS aktual, sensor perangkat, &amp; data elevasi satelit</p>
            </div>
          </div>
          <button
            id="btn-close-location-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
          <button
            type="button"
            onClick={() => setActiveTab('gps')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'gps'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>GPS Sensor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'search'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Cari Wilayah</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coords')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'coords'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Koordinat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coastal')}
            className={`py-3 px-1 text-center border-b-2 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
              activeTab === 'coastal'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Pesisir Riil</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Tab 1: Real GPS Device Sensor */}
          {activeTab === 'gps' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200/90 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-blue-600" />
                    <span className="font-extrabold text-xs text-blue-950">Sensor GPS Perangkat Anda</span>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-600 text-white">
                    100% Real
                  </span>
                </div>

                <p className="text-[11px] text-blue-900 leading-relaxed">
                  Menghubungkan langsung ke chip GPS ponsel atau browser komputer Anda. Sistem akan menghitung elevasi tanah asli (mdpl) via satelit topografi dan rute evakuasi terdekat dari titik berdiri Anda saat ini.
                </p>

                <button
                  id="btn-detect-gps-now"
                  type="button"
                  onClick={handleDetectGPS}
                  disabled={isDetecting}
                  className="w-full py-3 px-4 rounded-xl font-black text-xs bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-75"
                >
                  <Navigation className={`w-4 h-4 ${isDetecting ? 'animate-spin' : ''}`} />
                  <span>{isDetecting ? 'Membaca Koordinat Sensor GPS...' : 'Gunakan Posisi GPS Asli Saya'}</span>
                </button>
              </div>

              {gpsSuccessMsg && (
                <div className="text-xs text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200 font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{gpsSuccessMsg}</span>
                </div>
              )}

              {gpsError && (
                <div className="text-[11px] text-red-800 bg-red-50 p-3 rounded-xl border border-red-200 leading-snug flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Akses GPS Gagal:</div>
                    <div>{gpsError} Anda dapat memilih tab &quot;Cari Wilayah&quot; atau &quot;Koordinat&quot; di atas untuk menentukan posisi riil Anda.</div>
                  </div>
                </div>
              )}

              {/* Current Active Location Overview */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Posisi Terpasang Saat Ini:
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-xs text-slate-900">{currentLocation.nama}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {currentLocation.lat.toFixed(4)}°, {currentLocation.lng.toFixed(4)}° • Elevasi: {knownElevation(currentLocation) ?? '?'} mdpl
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                    elevationZone(currentLocation) === 'low'
                      ? 'bg-red-100 text-red-700'
                      : elevationZone(currentLocation) === 'high'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}>
                    {{ low: 'Di bawah 40 mdpl', high: 'Di atas 40 mdpl', unknown: 'Elevasi belum diketahui' }[elevationZone(currentLocation)]}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Real Place Search (Geocoding) */}
          {activeTab === 'search' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Ketik nama kota, kabupaten, kecamatan, pantai, atau jalan di Indonesia untuk mencari koordinat riil:
              </p>

              <form onSubmit={handleExecuteSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Contoh: Pantai Kuta, Padang, Cilacap, Pelabuhan Ratu..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Cari</span>
                </button>
              </form>

              {searchError && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl">
                  {searchError}
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Hasil Pencarian Geografis Riil:
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {searchResults.map((res, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSelectSearchResult(res)}
                        className="w-full p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-left transition-all flex items-center justify-between cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-slate-900">{res.nama}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {res.lat.toFixed(4)}°, {res.lng.toFixed(4)}° • Elevasi: {knownElevation(res) ?? '?'} mdpl
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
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
              <p className="text-xs text-slate-600">
                Masukkan titik koordinat Latitude dan Longitude presisi untuk menghitung topografi dan peta evakuasi:
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Latitude (LS/LU)</label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="-6.2088"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Contoh: -8.4971</span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Longitude (BT)</label>
                  <input
                    type="number"
                    step="0.000001"
                    placeholder="106.8456"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Contoh: 116.0375</span>
                </div>
              </div>

              {coordError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
                  {coordError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLookingUpCoords}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLookingUpCoords ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengambil Data Elevasi Satelit...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Verifikasi &amp; Terapkan Koordinat Riil</span>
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
                  Zona Pesisir Megathrust Riil Indonesia:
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
                          ? 'border-blue-500 bg-blue-50/70 text-blue-900 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-900">{loc.nama}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {loadingRegion === loc.nama
                              ? 'Mengambil elevasi...'
                              : `${loc.lat.toFixed(4)}°, ${loc.lng.toFixed(4)}°`}
                          </div>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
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
