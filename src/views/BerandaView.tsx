import React, { useState } from 'react';
import {
  AlertTriangle,
  Volume2,
  Share2,
  MapPin,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Activity,
  BellRing,
  PhoneCall,
  Maximize2,
  Crosshair,
  Clock,
  RefreshCw,
  Mountain,
  Lightbulb,
  Image as ImageIcon
} from 'lucide-react';
import { Earthquake, SafePoint, UserLocation, NavTab, SeismicNetworkStatus } from '../types';
import { RealLeafletMap } from '../components/RealLeafletMap';
import { EarthquakeLeafletMiniMap } from '../components/EarthquakeLeafletMiniMap';
import { calculateHaversineDistanceKm } from '../utils/realSeismicFeed';
import { climbMetres, elevationZone, knownElevation, pointElevation, SAFE_ELEVATION_M } from '../utils/elevation';
import { noSafePointMessage, HigherGroundStatus } from '../utils/routeService';
import { GoogleMapsLink } from '../components/GoogleMapsLink';
import { SafePointSource } from '../components/SafePointSource';
import { tsunamiStatement } from '../../shared/quake';
import { t } from '../i18n';
import { LocationAccuracyNotice } from '../components/LocationAccuracyNotice';
import { placeText, coordinateText } from '../utils/quakeText';

/** One card style for the whole home screen: opaque navy, thin border, 16px radius (DESIGN.md). */
const CARD = 'rounded-2xl border border-line bg-panel';
const SECONDARY_BTN =
  'min-h-11 px-4 rounded-xl border border-line bg-panel hover:bg-panel-raised text-fg font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50';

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
  safetyBanner: React.ReactNode;
  /** A timer is running or an SOS went out: the banner then goes to the top instead of its usual card. */
  safetyActive?: boolean;
  /** How many emergency contacts the account has, for the contacts card. */
  contactCount?: number;
  // Location & Seismic Automation
  onOpenLocationModal: () => void;
  onUseRealGps: () => void;
  onSimulateIncomingAlert: (source: 'BMKG' | 'USGS') => void;
  autoAlarmEnabled: boolean;
  safePoints?: SafePoint[];
  higherGroundStatus?: HigherGroundStatus;
  onSelectSafePoint?: (point: SafePoint) => void;
  // Real seismic feeds integration
  earthquakes?: Earthquake[];
  networkStatuses?: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  onSyncRealFeeds?: () => void;
  isSyncingFeeds?: boolean;
  lastSyncedTime?: string;
  onSelectEarthquake?: (eq: Earthquake) => void;
}

const SOURCE_NAMES = { BMKG: 'BMKG InaTEWS', USGS: 'USGS', EMSC: 'EMSC' } as const;

export const BerandaView: React.FC<BerandaViewProps> = ({
  earthquake,
  onClearSelection,
  userLocation,
  safePoint,
  safePoints,
  higherGroundStatus = 'idle',
  onSelectSafePoint,
  onSelectTab,
  onPlayAlarm,
  isAlarmPlaying,
  onShareAlert,
  safetyBanner,
  safetyActive = false,
  contactCount,
  onOpenLocationModal,
  onUseRealGps,
  onSimulateIncomingAlert,
  earthquakes = [],
  networkStatuses,
  onSyncRealFeeds,
  isSyncingFeeds = false,
  onSelectEarthquake,
}) => {
  const [mapSubPreview, setMapSubPreview] = useState<'peta' | 'elevasi' | 'rute'>('peta');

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

  const statement = earthquake ? tsunamiStatement(earthquake, t) : null;
  const tone = earthquake?.isDrill
    ? 'bg-amber-700 text-white'
    : earthquake?.potensiTsunami
    ? 'bg-red-600 text-white'
    : 'bg-panel-raised border border-line text-fg';

  const zonePill =
    zone === 'low'
      ? 'bg-red-500/20 text-tone-red-200'
      : zone === 'high'
      ? 'bg-emerald-500/20 text-tone-emerald-200'
      : 'bg-panel-raised text-fg-3';

  return (
    <div className="space-y-5">
      {/* A running timer or a sent SOS must not be missed, so it leads the page. */}
      {safetyActive && safetyBanner}

      <LocationAccuracyNotice location={userLocation} onSetManually={onOpenLocationModal} />

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-fg tracking-tight">{t('Beranda')}</h1>
          <p className="text-sm text-fg mt-0.5">{t('Pantau, Pahami, dan Bersiap Menghadapi Bencana')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSyncRealFeeds && (
            <button
              id="btn-beranda-sync-real-feeds"
              onClick={() => onSyncRealFeeds()}
              disabled={isSyncingFeeds}
              className={SECONDARY_BTN}
              title={t('Tarik data gempa asli terbaru dari sensor BMKG, USGS, dan EMSC')}
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingFeeds ? 'animate-spin' : ''}`} />
              <span>{isSyncingFeeds ? t('Menyinkronkan...') : t('Sinkronkan')}</span>
            </button>
          )}
          <button
            id="btn-simulate-incoming-seismic-bmkg"
            onClick={() => onSimulateIncomingAlert('BMKG')}
            className="min-h-11 px-4 rounded-xl border border-red-400/50 bg-red-500/10 hover:bg-red-500/20 text-tone-red-200 font-bold text-xs transition-colors cursor-pointer"
            title={t('Uji respon darurat BMKG: membunyikan sirine dan menghitung rute evakuasi dari posisi riil Anda')}
          >
            {t('Uji Respon BMKG')}
          </button>
        </div>
      </div>

      {/* DATA SOURCES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(['BMKG', 'USGS', 'EMSC'] as const).map((source) => {
          const status = networkStatuses?.[source];
          const state = status?.online ? 'online' : status?.lastSynced ? 'offline' : 'checking';
          return (
            <div key={source} className={`${CARD} px-4 py-3 flex items-center justify-between gap-3`}>
              <div className="min-w-0">
                <p className="font-extrabold text-sm text-fg">{SOURCE_NAMES[source]}</p>
                <p className="text-xs text-fg-3">
                  {state === 'online' ? t('Tersambung') : state === 'offline' ? t('Terputus') : t('Memeriksa')}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {state === 'online' && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-tone-emerald-200 text-xs font-bold">
                    {sourceLabel(status)}
                  </span>
                )}
                {state === 'online' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" aria-label={t('Tersambung')} />
                ) : state === 'offline' ? (
                  <XCircle className="w-6 h-6 text-red-400" aria-label={t('Terputus')} />
                ) : (
                  <Loader2 className="w-6 h-6 text-fg-3 animate-spin" aria-label={t('Memeriksa')} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* LATEST QUAKE + LOCATION + ELEVATION */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          {!earthquake && (
            <div role="status" className={`${CARD} p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4 h-full`}>
              <div>
                <h2 className="text-xl font-black text-fg">
                  {isSyncingFeeds || !checked ? t('Mengambil data gempa') : connected > 0 ? t('Sumber tersambung, belum ada gempa') : t('Data gempa tidak bisa diambil')}
                </h2>
                <p className="text-sm text-fg-3 mt-1">
                  {isSyncingFeeds || !checked
                    ? t('Menghubungi BMKG, USGS, dan EMSC.')
                    : connected > 0
                    ? t('Belum ada laporan gempa yang diterima dari sumber yang tersambung.')
                    : t('BMKG, USGS, dan EMSC tidak bisa dihubungi. Periksa koneksi internet Anda.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {onSyncRealFeeds && (
                  <button
                    onClick={() => onSyncRealFeeds()}
                    disabled={isSyncingFeeds}
                    className={SECONDARY_BTN}
                  >
                    {t('Coba Lagi')}
                  </button>
                )}
                <button onClick={onPlayAlarm} className="min-h-11 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer">
                  {isAlarmPlaying ? t('Hentikan Alarm') : t('Putar Alarm Manual')}
                </button>
              </div>
            </div>
          )}

          {earthquake && statement && (
            <section className={`${CARD} overflow-hidden h-full`} aria-label={t('Gempa terkini')}>
              <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Activity className="w-5 h-5 text-red-400" />
                  <h2 className="font-extrabold text-base text-fg">
                    {earthquake.isDrill ? t('Simulasi latihan') : onClearSelection ? t('Gempa dipilih') : t('Gempa terkini')}
                  </h2>
                  <span className="bg-panel-raised text-fg-2 text-xs px-2.5 py-0.5 rounded-full font-bold">
                    {earthquake.waktuRelatif}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium text-fg-3 flex-wrap">
                  <span>{t('Sumber: {sumber}', { sumber: earthquake.sumber })}</span>
                  {onClearSelection && (
                    <button onClick={onClearSelection} className="min-h-11 px-3 rounded-xl bg-white text-slate-900 font-bold cursor-pointer">
                      {t('Kembali ke gempa terbaru')}
                    </button>
                  )}
                </div>
              </div>
              {checked && connected === 0 && !earthquake.isDrill && (
                <p role="status" className="px-5 py-2.5 bg-amber-500/10 border-b border-amber-400/30 text-xs font-bold text-tone-amber-200">
                  {t('Semua sumber terputus. Ini data tersimpan terakhir, bukan kondisi sekarang.')}
                </p>
              )}

              <div className="p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-5">
                {/* Facts and actions */}
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-24 h-24 rounded-2xl ${tone} flex flex-col items-center justify-center shrink-0`}>
                      <span className="text-xs font-bold">{t('Magnitudo')}</span>
                      <span className="text-4xl font-black tracking-tight">{earthquake.magnitudo}</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-fg tracking-tight leading-tight pt-1 min-w-0">
                      {placeText(earthquake.lokasi)}
                    </h3>
                  </div>

                  <ul className="space-y-2 text-sm text-fg-2">
                    <li className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-fg-4 shrink-0 mt-0.5" />
                      <span>{t('Koordinat: {koordinat}', { koordinat: coordinateText(earthquake.koordinat) })}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Mountain className="w-4 h-4 text-fg-4 shrink-0 mt-0.5" />
                      <span>{t('Kedalaman {kedalaman}', { kedalaman: earthquake.kedalaman })}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-fg-4 shrink-0 mt-0.5" />
                      <span>{earthquake.waktu}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Crosshair className="w-4 h-4 text-fg-4 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-bold text-fg">
                          {distanceFromUser(earthquake) === null
                            ? t('Jarak belum bisa dihitung')
                            : t('Jarak dari Anda: ± {distanceFromUser} km', { distanceFromUser: distanceFromUser(earthquake) })}
                        </span>
                        <span className="text-fg-3"> ({t(userLocation.nama)})</span>
                      </span>
                    </li>
                  </ul>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      id="btn-play-alarm-hero"
                      onClick={onPlayAlarm}
                      className={`flex-1 min-w-48 min-h-12 flex items-center justify-center gap-2.5 px-5 rounded-xl font-black text-sm transition-colors cursor-pointer ${
                        isAlarmPlaying
                          ? 'bg-amber-700 hover:bg-amber-800 text-white animate-pulse'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      <Volume2 className="w-5 h-5" />
                      <span>{isAlarmPlaying ? t('Hentikan Alarm') : t('Putar Alarm Sekarang')}</span>
                    </button>
                    {earthquake.shakemapUrl && (
                      <a
                        href={earthquake.shakemapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={SECONDARY_BTN}
                        title={t('Lihat Shakemap BMKG Resmi')}
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>{t('Shakemap BMKG')}</span>
                      </a>
                    )}
                    <button
                      id="btn-share-alert-hero"
                      onClick={onShareAlert}
                      className={SECONDARY_BTN}
                      title={t('Bagikan informasi darurat')}
                    >
                      <Share2 className="w-4 h-4" />
                      <span>{t('Bagikan Info')}</span>
                    </button>
                  </div>
                </div>

                {/* Epicentre map */}
                <EarthquakeLeafletMiniMap
                  earthquake={earthquake}
                  userLocation={userLocation}
                  showUser={!userLocation.isPlaceholder}
                  dark
                  heightClassName="h-64 lg:h-full lg:min-h-72 w-full"
                />
              </div>

              <div className="px-5 pb-5">
                <div
                  className={`p-4 rounded-2xl border flex items-start gap-3 ${
                    earthquake.potensiTsunami
                      ? 'bg-red-500/10 border-red-400/40 text-red-50'
                      : 'bg-panel-raised border-line text-fg'
                  }`}
                >
                  <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${earthquake.potensiTsunami ? 'text-tone-red-300' : 'text-fg-3'}`} />
                  <p className="text-sm leading-relaxed">
                    <span className={`font-extrabold ${earthquake.potensiTsunami ? 'text-tone-red-200' : 'text-fg'}`}>
                      {statement.title}:{' '}
                    </span>
                    <span>{statement.detail}</span>
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-5">
          {/* Your location */}
          <section className={`${CARD} p-5`} aria-label={t('Lokasi Anda')}>
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-5 h-5 text-red-400" />
              <h2 className="font-extrabold text-base text-fg">{t('Lokasi Anda')}</h2>
            </div>
            <div className="rounded-xl bg-panel-raised p-4 space-y-3">
              <div className="flex items-start gap-3">
                {userLocation.isPlaceholder ? (
                  <AlertTriangle className="w-8 h-8 text-red-400 shrink-0" />
                ) : (
                  <Crosshair className={`w-8 h-8 shrink-0 ${userLocation.isRealGps ? 'text-tone-emerald-300' : 'text-fg-3'}`} />
                )}
                <div className="min-w-0">
                  <p className="font-extrabold text-sm text-fg">
                    {userLocation.isPlaceholder ? t('GPS Belum Terhubung') : userLocation.isRealGps ? t('Sensor GPS Riil Terhubung') : t('Titik Pantau Pilihan')}
                  </p>
                  <p className="text-xs text-fg-3 mt-0.5 break-words">
                    {userLocation.isPlaceholder ? t('Lokasi belum terbaca') : t(userLocation.nama)}
                  </p>
                </div>
                <span className={`ml-auto shrink-0 text-xs font-bold px-2 py-0.5 rounded-full ${zonePill}`}>
                  {myElevation === null ? t('? mdpl') : t('{myElevation} mdpl', { myElevation })}
                </span>
              </div>
              <button
                id="btn-beranda-use-gps"
                onClick={userLocation.isRealGps ? onOpenLocationModal : onUseRealGps}
                className={`w-full min-h-11 px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  userLocation.isRealGps
                    ? 'border border-line bg-panel hover:bg-ink text-fg'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                <Crosshair className="w-4 h-4" />
                {userLocation.isRealGps ? t('Ubah Lokasi') : t('Gunakan GPS Asli')}
              </button>
            </div>
          </section>

          {/* Elevation */}
          <section className={`${CARD} p-5`} aria-label={t('Elevasi saya')}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Mountain className="w-5 h-5 text-red-400" />
                <h2 className="font-extrabold text-base text-fg">{t('Elevasi')}</h2>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${zonePill}`}>
                {zone === 'low' ? t('Zona Berisiko') : zone === 'high' ? t('Di atas 40 m') : t('Belum terbaca')}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-black text-fg tracking-tight">{myElevation ?? '?'}</span>
              <span className="text-sm font-bold text-fg-3">{t('mdpl')}</span>
            </div>
            <p className="text-xs text-fg-3 mt-2 leading-relaxed">
              {myElevation === null
                ? t('Ketinggian belum bisa dipastikan. Jika Anda di pesisir dan gempa terasa kuat atau lama, langsung naik ke tempat tinggi.')
                : myElevation < SAFE_ELEVATION_M
                ? t('Anda {v} m di bawah ambang aman 40 mdpl. Saat ada peringatan tsunami, segera naik.', { v: SAFE_ELEVATION_M - myElevation })
                : t('Anda di atas ambang 40 mdpl. Tetap waspada gempa susulan.')}
            </p>
            {myElevation !== null && (
              <div className="mt-3 pt-3 border-t border-line">
                <div className="flex justify-between text-xs font-bold text-fg-2 mb-1">
                  <span>{t('{myElevation} m saat ini', { myElevation })}</span>
                  <span>{t('Minimal 40 m')}</span>
                </div>
                <div className="w-full bg-ink h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${zone === 'low' ? 'bg-red-500' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min(Math.max(myElevation, 0) / SAFE_ELEVATION_M, 1) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* EVACUATION MAP */}
      <section className={`${CARD} overflow-hidden`} aria-label={t('Peta evakuasi')}>
        <div className="p-4 sm:p-5 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-base text-fg">{t('Peta Evakuasi & Ketinggian Darurat')}</h2>
            <p className="text-xs text-fg-3">
              {safePoint ? t('Visualisasi kontur elevasi dan rute ke titik aman') : t('Posisi Anda dan pusat gempa pada peta')}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div role="group" aria-label={t('Tampilan peta')} className="flex p-1 rounded-xl bg-ink text-xs font-bold">
              {([
                ['peta', t('Peta Evakuasi')],
                ['elevasi', t('Elevasi')],
                ['rute', t('Rute Aman')],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setMapSubPreview(id)}
                  aria-pressed={mapSubPreview === id}
                  className={`min-h-11 px-3 rounded-lg transition-colors cursor-pointer ${
                    mapSubPreview === id ? 'bg-panel-raised text-fg' : 'text-fg-3 hover:text-fg'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={() => onSelectTab('peta')}
              className="min-h-11 flex items-center gap-1.5 px-3 rounded-xl font-bold text-xs border border-red-400/50 bg-red-500/10 text-tone-red-200 hover:bg-red-500/20 transition-colors cursor-pointer"
            >
              <span>{t('Buka Peta Penuh')}</span>
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative h-80 sm:h-96 w-full bg-ink overflow-hidden select-none">
          {mapSubPreview !== 'peta' && !safePoint ? (
            <div className="w-full h-full flex items-center justify-center p-6 text-center">
              <p className="max-w-md text-sm font-bold leading-relaxed text-fg">{noSafePointMessage(higherGroundStatus)}</p>
            </div>
          ) : mapSubPreview === 'elevasi' && safePoint ? (
            <div className="w-full h-full bg-ink p-6 flex flex-col justify-between text-fg relative">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-tone-red-300">{t('Elevasi')}</div>
                  <h4 className="text-base font-extrabold text-fg mt-0.5">{t('Ketinggian Anda dan Tujuan')}</h4>
                </div>
                <div className="px-3 py-1 rounded-xl bg-red-500/20 text-tone-red-200 border border-red-500/30 text-xs font-black">
                  {t('Kenaikan:')}{' '} {climbMetres(safePoint, myElevation) === null ? t('belum diketahui') : `+${climbMetres(safePoint, myElevation)} m`}
                </div>
              </div>

              <div className="my-auto space-y-1">
                <div className="text-sm font-extrabold">{safePoint.nama}</div>
                <p className="text-xs text-fg-3">
                  {safePoint.jenis === 'perkiraan'
                    ? t('Perkiraan elevasi dari data medan, bukan titik resmi. ')
                    : safePoint.elevasi === null
                      ? t('{instansi} tidak mencantumkan elevasi titik ini. ', { instansi: t(safePoint.sumber.instansi) })
                      : t('Elevasi tujuan menurut {instansi}. ', { instansi: t(safePoint.sumber.instansi) })}
                  {t('Profil tanah di sepanjang jalan tidak diketahui.')}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-line text-xs">
                <div className="bg-panel-raised p-2.5 rounded-xl text-center">
                  <div className="text-[11px] text-fg-3 font-bold">{t('Posisi Sekarang')}</div>
                  <div className="font-black text-tone-red-300 mt-0.5">{myElevation === null ? t('? mdpl') : t('{myElevation} mdpl', { myElevation })}</div>
                </div>
                <div className="bg-panel-raised p-2.5 rounded-xl text-center">
                  <div className="text-[11px] text-fg-3 font-bold">{t('Target Ketinggian')}</div>
                  <div className="font-black text-tone-emerald-300 mt-0.5">{pointElevation(safePoint) ?? t('tidak tercantum')}</div>
                </div>
                <div className="bg-panel-raised p-2.5 rounded-xl text-center">
                  <div className="text-[11px] text-fg-3 font-bold">{t('Jarak Tempuh')}</div>
                  <div className="font-black text-fg mt-0.5">{t('{jarakKm} km ({waktuMenit} mnt)', { jarakKm: safePoint.jarakKm, waktuMenit: safePoint.waktuMenit })}</div>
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
      </section>

      {/* RECENT QUAKES FROM THE ACTIVE NETWORK */}
      {earthquakes && earthquakes.length > 0 && (
        <section className={`${CARD} p-5 sm:p-6 space-y-4`} aria-label={t('Gempa dari jejaring seismik')}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-sm sm:text-base text-fg">
                {t('Gempa Terkini dari Jejaring Seismik Aktif (BMKG, USGS, EMSC)')}
              </h2>
              <p className="text-xs text-fg-3 mt-0.5">
                {t('Pilih salah satu laporan gempa untuk ditinjau pada peta.')}
              </p>
            </div>

            <button
              onClick={() => onSelectTab('riwayat')}
              className="min-h-11 text-xs font-bold text-tone-red-300 hover:text-tone-red-200 flex items-center gap-1 shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>{t('Lihat Semua ({length})', { length: earthquakes.length })}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {earthquakes.slice(0, 4).map((eq) => {
              const isSelected = eq.id === earthquake?.id;
              const distKm = distanceFromUser(eq);

              return (
                <button
                  type="button"
                  key={eq.id}
                  onClick={() => onSelectEarthquake && onSelectEarthquake(eq)}
                  aria-pressed={isSelected}
                  className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-red-500/10 border-red-400/60'
                      : 'bg-panel-raised hover:bg-ink border-line'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-ink text-fg border border-line">
                        {eq.sumber}
                      </span>
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                        eq.magnitudo >= 7.0
                          ? 'bg-red-600 text-white'
                          : eq.magnitudo >= 6.0
                          ? 'bg-amber-700 text-white'
                          : 'bg-slate-600 text-white'
                      }`}>
                        M {eq.magnitudo}
                      </span>
                    </div>

                    <div className="font-bold text-xs text-fg line-clamp-2 leading-snug">
                      {placeText(eq.lokasi)}
                    </div>

                    <div className="mt-2 text-[11px] text-fg-3 space-y-0.5">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-fg-4" />
                        <span>{eq.waktuRelatif}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-fg-4" />
                        <span>{distKm === null ? t('Jarak belum dihitung') : t('Jarak: ±{distKm} km', { distKm })}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-line flex items-center justify-between gap-2 text-[11px]">
                    <span className={eq.potensiTsunami ? 'font-black text-tone-red-300' : 'text-fg-3'}>
                      {tsunamiStatement(eq, t).title}
                    </span>
                    <span className="font-bold text-fg shrink-0">
                      {isSelected ? t('Aktif Saat Ini') : t('Pilih')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* NEAREST SAFE POINT + DRILL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={`${CARD} p-5 flex flex-col justify-between`} aria-label={t('Titik aman terdekat')}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-extrabold text-base text-fg">
                {safePoint?.jenis === 'perkiraan' ? t('Tanah Lebih Tinggi (Perkiraan)') : t('Titik Aman Terdekat')}
              </h2>
              {!userLocation.isPlaceholder && safePoint && pointElevation(safePoint) && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-tone-emerald-200">
                  {pointElevation(safePoint)}
                </span>
              )}
            </div>
            {userLocation.isPlaceholder ? (
              <p className="text-sm text-fg-3 leading-relaxed">
                {t('Jarak belum bisa dihitung karena lokasi Anda belum terbaca.')}
              </p>
            ) : !safePoint ? (
              <p className="text-sm font-bold text-fg leading-relaxed">{noSafePointMessage(higherGroundStatus)}</p>
            ) : (
              <>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-fg tracking-tight">{safePoint.jarakKm}</span>
                  <span className="text-sm font-bold text-fg-3">{t('km')}</span>
                </div>
                <div className="text-sm font-bold text-fg mt-1">{safePoint.nama}</div>
                <p className="text-xs text-fg-3 mt-1">
                  {t('Sekitar {waktuMenit} menit jalan kaki, dihitung dari jarak garis lurus. Lewat jalan bisa lebih lama.', { waktuMenit: safePoint.waktuMenit })}
                </p>
                <div className="mt-2">
                  <SafePointSource point={safePoint} onDark />
                </div>
              </>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-line space-y-2">
            <GoogleMapsLink destination={userLocation.isPlaceholder ? undefined : safePoint} onDark />
            <button
              onClick={userLocation.isPlaceholder ? onUseRealGps : () => onSelectTab('peta')}
              className="w-full min-h-11 px-3 rounded-xl border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-tone-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{userLocation.isPlaceholder ? t('Gunakan GPS Asli') : safePoint ? t('Lihat Jalur di Peta') : t('Buka Peta')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 flex flex-col justify-between" aria-label={t('Mode latihan')}>
          <div>
            <div className="flex items-center gap-2 text-tone-amber-200 text-xs font-bold mb-2">
              <BellRing className="w-4 h-4" />
              <span>{t('Simulasi & Kesiapan')}</span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight leading-snug text-fg">
              {t('Uji Alarm & Latihan Evakuasi Mandiri')}
            </h2>
            <p className="text-sm text-tone-amber-100 mt-2 leading-relaxed">
              {t('Latih reflek evakuasi Anda dan keluarga dengan membunyikan simulasi sirine bahaya tanpa memicu panik.')}
            </p>
          </div>
          <div className="mt-5">
            <button
              id="btn-beranda-start-drill"
              onClick={() => onSelectTab('latihan')}
              className="min-h-11 py-2.5 px-5 rounded-xl bg-white text-amber-950 font-extrabold text-xs hover:bg-amber-50 transition-colors cursor-pointer"
            >
              {t('Buka Mode Latihan')}
            </button>
          </div>
        </section>
      </div>

      {/* SOS, CONTACTS, TIPS */}
      <div className={`grid grid-cols-1 gap-5 ${safetyActive ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}>
        {!safetyActive && <div>{safetyBanner}</div>}

        <section className={`${CARD} p-5 flex flex-col justify-between gap-4`} aria-label={t('Kontak darurat')}>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <PhoneCall className="w-5 h-5 text-red-400" />
              <h2 className="font-extrabold text-base text-fg">{t('Kontak Darurat')}</h2>
            </div>
            <p className="text-sm text-fg-3 leading-relaxed">
              {contactCount === undefined
                ? t('Atur kontak Anda untuk menerima notifikasi SOS.')
                : contactCount === 0
                ? t('Belum ada kontak. Tambahkan keluarga atau instansi SAR agar SOS punya tujuan.')
                : t('{contactCount} kontak terdaftar untuk menerima koordinat Anda saat SOS dikirim.', { contactCount })}
            </p>
          </div>
          <button
            id="btn-beranda-open-contacts"
            onClick={() => onSelectTab('pengaturan')}
            className={`${SECONDARY_BTN} w-full`}
          >
            {t('Atur Kontak')}
          </button>
        </section>

        <section className={`${CARD} p-5 flex flex-col justify-between gap-4`} aria-label={t('Tips kesiapsiagaan')}>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-5 h-5 text-tone-amber-300" />
              <h2 className="font-extrabold text-base text-fg">{t('Tips Kesiapsiagaan')}</h2>
            </div>
            <ol className="space-y-1.5 text-sm text-fg-2 list-decimal pl-5">
              <li>{t('Jauhi pantai segera')}</li>
              <li>{t('Cari tempat ≥ 40 mdpl')}</li>
              <li>{t('Utamakan jalan kaki')}</li>
              <li>{t('Pantau info resmi BMKG')}</li>
            </ol>
          </div>
          <button onClick={() => onSelectTab('panduan')} className={`${SECONDARY_BTN} w-full`}>
            <span>{t('Lihat Panduan Lengkap')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </section>
      </div>
    </div>
  );
};
