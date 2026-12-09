import React, { useState } from 'react';
import { 
  AlertTriangle, 
  Volume2, 
  Share2, 
  MapPin, 
  ArrowUpRight, 
  ShieldCheck, 
  CheckCircle2, 
  ChevronRight, 
  Activity, 
  BellRing, 
  PhoneCall, 
  Maximize2,
  Compass,
  Radio,
  Layers,
  ZoomIn,
  ZoomOut,
  Navigation,
  Crosshair,
  Sparkles,
  Clock,
  RefreshCw,
  ExternalLink,
  Image as ImageIcon
} from 'lucide-react';
import { Earthquake, SafePoint, UserLocation, NavTab, SeismicNetworkStatus } from '../types';
import { RealLeafletMap } from '../components/RealLeafletMap';
import { calculateHaversineDistanceKm } from '../utils/realSeismicFeed';
import { elevationZone, knownElevation, SAFE_ELEVATION_M } from '../utils/elevation';
import { NO_SAFE_POINT_MESSAGE } from '../utils/routeService';
import { GoogleMapsLink } from '../components/GoogleMapsLink';
import { tsunamiStatement } from '../../shared/quake';

interface BerandaViewProps {
  /** Null until a real source answers. */
  earthquake: Earthquake | null;
  /** Present while a quake other than the latest one is on screen. */
  onClearSelection?: () => void;
  userLocation: UserLocation;
  safePoint?: SafePoint;
  onSelectTab: (tab: NavTab) => void;
  onPlayAlarm: () => void;
  isAlarmPlaying: boolean;
  onShareAlert: () => void;
  // Dead man's switch & SOS automation
  // Location & Seismic Automation
  safetyBanner: React.ReactNode;
  onOpenLocationModal: () => void;
  onUseRealGps: () => void;
  onSimulateIncomingAlert: (source: 'BMKG' | 'USGS') => void;
  autoAlarmEnabled: boolean;
  safePoints?: SafePoint[];
  onSelectSafePoint?: (point: SafePoint) => void;
  // Real seismic feeds integration
  earthquakes?: Earthquake[];
  networkStatuses?: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  onSyncRealFeeds?: () => void;
  isSyncingFeeds?: boolean;
  lastSyncedTime?: string;
  onSelectEarthquake?: (eq: Earthquake) => void;
}

export const BerandaView: React.FC<BerandaViewProps> = ({
  earthquake,
  onClearSelection,
  userLocation,
  safePoint,
  safePoints,
  onSelectSafePoint,
  onSelectTab,
  onPlayAlarm,
  isAlarmPlaying,
  onShareAlert,
  safetyBanner,
  onOpenLocationModal,
  onUseRealGps,
  onSimulateIncomingAlert,
  autoAlarmEnabled,
  earthquakes = [],
  networkStatuses,
  onSyncRealFeeds,
  isSyncingFeeds = false,
  onSelectEarthquake,
}) => {
  const [mapSubPreview, setMapSubPreview] = useState<'peta' | 'elevasi' | 'rute'>('peta');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [showShakemapModal, setShowShakemapModal] = useState(false);

  // No distance is shown from the placeholder position used before GPS answers.
  const distanceFromUser = (quake: Earthquake) =>
    userLocation.isPlaceholder
      ? null
      : calculateHaversineDistanceKm(userLocation.lat, userLocation.lng, quake.lat, quake.lng);

  const sources = Object.values(networkStatuses ?? {}) as SeismicNetworkStatus[];
  const connected = sources.filter((s) => s.online).length;
  const checked = sources.some((s) => s.lastSynced);
  const sourceLabel = (s?: SeismicNetworkStatus) => (s?.online ? `${s.latencyMs}ms` : s?.lastSynced ? 'terputus' : 'memeriksa');

  const myElevation = knownElevation(userLocation);
  const zone = elevationZone(userLocation);

  const statement = earthquake ? tsunamiStatement(earthquake) : null;
  const tone = earthquake?.isDrill ? 'bg-amber-700' : earthquake?.potensiTsunami ? 'bg-red-600' : 'bg-slate-800';

  return (
    <div className="space-y-6">
      {/* DEAD MAN'S SWITCH 4-HOUR SAFETY CHECK-IN AUTOMATION BANNER */}
      {safetyBanner}

      {/* QUICK STATUS STRIP: REAL GPS & SEISMIC NETWORK AUTO-ALARM */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {/* Real GPS Quick Status */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              userLocation.isRealGps ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
            }`}>
              <Crosshair className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs text-slate-900">
                  {userLocation.isPlaceholder ? 'GPS Belum Terhubung' : userLocation.isRealGps ? 'Sensor GPS Riil Terhubung' : 'Titik Pantau Pilihan'}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  userLocation.isRealGps ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {myElevation === null ? '? mdpl' : `${myElevation} mdpl`}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate max-w-[210px] sm:max-w-[280px]">
                {userLocation.nama}
              </p>
            </div>
          </div>

          <button
            id="btn-beranda-use-gps"
            onClick={userLocation.isRealGps ? onOpenLocationModal : onUseRealGps}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs shrink-0 transition-all ${
              userLocation.isRealGps 
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
            }`}
          >
            {userLocation.isRealGps ? 'Ubah Lokasi' : 'Gunakan GPS Asli'}
          </button>
        </div>

        {/* Seismic Feed & Automatic Alarm Status */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-xs text-slate-900">Sumber Data Gempa</span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                <span className="flex items-center gap-1 font-semibold text-blue-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  BMKG {sourceLabel(networkStatuses?.BMKG)}
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  USGS {sourceLabel(networkStatuses?.USGS)}
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 font-semibold text-purple-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                  EMSC {sourceLabel(networkStatuses?.EMSC)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onSyncRealFeeds && (
              <button
                id="btn-beranda-sync-real-feeds"
                onClick={() => onSyncRealFeeds()}
                disabled={isSyncingFeeds}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Tarik data gempa asli terbaru dari sensor BMKG, USGS, dan EMSC"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFeeds ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isSyncingFeeds ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
              </button>
            )}

            <button
              id="btn-simulate-incoming-seismic-bmkg"
              onClick={() => onSimulateIncomingAlert('BMKG')}
              className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs shrink-0 transition-colors cursor-pointer"
              title="Uji respon darurat BMKG: membunyikan sirine dan menghitung rute evakuasi dari posisi riil Anda"
            >
              Uji Respon BMKG
            </button>
          </div>
        </div>
      </div>
      {/* 1. HERO EARTHQUAKE CARD */}
      {!earthquake && (
        <div role="status" className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-slate-900">
              {isSyncingFeeds || !checked ? 'Mengambil data gempa' : connected > 0 ? 'Sumber tersambung, belum ada gempa' : 'Data gempa tidak bisa diambil'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {isSyncingFeeds || !checked
                ? 'Menghubungi BMKG, USGS, dan EMSC.'
                : connected > 0
                ? 'Belum ada laporan gempa yang diterima dari sumber yang tersambung.'
                : 'BMKG, USGS, dan EMSC tidak bisa dihubungi. Periksa koneksi internet Anda.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {onSyncRealFeeds && (
              <button
                onClick={() => onSyncRealFeeds()}
                disabled={isSyncingFeeds}
                className="min-h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                Coba Lagi
              </button>
            )}
            <button onClick={onPlayAlarm} className="min-h-11 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer">
              {isAlarmPlaying ? 'Hentikan Alarm' : 'Putar Alarm Manual'}
            </button>
          </div>
        </div>
      )}

      {earthquake && statement && (
      <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-sm">
        <div className={`${tone} px-6 py-4 text-white`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="p-1.5 rounded-lg bg-white/20">
                <AlertTriangle className="w-5 h-5 text-white" />
              </span>
              <span className="font-extrabold text-sm sm:text-base tracking-wider uppercase">
                {earthquake.isDrill ? 'Simulasi latihan' : onClearSelection ? 'Gempa dipilih' : 'Gempa terkini'}
              </span>
              <span className="bg-white/20 text-white text-xs px-2.5 py-0.5 rounded-full font-bold">
                {earthquake.waktuRelatif}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium flex-wrap">
              <span>Sumber: {earthquake.sumber}</span>
              {onClearSelection && (
                <button onClick={onClearSelection} className="min-h-11 px-3 rounded-xl bg-white text-slate-900 font-bold cursor-pointer">
                  Kembali ke gempa terbaru
                </button>
              )}
            </div>
          </div>
          {checked && connected === 0 && !earthquake.isDrill && (
            <p role="status" className="mt-2 text-xs font-bold">
              Semua sumber terputus. Ini data tersimpan terakhir, bukan kondisi sekarang.
            </p>
          )}
        </div>

        {/* Card Body */}
        <div className="p-6 sm:p-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Magnitude & Location */}
            <div className="flex items-start sm:items-center gap-5">
              <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ${tone} text-white flex flex-col items-center justify-center shrink-0`}>
                <span className="text-[11px] font-bold uppercase tracking-widest">Magnitudo</span>
                <span className="text-3xl sm:text-4xl font-black tracking-tight">{earthquake.magnitudo}</span>
              </div>

              <div>
                <div className="text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                  Kedalaman {earthquake.kedalaman} • {earthquake.waktu}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
                  {earthquake.lokasi}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium flex items-center gap-2 flex-wrap">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>Koordinat: {earthquake.koordinat}</span>
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-bold text-slate-700">
                    {distanceFromUser(earthquake) === null
                      ? 'Jarak belum bisa dihitung'
                      : `Jarak dari Anda: ± ${distanceFromUser(earthquake)} km`}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-blue-700 font-semibold">{userLocation.nama}</span>
                </p>
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
              {earthquake.shakemapUrl && (
                <a
                  href={earthquake.shakemapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 px-3 py-3.5 rounded-2xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                  title="Lihat Shakemap BMKG Resmi"
                >
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  <span className="hidden sm:inline">Shakemap BMKG</span>
                </a>
              )}

              <button
                id="btn-play-alarm-hero"
                onClick={onPlayAlarm}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl font-black text-sm tracking-wide transition-all shadow-lg cursor-pointer ${
                  isAlarmPlaying
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/30 animate-pulse'
                    : 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/30'
                }`}
              >
                <Volume2 className="w-5 h-5" />
                <span>{isAlarmPlaying ? 'Hentikan Alarm' : 'Putar Alarm Sekarang'}</span>
              </button>

              <button
                id="btn-share-alert-hero"
                onClick={onShareAlert}
                className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl font-bold text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                title="Bagikan informasi darurat"
              >
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">Bagikan Info</span>
              </button>
            </div>
          </div>

          <div className={`mt-5 p-4 rounded-2xl border flex items-start gap-3 ${
            earthquake.potensiTsunami
              ? 'bg-red-50 border-red-200/80 text-red-950'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}>
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${earthquake.potensiTsunami ? 'text-red-600' : 'text-slate-500'}`} />
            <p className="text-xs sm:text-sm leading-relaxed">
              <span className={`font-extrabold ${earthquake.potensiTsunami ? 'text-red-700' : 'text-slate-800'}`}>
                {statement.title}:{' '}
              </span>
              <span className="font-medium">{statement.detail}</span>
            </p>
          </div>
        </div>
      </div>
      )}

      {/* 2. INTERACTIVE MAP PREVIEW CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {/* Subheader tabs */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="font-extrabold text-base text-slate-900">Peta Evakuasi & Ketinggian Darurat</h2>
            <p className="text-xs text-slate-500">
              {safePoint ? 'Visualisasi kontur elevasi dan rute ke titik aman' : 'Posisi Anda dan pusat gempa pada peta'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 rounded-xl bg-slate-200/80 text-xs font-bold">
              <button
                onClick={() => setMapSubPreview('peta')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  mapSubPreview === 'peta' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Peta Evakuasi
              </button>
              <button
                onClick={() => setMapSubPreview('elevasi')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  mapSubPreview === 'elevasi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Elevasi
              </button>
              <button
                onClick={() => setMapSubPreview('rute')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  mapSubPreview === 'rute' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rute Aman
              </button>
            </div>

            <button
              onClick={() => onSelectTab('peta')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-colors"
            >
              <span>Buka Peta Penuh</span>
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Map Canvas Graphic Container */}
        <div className="relative h-80 sm:h-96 w-full bg-slate-900 overflow-hidden select-none">
          {mapSubPreview !== 'peta' && !safePoint ? (
            <div className="w-full h-full flex items-center justify-center p-6 text-center">
              <p className="max-w-md text-sm font-bold leading-relaxed text-white">{NO_SAFE_POINT_MESSAGE}</p>
            </div>
          ) : mapSubPreview === 'elevasi' && safePoint ? (
            <div className="w-full h-full bg-slate-900 p-6 flex flex-col justify-between text-white relative">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-red-400 uppercase tracking-wider">Profil Elevasi Penyelamatan</div>
                  <h4 className="text-base font-extrabold text-white mt-0.5">Analisis Ketinggian Rute Evakuasi</h4>
                </div>
                <div className="px-3 py-1 rounded-xl bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-black">
                  Kenaikan: {myElevation === null ? 'belum diketahui' : `+${safePoint.elevasi - myElevation} m`}
                </div>
              </div>

              {/* Cross-section visual diagram */}
              <div className="relative h-36 w-full my-auto flex items-end">
                {/* SVG Slope Graphic */}
                <svg className="w-full h-full" viewBox="0 0 600 120" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="slopeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
                      <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.5" />
                    </linearGradient>
                  </defs>
                  {/* Danger zone water line */}
                  <rect x="0" y="80" width="160" height="40" fill="#0284c7" opacity="0.25" />
                  {/* Slope fill */}
                  <path d="M 0,110 Q 200,105 380,50 T 600,10 L 600,120 L 0,120 Z" fill="url(#slopeGrad)" />
                  {/* Slope line */}
                  <path d="M 0,110 Q 200,105 380,50 T 600,10" stroke="#10b981" strokeWidth="3" fill="none" />
                  
                  {/* 40m Safety Threshold Line */}
                  <line x1="0" y1="55" x2="600" y2="55" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.6" />
                  <text x="10" y="50" fill="#fbbf24" fontSize="10" fontWeight="bold">Batas Aman 40 mdpl</text>

                  {/* Start Point Dot */}
                  <circle cx="20" cy="110" r="6" fill="#ef4444" />
                  <text x="32" y="112" fill="#fca5a5" fontSize="11" fontWeight="bold">Anda ({myElevation === null ? '?' : `${myElevation}m`})</text>

                  {/* Target Point Dot */}
                  <circle cx="580" cy="10" r="7" fill="#10b981" />
                  <text x="440" y="24" fill="#a7f3d0" fontSize="11" fontWeight="bold">{safePoint.nama} (+{safePoint.elevasi}m)</text>
                </svg>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800 text-xs">
                <div className="bg-slate-800/80 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Posisi Sekarang</div>
                  <div className="font-black text-red-400 mt-0.5">{myElevation === null ? '? mdpl' : `${myElevation} mdpl`}</div>
                </div>
                <div className="bg-slate-800/80 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Target Ketinggian</div>
                  <div className="font-black text-emerald-400 mt-0.5">+{safePoint.elevasi} mdpl</div>
                </div>
                <div className="bg-slate-800/80 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Jarak Tempuh</div>
                  <div className="font-black text-slate-200 mt-0.5">{safePoint.jarakKm} km ({safePoint.waktuMenit} mnt)</div>
                </div>
              </div>
            </div>
          ) : (
            <RealLeafletMap
              userLocation={userLocation}
              selectedSafePoint={safePoint}
              safePoints={safePoints}
              onSelectSafePoint={onSelectSafePoint}
              earthquake={earthquake ?? undefined}
              showEpicenter={true}
              showRoute={mapSubPreview === 'rute'}
              showSafePoints={true}
              showElevationZones={true}
              heightClassName="h-80 sm:h-96"
              allowFullscreen={false}
            />
          )}
        </div>
      </div>

      {/* 2.5. REAL SEISMIC NETWORK FEED - LATEST RECORDED EARTHQUAKES */}
      {earthquakes && earthquakes.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-red-600 animate-pulse" />
                <h2 className="font-extrabold text-sm sm:text-base text-slate-900">
                  Gempa Terkini dari Jejaring Seismik Aktif (BMKG, USGS, EMSC)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih salah satu laporan gempa untuk ditinjau pada peta.
              </p>
            </div>

            <button
              onClick={() => onSelectTab('riwayat')}
              className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>Lihat Semua ({earthquakes.length})</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {earthquakes.slice(0, 4).map((eq) => {
              const isSelected = eq.id === earthquake?.id;
              const distKm = distanceFromUser(eq);
              const badgeClass =
                eq.sumber === 'BMKG'
                  ? 'bg-blue-100 text-blue-800'
                  : eq.sumber === 'USGS'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-purple-100 text-purple-800';

              return (
                <div
                  key={eq.id}
                  onClick={() => onSelectEarthquake && onSelectEarthquake(eq)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-red-50/70 border-red-300 ring-2 ring-red-500/20 shadow-xs'
                      : 'bg-slate-50/70 hover:bg-slate-100/80 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${badgeClass}`}>
                        {eq.sumber}
                      </span>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                        eq.magnitudo >= 7.0
                          ? 'bg-red-600 text-white'
                          : eq.magnitudo >= 6.0
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-700 text-white'
                      }`}>
                        M {eq.magnitudo}
                      </span>
                    </div>

                    <div className="font-bold text-xs text-slate-900 line-clamp-2 leading-snug">
                      {eq.lokasi}
                    </div>

                    <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{eq.waktuRelatif}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{distKm === null ? 'Jarak belum dihitung' : `Jarak: ±${distKm} km`}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                    <span className={`text-[10px] ${eq.potensiTsunami ? 'font-black text-red-700' : 'text-slate-600'}`}>
                      {tsunamiStatement(eq).title}
                    </span>

                    <span className="font-bold text-slate-700 group-hover:underline">
                      {isSelected ? 'Aktif Saat Ini' : 'Pilih'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. FOUR KEY METRIC CARDS - Exact match to screenshots */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Metric 1: Elevasi Saya */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Elevasi Saya</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                zone === 'low' ? 'bg-red-100 text-red-700' : zone === 'high' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
              }`}>
                {zone === 'low' ? 'Zona Berisiko' : zone === 'high' ? 'Di atas 40 m' : 'Belum terbaca'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-black text-slate-900 tracking-tight">{myElevation ?? '?'}</span>
              <span className="text-sm font-bold text-slate-500">mdpl</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              {myElevation === null
                ? 'Ketinggian belum bisa dipastikan. Jika Anda di pesisir dan gempa terasa kuat atau lama, langsung naik ke tempat tinggi.'
                : myElevation < SAFE_ELEVATION_M
                ? `Anda ${SAFE_ELEVATION_M - myElevation} m di bawah ambang aman 40 mdpl. Saat ada peringatan tsunami, segera naik.`
                : 'Anda di atas ambang 40 mdpl. Tetap waspada gempa susulan.'}
            </p>
          </div>

          {myElevation !== null && (
            <div className="mt-4 pt-3 border-t border-slate-100">
              <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                <span>{myElevation} m saat ini</span>
                <span>Minimal 40 m</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${zone === 'low' ? 'bg-red-500' : 'bg-emerald-600'}`}
                  style={{ width: `${Math.min(Math.max(myElevation, 0) / SAFE_ELEVATION_M, 1) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Metric 2: Titik Aman Terdekat */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Titik Aman Terdekat</span>
              {!userLocation.isPlaceholder && safePoint && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                  +{safePoint.elevasi} mdpl
                </span>
              )}
            </div>
            {userLocation.isPlaceholder ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Jarak belum bisa dihitung karena lokasi Anda belum terbaca.
              </p>
            ) : !safePoint ? (
              <p className="text-xs font-bold text-slate-800 leading-relaxed">{NO_SAFE_POINT_MESSAGE}</p>
            ) : (
              <>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-slate-900 tracking-tight">{safePoint.jarakKm}</span>
                  <span className="text-sm font-bold text-slate-500">km</span>
                </div>
                <div className="text-sm font-bold text-slate-800 mt-1">{safePoint.nama}</div>
                <p className="text-xs text-slate-600 mt-1">
                  Sekitar {safePoint.waktuMenit} menit jalan kaki, dihitung dari jarak garis lurus. Lewat jalan bisa lebih lama.
                </p>
              </>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
            <GoogleMapsLink destination={userLocation.isPlaceholder ? undefined : safePoint} />
            <button
              onClick={userLocation.isPlaceholder ? onUseRealGps : () => onSelectTab('peta')}
              className="w-full min-h-11 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{userLocation.isPlaceholder ? 'Gunakan GPS Asli' : safePoint ? 'Lihat Jalur di Peta' : 'Buka Peta'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Metric 3: Panduan Singkat */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Panduan Singkat</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-700">
                4 Aturan
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 text-slate-700">
                <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span>Jauhi pantai segera</span>
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span>Cari tempat &ge; 40 mdpl</span>
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span>Utamakan jalan kaki</span>
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="w-4 h-4 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">4</span>
                <span>Pantau info resmi BMKG</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => onSelectTab('panduan')}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Lihat Panduan Lengkap</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Metric 4: Status Sistem */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Status Sistem</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-700">
                {connected} dari 3 tersambung
              </span>
            </div>
            <div className="space-y-2 text-xs">
              {(['BMKG', 'USGS', 'EMSC'] as const).map((source) => {
                const status = networkStatuses?.[source];
                return (
                  <div key={source} className="flex items-center justify-between">
                    <span className="text-slate-600 font-medium">{source}</span>
                    <span className={`font-bold flex items-center gap-1 ${status?.online ? 'text-emerald-700' : 'text-slate-600'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${status?.online ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                      {sourceLabel(status)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => onSelectTab('status')}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Detail Status Sistem</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. BOTTOM ACTION CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Mode Latihan Card */}
        <div className="p-6 rounded-2xl bg-amber-700 text-white border border-amber-600 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-amber-200 text-xs font-bold uppercase tracking-wider mb-2">
              <BellRing className="w-4 h-4" />
              <span>Simulasi & Kesiapan</span>
            </div>
            <h3 className="text-xl font-extrabold tracking-tight leading-snug">
              Uji Alarm & Latihan Evakuasi Mandiri
            </h3>
            <p className="text-xs text-amber-100 mt-2 leading-relaxed">
              Latih reflek evakuasi Anda dan keluarga dengan membunyikan simulasi sirine bahaya tanpa memicu panik.
            </p>
          </div>
          <div className="mt-5">
            <button
              id="btn-beranda-start-drill"
              onClick={() => onSelectTab('latihan')}
              className="min-h-[44px] py-2.5 px-5 rounded-xl bg-white text-amber-900 font-extrabold text-xs hover:bg-amber-50 transition-colors shadow-xs"
            >
              Buka Mode Latihan
            </button>
          </div>
        </div>

        {/* SOS Otomatis Card */}
        <div className="p-6 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
              <PhoneCall className="w-4 h-4" />
              <span>Jalur Komunikasi Darurat</span>
            </div>
            <h3 className="text-xl font-extrabold tracking-tight leading-snug">
              Kontak Darurat & Broadcast Posisi
            </h3>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              Daftarkan nomor telepon keluarga dan instansi SAR untuk pengiriman koordinat otomatis saat peringatan aktif.
            </p>
          </div>
          <div className="mt-5">
            <button
              id="btn-beranda-open-contacts"
              onClick={() => onSelectTab('pengaturan')}
              className="min-h-[44px] py-2.5 px-5 rounded-xl bg-white text-slate-900 font-extrabold text-xs hover:bg-slate-100 transition-colors shadow-xs"
            >
              Atur Kontak Darurat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
