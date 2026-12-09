import React, { useState } from 'react';
import { 
  History, 
  Download, 
  Filter, 
  Share2, 
  ExternalLink, 
  AlertTriangle, 
  MapPin, 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  CheckCircle2,
  Waves,
  RefreshCw,
  Radio,
  Image as ImageIcon
} from 'lucide-react';
import { Earthquake, UserLocation } from '../types';
import { tsunamiStatement } from '../../shared/quake';
import { EarthquakeLeafletMiniMap } from '../components/EarthquakeLeafletMiniMap';
import { calculateHaversineDistanceKm } from '../utils/realSeismicFeed';
import { t } from '../i18n';
import { placeText, coordinateText } from '../utils/quakeText';

interface RiwayatViewProps {
  userLocation: UserLocation;
  onSelectEarthquakeForAlarm: (eq: Earthquake) => void;
  earthquakes?: Earthquake[];
  onSyncRealFeeds?: () => void;
  isSyncing?: boolean;
  lastSyncedTime?: string;
}

export const RiwayatView: React.FC<RiwayatViewProps> = ({
  userLocation,
  onSelectEarthquakeForAlarm,
  earthquakes = [],
  onSyncRealFeeds,
  isSyncing = false,
  lastSyncedTime = '',
}) => {
  const [activeFilter, setActiveFilter] = useState<'semua' | 'bmkg' | 'usgs' | 'emsc' | 'm60' | 'm70' | 'tsunami'>('semua');
  const [chosenEq, setSelectedEq] = useState<Earthquake | null>(null);
  const selectedEq: Earthquake | undefined = chosenEq ?? earthquakes[0];
  const [currentPage, setCurrentPage] = useState(1);
  const [showShakemapModal, setShowShakemapModal] = useState(false);
  const itemsPerPage = 7;

  // Filtered earthquakes
  const filtered = earthquakes.filter((eq) => {
    if (activeFilter === 'bmkg') return eq.sumber === 'BMKG';
    if (activeFilter === 'usgs') return eq.sumber === 'USGS';
    if (activeFilter === 'emsc') return eq.sumber === 'EMSC';
    if (activeFilter === 'm60') return eq.magnitudo >= 6.0;
    if (activeFilter === 'm70') return eq.magnitudo >= 7.0;
    if (activeFilter === 'tsunami') return eq.potensiTsunami;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginatedList = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const dynamicDistanceKm =
    selectedEq && !userLocation.isPlaceholder
      ? calculateHaversineDistanceKm(userLocation.lat, userLocation.lng, selectedEq.lat, selectedEq.lng)
      : null;
  const distanceText = dynamicDistanceKm === null ? t('belum dihitung') : t('± {dynamicDistanceKm} km', { dynamicDistanceKm });

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(earthquakes, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", t('riwayat-gempa-asli-megatrust-{v}.json', { v: new Date().toISOString().slice(0,10) }));
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleShare = (eq: Earthquake) => {
    const { title, detail } = tsunamiStatement(eq, t);
    const text = t('Gempa M {magnitudo}, {lokasi} ({waktu}), kedalaman {kedalaman}, sumber {sumber}. {title}. {detail}', { magnitudo: eq.magnitudo, lokasi: placeText(eq.lokasi), waktu: eq.waktu, kedalaman: eq.kedalaman, sumber: eq.sumber, title, detail });
    if (navigator.share) {
      navigator.share({ title: t('Gempa M {magnitudo} - {sumber}', { magnitudo: eq.magnitudo, sumber: eq.sumber }), text, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      alert(t('Info gempa disalin ke clipboard.'));
    }
  };

  if (!selectedEq) {
    return (
      <div role="status" className="bg-panel rounded-2xl border border-line p-6 space-y-3">
        <h2 className="text-xl font-black text-fg">{t('Belum ada riwayat gempa')}</h2>
        <p className="text-sm text-fg-3">
          {isSyncing
            ? t('Mengambil data dari BMKG, USGS, dan EMSC.')
            : t('Belum ada laporan yang diterima. Periksa koneksi internet lalu coba lagi.')}
        </p>
        {onSyncRealFeeds && (
          <button
            onClick={() => onSyncRealFeeds()}
            disabled={isSyncing}
            className="min-h-11 px-5 rounded-xl bg-ink text-fg text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {t('Coba Lagi')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-panel p-6 rounded-2xl border border-line shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-red-500/20 text-tone-red-300">
              <History className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-black text-fg tracking-tight">{t('Riwayat Jejaring Seismik Aktif')}</h2>
          </div>
          <p className="text-xs text-fg-3 font-medium">
            {t('Laporan gempa dari BMKG, USGS, dan EMSC.')}
            {lastSyncedTime && <span className="ml-1 text-fg-4">{t('• Sinkronisasi: {lastSyncedTime}', { lastSyncedTime })}</span>}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSyncRealFeeds && (
            <button
              id="btn-sync-real-seismic-data"
              onClick={() => onSyncRealFeeds()}
              disabled={isSyncing}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs bg-red-600 hover:bg-red-700 text-white transition-all shadow-xs disabled:opacity-50"
              title={t('Perbarui data asli dari BMKG, USGS, dan EMSC sekarang')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? t('Menyinkronkan...') : t('Sinkronkan Data Asli')}</span>
            </button>
          )}

          <button
            id="btn-export-data"
            onClick={handleExport}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs bg-panel-raised hover:bg-ink text-fg-2 border border-line transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>{t('Ekspor Data')}</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => { setActiveFilter('semua'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'semua' ? 'bg-red-600 text-white shadow-xs' : 'bg-panel border border-line text-fg-3 hover:bg-panel-raised'
          }`}
        >
          {t('Semua ({length})', { length: earthquakes.length })}
        </button>

        <button
          onClick={() => { setActiveFilter('bmkg'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'bmkg' ? 'bg-blue-600 text-white shadow-xs' : 'bg-panel border border-line text-tone-blue-200 hover:bg-blue-500/10'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-blue-400"></span>
          <span>{t('BMKG InaTEWS ({length})', { length: earthquakes.filter(e => e.sumber === 'BMKG').length })}</span>
        </button>

        <button
          onClick={() => { setActiveFilter('usgs'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'usgs' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-panel border border-line text-tone-emerald-200 hover:bg-emerald-500/10'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>{t('USGS ({length})', { length: earthquakes.filter(e => e.sumber === 'USGS').length })}</span>
        </button>

        <button
          onClick={() => { setActiveFilter('emsc'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'emsc' ? 'bg-purple-600 text-white shadow-xs' : 'bg-panel border border-line text-tone-purple-200 hover:bg-purple-500/10'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-purple-400"></span>
          <span>{t('EMSC ({length})', { length: earthquakes.filter(e => e.sumber === 'EMSC').length })}</span>
        </button>

        <button
          onClick={() => { setActiveFilter('tsunami'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'tsunami' ? 'bg-red-600 text-white shadow-xs' : 'bg-panel border border-line text-tone-red-300 hover:bg-red-500/10'
          }`}
        >
          {t('Potensi Tsunami ({length})', { length: earthquakes.filter(e => e.potensiTsunami).length })}
        </button>

        <button
          onClick={() => { setActiveFilter('m60'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'm60' ? 'bg-red-600 text-white shadow-xs' : 'bg-panel border border-line text-fg-3 hover:bg-panel-raised'
          }`}
        >
          M &ge; 6.0
        </button>

        <button
          onClick={() => { setActiveFilter('m70'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'm70' ? 'bg-red-600 text-white shadow-xs' : 'bg-panel border border-line text-fg-3 hover:bg-panel-raised'
          }`}
        >
          {t('M ≥ 7.0 (Megathrust)')}
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Earthquake Table (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-panel rounded-2xl border border-line overflow-hidden shadow-xs">
            <div className="p-4 border-b border-line flex items-center justify-between bg-panel-raised">
              <span className="font-extrabold text-xs text-fg-2 uppercase tracking-wider">
                {t('Menampilkan {length} Gempa Asli dari Jejaring Seismik', { length: filtered.length })}
              </span>
              <span className="text-[11px] text-fg-4 font-medium">{t('Klik baris untuk analisis')}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-panel-raised text-fg-4 font-bold border-b border-line uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3.5">{t('Waktu')}</th>
                    <th className="p-3.5">{t('Mag')}</th>
                    <th className="p-3.5">{t('Lokasi & Sumber')}</th>
                    <th className="p-3.5">{t('Kedalaman')}</th>
                    <th className="p-3.5">{t('Tsunami')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginatedList.map((eq) => {
                    const isSelected = selectedEq.id === eq.id;
                    const badgeColor =
                      eq.sumber === 'BMKG'
                        ? 'bg-blue-500/20 text-tone-blue-100'
                        : eq.sumber === 'USGS'
                        ? 'bg-emerald-500/20 text-tone-emerald-100'
                        : 'bg-purple-500/20 text-tone-purple-100';

                    return (
                      <tr
                        key={eq.id}
                        onClick={() => setSelectedEq(eq)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-red-500/10 font-semibold'
                            : 'hover:bg-panel-raised'
                        }`}
                      >
                        <td className="p-3.5 text-fg-3 whitespace-nowrap">
                          <div className="font-medium text-fg">{eq.waktu}</div>
                          <div className="text-[10px] text-fg-4">{eq.waktuRelatif}</div>
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-1 rounded-lg text-xs font-black ${
                            eq.magnitudo >= 7.0
                              ? 'bg-red-600 text-white'
                              : eq.magnitudo >= 6.0
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-700 text-white'
                          }`}>
                            {eq.magnitudo}
                          </span>
                        </td>
                        <td className="p-3.5 max-w-[200px]">
                          <div className="font-bold text-fg truncate">{placeText(eq.lokasi)}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${badgeColor}`}>
                              {eq.sumber}
                            </span>
                            <span className="text-[10px] text-fg-4 truncate">{coordinateText(eq.koordinat)}</span>
                          </div>
                        </td>
                        <td className="p-3.5 text-fg-3 whitespace-nowrap font-medium">
                          {eq.kedalaman}
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          {eq.potensiTsunami ? (
                            <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-tone-red-200 font-extrabold text-[10px] border border-red-400/40">
                              {t('YA')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-panel-raised text-fg-3 font-semibold text-[10px]">
                              {t('Tanpa peringatan')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="p-3.5 border-t border-line flex items-center justify-between text-xs">
                <span className="text-fg-3 font-medium">
                  {t('Halaman {currentPage} dari {totalPages}', { currentPage, totalPages })}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(p => p - 1)}
                    className="p-1.5 rounded-lg border border-line disabled:opacity-40 hover:bg-panel-raised cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 text-fg-3" />
                  </button>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(p => p + 1)}
                    className="p-1.5 rounded-lg border border-line disabled:opacity-40 hover:bg-panel-raised cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 text-fg-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Earthquake Detailed View (5 cols) matching screenshot */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-5">
            {/* Header Selected Gempa */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-extrabold text-tone-red-300 uppercase tracking-wider">
                    {t('GEMPA TERKINI (TERPILIH)')}
                  </span>
                  {selectedEq.potensiTsunami && (
                    <span className="px-2 py-0.5 rounded-md bg-red-600 text-white font-black text-[10px] animate-pulse">
                      {t('POTENSI TSUNAMI')}
                    </span>
                  )}
                </div>
                <h3 className="font-extrabold text-fg text-lg leading-snug">
                  M {selectedEq.magnitudo} - {placeText(selectedEq.lokasi)}
                </h3>
                <p className="text-xs text-fg-3 mt-1 font-medium">
                  {selectedEq.waktu} ({selectedEq.waktuRelatif})
                </p>
              </div>

              <button
                onClick={() => handleShare(selectedEq)}
                className="p-2 rounded-xl bg-panel-raised hover:bg-ink text-fg-2 transition-colors shrink-0 cursor-pointer"
                title={t('Bagikan data gempa ini')}
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Metric Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-panel-raised border border-line text-center">
                <span className="text-[10px] font-bold text-fg-4 uppercase block">{t('Jarak')}</span>
                <span className="font-black text-fg text-sm mt-0.5 block">{distanceText}</span>
              </div>
              <div className="p-3 rounded-2xl bg-panel-raised border border-line text-center">
                <span className="text-[10px] font-bold text-fg-4 uppercase block">{t('Kedalaman')}</span>
                <span className="font-black text-fg text-sm mt-0.5 block">{selectedEq.kedalaman}</span>
              </div>
              <div className="p-3 rounded-2xl bg-panel-raised border border-line text-center">
                <span className="text-[10px] font-bold text-fg-4 uppercase block">{t('Sumber')}</span>
                <span className={`font-black text-sm mt-0.5 block ${
                  selectedEq.sumber === 'BMKG' ? 'text-tone-blue-200' : selectedEq.sumber === 'USGS' ? 'text-tone-emerald-200' : 'text-tone-purple-200'
                }`}>
                  {selectedEq.sumber}
                </span>
              </div>
            </div>

            {/* Real OpenStreetMap Seismological Epicenter Map */}
            <EarthquakeLeafletMiniMap
              earthquake={selectedEq}
              userLocation={userLocation}
              heightClassName="h-52 w-full"
              dark
            />

            {/* BMKG Shakemap Image Card if available */}
            {selectedEq.shakemapUrl && (
              <div className="p-4 rounded-2xl bg-panel-raised border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-fg flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-tone-blue-300" />
                    <span>{t('Peta Guncangan BMKG (Shakemap)')}</span>
                  </span>
                  <a
                    href={selectedEq.shakemapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-tone-blue-300 hover:underline flex items-center gap-1"
                  >
                    <span>{t('Perbesar')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="rounded-xl overflow-hidden border border-line bg-panel">
                  <img
                    src={selectedEq.shakemapUrl}
                    alt={t('BMKG Shakemap MMI')}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto max-h-48 object-contain mx-auto"
                    loading="lazy"
                  />
                </div>
                {selectedEq.dirasakan && (
                  <p className="text-[11px] text-fg-3 font-medium italic">
                    {t('Skala MMI Dirasakan: {dirasakan}', { dirasakan: selectedEq.dirasakan })}
                  </p>
                )}
              </div>
            )}

            {/* Official Source Bulletin Box */}
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-tone-red-200 uppercase tracking-wider">
                  {tsunamiStatement(selectedEq, t).title}
                </span>
                {selectedEq.eventUrl ? (
                  <a
                    href={selectedEq.eventUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-bold text-tone-red-200 hover:underline"
                  >
                    <span>{t('Detail USGS')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <a
                    href="https://inatews.bmkg.go.id"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-bold text-tone-red-200 hover:underline"
                  >
                    <span>{t('InaTEWS BMKG')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <p className="text-xs text-fg-2 leading-relaxed font-medium">
                {tsunamiStatement(selectedEq, t).detail}
              </p>
            </div>

            {/* Langkah Tanggap Bencana */}
            <div className="space-y-2.5">
              <span className="text-xs font-extrabold text-fg uppercase tracking-wider">
                {t('Langkah Tanggap Bencana:')}
              </span>
              <div className="space-y-1.5 text-xs text-fg-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0" />
                  <span>{t('Jarak episenter ke posisi Anda: {distanceText}.', { distanceText })}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0" />
                  <span>{t('Cek posisi elevasi Anda saat ini di tab Peta Evakuasi.')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-tone-emerald-300 shrink-0" />
                  <span>{t('Bunyikan alarm evakuasi untuk memperingatkan warga sekitar.')}</span>
                </div>
              </div>
            </div>

            {/* Action button */}
            <button
              onClick={() => onSelectEarthquakeForAlarm(selectedEq)}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md shadow-red-600/20 transition-all cursor-pointer"
            >
              <Waves className="w-4 h-4" />
              <span>{t('Bunyikan Sirine Evakuasi untuk Gempa Ini')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
