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
import { Earthquake, SafePoint, UserLocation, NavTab, EmergencyContact, SosDispatchRecord, SeismicNetworkStatus } from '../types';
import { safePointsList } from '../data/mockData';
import { RealLeafletMap } from '../components/RealLeafletMap';
import { SafetyCheckinBanner } from '../components/SafetyCheckinBanner';
import { calculateHaversineDistanceKm } from '../utils/realSeismicFeed';

interface BerandaViewProps {
  earthquake: Earthquake;
  userLocation: UserLocation;
  safePoint: SafePoint;
  onSelectTab: (tab: NavTab) => void;
  onPlayAlarm: () => void;
  isAlarmPlaying: boolean;
  onShareAlert: () => void;
  // Dead man's switch & SOS automation
  deadManStatus: 'idle' | 'counting' | 'safe' | 'dispatched';
  deadManSecondsLeft: number;
  deadManDuration: number;
  onConfirmSafe: () => void;
  onStartCountdown: (seconds?: number) => void;
  onTestImmediateSos: () => void;
  contacts: EmergencyContact[];
  lastDispatch?: SosDispatchRecord | null;
  // Location & Seismic Automation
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
  userLocation,
  safePoint,
  safePoints,
  onSelectSafePoint,
  onSelectTab,
  onPlayAlarm,
  isAlarmPlaying,
  onShareAlert,
  deadManStatus,
  deadManSecondsLeft,
  deadManDuration,
  onConfirmSafe,
  onStartCountdown,
  onTestImmediateSos,
  contacts,
  lastDispatch,
  onOpenLocationModal,
  onUseRealGps,
  onSimulateIncomingAlert,
  autoAlarmEnabled,
  earthquakes = [],
  networkStatuses,
  onSyncRealFeeds,
  isSyncingFeeds = false,
  lastSyncedTime = 'Baru saja',
  onSelectEarthquake,
}) => {
  const [mapSubPreview, setMapSubPreview] = useState<'peta' | 'elevasi' | 'rute'>('peta');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [showShakemapModal, setShowShakemapModal] = useState(false);

  // Dynamic distance calculation from user location to earthquake epicenter
  const dynamicDistanceKm = calculateHaversineDistanceKm(
    userLocation.lat,
    userLocation.lng,
    earthquake.lat,
    earthquake.lng
  );

  return (
    <div className="space-y-6">
      {/* DEAD MAN'S SWITCH 4-HOUR SAFETY CHECK-IN AUTOMATION BANNER */}
      <SafetyCheckinBanner
        status={deadManStatus}
        secondsLeft={deadManSecondsLeft}
        durationSeconds={deadManDuration}
        onConfirmSafe={onConfirmSafe}
        onStartCountdown={onStartCountdown}
        onTestImmediateSos={onTestImmediateSos}
        userLocation={userLocation}
        contacts={contacts}
        lastDispatch={lastDispatch}
      />

      {/* QUICK STATUS STRIP: REAL GPS & SEISMIC NETWORK AUTO-ALARM */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                  {userLocation.isRealGps ? 'Sensor GPS Riil Terhubung' : 'Titik Pantau Terverifikasi'}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  userLocation.isRealGps ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {userLocation.elevasi} mdpl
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
                <span className="font-extrabold text-xs text-slate-900">Jejaring Sumber Seismik Aktif</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                  Real-Time
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                <span className="flex items-center gap-1 font-semibold text-blue-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  BMKG {networkStatuses?.BMKG?.latencyMs ? `${networkStatuses.BMKG.latencyMs}ms` : 'Aktif'}
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  USGS {networkStatuses?.USGS?.latencyMs ? `${networkStatuses.USGS.latencyMs}ms` : 'Aktif'}
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1 font-semibold text-purple-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                  EMSC {networkStatuses?.EMSC?.latencyMs ? `${networkStatuses.EMSC.latencyMs}ms` : 'Aktif'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onSyncRealFeeds && (
              <button
                id="btn-beranda-sync-real-feeds"
                onClick={onSyncRealFeeds}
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
      {/* 1. HERO EARTHQUAKE ALERT CARD - Exact match to screenshots */}
      <div className="relative overflow-hidden rounded-2xl bg-white border border-red-200 shadow-sm">
        {/* Red Warning Header Bar */}
        <div className="bg-red-600 px-6 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-white/20">
                <AlertTriangle className="w-5 h-5 text-white" />
              </span>
              <span className="font-extrabold text-sm sm:text-base tracking-wider uppercase">
                GEMPA BUMI TERDETEKSI
              </span>
              <span className="bg-white/20 text-white text-xs px-2.5 py-0.5 rounded-full font-bold">
                {earthquake.magnitudo >= 7.0 ? 'SIAGA 1' : earthquake.magnitudo >= 6.0 ? 'WASPADA' : 'INFO SEISMIK'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-red-100 font-medium">
              <span className="inline-block w-2 h-2 rounded-full bg-white status-pulse" />
              <span>Sumber: {earthquake.sumber} ({earthquake.sumber === 'BMKG' ? 'InaTEWS Resmi' : earthquake.sumber === 'USGS' ? 'USGS Seismology' : 'EMSC'})</span>
            </div>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-6 sm:p-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Magnitude & Location */}
            <div className="flex items-start sm:items-center gap-5">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white flex flex-col items-center justify-center shadow-lg shadow-red-500/30 shrink-0">
                <span className="text-[11px] font-bold uppercase tracking-widest text-red-100">Magnitudo</span>
                <span className="text-3xl sm:text-4xl font-black tracking-tight">{earthquake.magnitudo}</span>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-red-600 uppercase tracking-wider mb-1 flex-wrap">
                  <span className="inline-block w-2 h-2 rounded-full bg-red-600"></span>
                  Kedalaman {earthquake.kedalaman} • {earthquake.waktu} ({earthquake.waktuRelatif})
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
                  <span className="font-bold text-slate-700">Jarak dari Anda: ± {dynamicDistanceKm} km</span>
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

          {/* Alert Banner Box - Potensi Tsunami / Info Resmi */}
          <div className={`mt-5 p-4 rounded-2xl border flex items-start gap-3 ${
            earthquake.potensiTsunami 
              ? 'bg-red-50 border-red-200/80 text-red-950' 
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}>
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${earthquake.potensiTsunami ? 'text-red-600' : 'text-slate-500'}`} />
            <div className="text-xs sm:text-sm leading-relaxed">
              <span className={`font-extrabold ${earthquake.potensiTsunami ? 'text-red-700' : 'text-slate-800'}`}>
                {earthquake.potensiTsunami ? 'Berpotensi Tsunami: ' : 'Status Tsunami: '}
              </span>
              <span className="font-medium">
                {earthquake.potensiTsunami
                  ? `Peringatan resmi dari ${earthquake.sumber}. Gelombang tsunami berpotensi melanda daerah pesisir sekitar episenter. Segera jauhi bibir pantai dan lakukan evakuasi vertikal ke zona aman elevasi &ge; 40 mdpl.`
                  : `Data resmi terverifikasi dari ${earthquake.sumber} mencatat gempa bumi dangkal/menengah ini tidak memicu potensi tsunami. Tetap waspada terhadap kemungkinan gempa susulan.`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. INTERACTIVE MAP PREVIEW CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {/* Subheader tabs */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="font-extrabold text-base text-slate-900">Peta Evakuasi & Ketinggian Darurat</h2>
            <p className="text-xs text-slate-500">Visualisasi kontur elevasi, radius aman, dan rute tercepat</p>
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
          {mapSubPreview === 'elevasi' ? (
            <div className="w-full h-full bg-slate-900 p-6 flex flex-col justify-between text-white relative">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-red-400 uppercase tracking-wider">Profil Elevasi Penyelamatan</div>
                  <h4 className="text-base font-extrabold text-white mt-0.5">Analisis Ketinggian Rute Evakuasi</h4>
                </div>
                <div className="px-3 py-1 rounded-xl bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-black">
                  Kenaikan: +{safePoint.elevasi - userLocation.elevasi} m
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
                  <text x="32" y="112" fill="#fca5a5" fontSize="11" fontWeight="bold">Anda ({userLocation.elevasi}m)</text>

                  {/* Target Point Dot */}
                  <circle cx="580" cy="10" r="7" fill="#10b981" />
                  <text x="440" y="24" fill="#a7f3d0" fontSize="11" fontWeight="bold">{safePoint.nama} (+{safePoint.elevasi}m)</text>
                </svg>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800 text-xs">
                <div className="bg-slate-800/80 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Posisi Sekarang</div>
                  <div className="font-black text-red-400 mt-0.5">{userLocation.elevasi} mdpl</div>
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
              safePoints={safePoints && safePoints.length > 0 ? safePoints : safePointsList}
              onSelectSafePoint={onSelectSafePoint}
              earthquake={earthquake}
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
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700">
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih salah satu rekaman sensor asli di bawah untuk ditinjau pada peta dan dihitung rute evakuasinya.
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
              const isSelected = eq.id === earthquake.id;
              const distKm = calculateHaversineDistanceKm(
                userLocation.lat,
                userLocation.lng,
                eq.lat,
                eq.lng
              );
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
                        <span>Jarak: ±{distKm} km</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                    {eq.potensiTsunami ? (
                      <span className="font-black text-red-600 text-[10px]">POTENSI TSUNAMI</span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Tidak Berpotensi</span>
                    )}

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
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Elevasi Saya</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700 uppercase">
                Zona Berisiko
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-black text-slate-900 tracking-tight">{userLocation.elevasi}</span>
              <span className="text-sm font-bold text-slate-400">mdpl</span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Anda berada di bawah ketinggian aman standar (40 mdpl). Segera menuju bukit!
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>5m Saat Ini</span>
              <span className="text-emerald-600">Minimal 40m</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div className="bg-red-500 h-full w-[12.5%] rounded-full" />
            </div>
          </div>
        </div>

        {/* Metric 2: Titik Aman Terdekat */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Titik Aman Terdekat</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 uppercase">
                +{safePoint.elevasi} mdpl
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-black text-slate-900 tracking-tight">{safePoint.jarakKm}</span>
              <span className="text-sm font-bold text-slate-400">km</span>
            </div>
            <div className="text-sm font-bold text-slate-800 mt-1">{safePoint.nama}</div>
            <p className="text-xs text-slate-500 mt-1">
              Estimasi ± {safePoint.waktuMenit} menit dengan motor atau 35 menit jalan kaki.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => onSelectTab('peta')}
              className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Lihat Jalur di Peta</span>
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
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700">
                99.9% Uptime
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">BMKG InaTEWS</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {networkStatuses?.BMKG?.latencyMs ? `Online (${(networkStatuses.BMKG.latencyMs / 1000).toFixed(1)}s)` : 'Online (0.9s)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">USGS Seismic</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {networkStatuses?.USGS?.latencyMs ? `Online (${(networkStatuses.USGS.latencyMs / 1000).toFixed(1)}s)` : 'Online (1.2s)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">EMSC Europe</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {networkStatuses?.EMSC?.latencyMs ? `Online (${(networkStatuses.EMSC.latencyMs / 1000).toFixed(1)}s)` : 'Online (1.4s)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Open-Meteo</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Online (0.8s)
                </span>
              </div>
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
