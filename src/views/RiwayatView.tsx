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
import { earthquakeHistory as fallbackEarthquakes } from '../data/mockData';
import { EarthquakeLeafletMiniMap } from '../components/EarthquakeLeafletMiniMap';
import { calculateHaversineDistanceKm } from '../utils/realSeismicFeed';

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
  earthquakes = fallbackEarthquakes,
  onSyncRealFeeds,
  isSyncing = false,
  lastSyncedTime = 'Baru saja',
}) => {
  const [activeFilter, setActiveFilter] = useState<'semua' | 'bmkg' | 'usgs' | 'emsc' | 'm60' | 'm70' | 'tsunami'>('semua');
  const [selectedEq, setSelectedEq] = useState<Earthquake>(earthquakes[0] || fallbackEarthquakes[0]);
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

  // Dynamic distance to selected earthquake
  const dynamicDistanceKm = calculateHaversineDistanceKm(
    userLocation.lat,
    userLocation.lng,
    selectedEq.lat,
    selectedEq.lng
  );

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(earthquakes, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `riwayat-gempa-asli-megatrust-${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleShare = (eq: Earthquake) => {
    if (navigator.share) {
      navigator.share({
        title: `Peringatan Gempa M ${eq.magnitudo} - ${eq.sumber}`,
        text: `Gempa M ${eq.magnitudo} di ${eq.lokasi} (${eq.waktu}). Kedalaman: ${eq.kedalaman}. Potensi Tsunami: ${eq.potensiTsunami ? 'BERPOTENSI' : 'TIDAK'}. Jarak dari lokasi: ±${dynamicDistanceKm} km. Sumber: ${eq.sumber}.`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`Gempa M ${eq.magnitudo} di ${eq.lokasi} (${eq.waktu}). Sumber: ${eq.sumber}. Potensi Tsunami: ${eq.potensiTsunami ? 'YA' : 'TIDAK'}.`);
      alert('Informasi gempa disalin ke clipboard!');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-red-100 text-red-600">
              <History className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Riwayat Jejaring Seismik Aktif</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700">
              Data Asli Terverifikasi
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Feed gempa real-time langsung dari sensor BMKG InaTEWS, USGS Seismology, dan EMSC Eropa.
            {lastSyncedTime && <span className="ml-1 text-slate-400">• Sinkronisasi: {lastSyncedTime}</span>}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSyncRealFeeds && (
            <button
              id="btn-sync-real-seismic-data"
              onClick={() => onSyncRealFeeds()}
              disabled={isSyncing}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs bg-red-600 hover:bg-red-700 text-white transition-all shadow-xs disabled:opacity-50"
              title="Perbarui data asli dari BMKG, USGS, dan EMSC sekarang"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Data Asli'}</span>
            </button>
          )}

          <button
            id="btn-export-data"
            onClick={handleExport}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor Data</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => { setActiveFilter('semua'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'semua' ? 'bg-slate-900 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          Semua ({earthquakes.length})
        </button>

        <button
          onClick={() => { setActiveFilter('bmkg'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'bmkg' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-blue-700 hover:bg-blue-50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-blue-400"></span>
          <span>BMKG InaTEWS ({earthquakes.filter(e => e.sumber === 'BMKG').length})</span>
        </button>

        <button
          onClick={() => { setActiveFilter('usgs'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'usgs' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>USGS ({earthquakes.filter(e => e.sumber === 'USGS').length})</span>
        </button>

        <button
          onClick={() => { setActiveFilter('emsc'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            activeFilter === 'emsc' ? 'bg-purple-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-purple-700 hover:bg-purple-50'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-purple-400"></span>
          <span>EMSC ({earthquakes.filter(e => e.sumber === 'EMSC').length})</span>
        </button>

        <button
          onClick={() => { setActiveFilter('tsunami'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'tsunami' ? 'bg-red-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-red-600 hover:bg-red-50'
          }`}
        >
          Potensi Tsunami ({earthquakes.filter(e => e.potensiTsunami).length})
        </button>

        <button
          onClick={() => { setActiveFilter('m60'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'm60' ? 'bg-slate-900 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          M &ge; 6.0
        </button>

        <button
          onClick={() => { setActiveFilter('m70'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'm70' ? 'bg-slate-900 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          M &ge; 7.0 (Megathrust)
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Earthquake Table (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <span className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">
                Menampilkan {filtered.length} Gempa Asli dari Jejaring Seismik
              </span>
              <span className="text-[11px] text-slate-400 font-medium">Klik baris untuk analisis</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-400 font-bold border-b border-slate-100 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3.5">Waktu</th>
                    <th className="p-3.5">Mag</th>
                    <th className="p-3.5">Lokasi & Sumber</th>
                    <th className="p-3.5">Kedalaman</th>
                    <th className="p-3.5">Tsunami</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedList.map((eq) => {
                    const isSelected = selectedEq.id === eq.id;
                    const badgeColor =
                      eq.sumber === 'BMKG'
                        ? 'bg-blue-100 text-blue-800'
                        : eq.sumber === 'USGS'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-purple-100 text-purple-800';

                    return (
                      <tr
                        key={eq.id}
                        onClick={() => setSelectedEq(eq)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-red-50/80 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-3.5 text-slate-600 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{eq.waktu}</div>
                          <div className="text-[10px] text-slate-400">{eq.waktuRelatif}</div>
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
                          <div className="font-bold text-slate-800 truncate">{eq.lokasi}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${badgeColor}`}>
                              {eq.sumber}
                            </span>
                            <span className="text-[10px] text-slate-400 truncate">{eq.koordinat}</span>
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-600 whitespace-nowrap font-medium">
                          {eq.kedalaman}
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          {eq.potensiTsunami ? (
                            <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 font-extrabold text-[10px] border border-red-200">
                              YA
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold text-[10px]">
                              Tidak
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
              <div className="p-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(p => p - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-600" />
                  </button>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(p => p + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Earthquake Detailed View (5 cols) matching screenshot */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            {/* Header Selected Gempa */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-extrabold text-red-600 uppercase tracking-wider">
                    GEMPA TERKINI (TERPILIH)
                  </span>
                  {selectedEq.potensiTsunami && (
                    <span className="px-2 py-0.5 rounded-md bg-red-600 text-white font-black text-[10px] animate-pulse">
                      POTENSI TSUNAMI
                    </span>
                  )}
                </div>
                <h3 className="font-extrabold text-slate-900 text-lg leading-snug">
                  M {selectedEq.magnitudo} - {selectedEq.lokasi}
                </h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {selectedEq.waktu} ({selectedEq.waktuRelatif})
                </p>
              </div>

              <button
                onClick={() => handleShare(selectedEq)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
                title="Bagikan data gempa ini"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Metric Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Jarak</span>
                <span className="font-black text-slate-800 text-sm mt-0.5 block">± {dynamicDistanceKm} km</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Kedalaman</span>
                <span className="font-black text-slate-800 text-sm mt-0.5 block">{selectedEq.kedalaman}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Sumber</span>
                <span className={`font-black text-sm mt-0.5 block ${
                  selectedEq.sumber === 'BMKG' ? 'text-blue-700' : selectedEq.sumber === 'USGS' ? 'text-emerald-700' : 'text-purple-700'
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
            />

            {/* BMKG Shakemap Image Card if available */}
            {selectedEq.shakemapUrl && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    <span>Peta Guncangan BMKG (Shakemap)</span>
                  </span>
                  <a
                    href={selectedEq.shakemapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    <span>Perbesar</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <img
                    src={selectedEq.shakemapUrl}
                    alt="BMKG Shakemap MMI"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto max-h-48 object-contain mx-auto"
                    loading="lazy"
                  />
                </div>
                {selectedEq.dirasakan && (
                  <p className="text-[11px] text-slate-600 font-medium italic">
                    Skala MMI Dirasakan: {selectedEq.dirasakan}
                  </p>
                )}
              </div>
            )}

            {/* Official Source Bulletin Box */}
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-red-700 uppercase tracking-wider">
                  Status Resmi Jejaring Seismik ({selectedEq.sumber})
                </span>
                {selectedEq.eventUrl ? (
                  <a
                    href={selectedEq.eventUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-bold text-red-700 hover:underline"
                  >
                    <span>Detail USGS</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <a
                    href="https://inatews.bmkg.go.id"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-bold text-red-700 hover:underline"
                  >
                    <span>InaTEWS BMKG</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed font-medium">
                {selectedEq.potensiTsunami
                  ? `Peringatan Dini Tsunami teraktivasi untuk gempa M ${selectedEq.magnitudo} kedalaman ${selectedEq.kedalaman}. Gelombang tsunami berpotensi tiba pada wilayah pesisir terdekat. Segera lakukan evakuasi ke tempat tinggi > 40 mdpl.`
                  : `Gempa bumi tektonik M ${selectedEq.magnitudo} kedalaman ${selectedEq.kedalaman} di ${selectedEq.lokasi}. Menurut data seismik terverifikasi ${selectedEq.sumber}, gempa ini tidak berpotensi tsunami.`}
              </p>
            </div>

            {/* Langkah Tanggap Bencana */}
            <div className="space-y-2.5">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                Langkah Tanggap Bencana:
              </span>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Jarak episenter ke posisi Anda: ±{dynamicDistanceKm} km.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Cek posisi elevasi Anda saat ini di tab Peta Evakuasi.</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Bunyikan alarm evakuasi untuk memperingatkan warga sekitar.</span>
                </div>
              </div>
            </div>

            {/* Action button */}
            <button
              onClick={() => onSelectEarthquakeForAlarm(selectedEq)}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md shadow-red-600/20 transition-all cursor-pointer"
            >
              <Waves className="w-4 h-4" />
              <span>Bunyikan Sirine Evakuasi untuk Gempa Ini</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
