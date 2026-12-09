import React, { useState } from 'react';
import { 
  Activity, 
  CheckCircle2, 
  AlertCircle, 
  RotateCw, 
  Wifi, 
  Database, 
  Server, 
  Zap, 
  Cpu, 
  Clock,
  ShieldCheck,
  Radio,
  ExternalLink
} from 'lucide-react';
import { SystemLog, SeismicNetworkStatus } from '../types';
import { fetchAllActiveSeismicFeeds } from '../utils/realSeismicFeed';

interface StatusSistemViewProps {
  networkStatuses?: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  onSyncRealFeeds?: () => void;
  isSyncing?: boolean;
}

export const StatusSistemView: React.FC<StatusSistemViewProps> = ({
  networkStatuses,
  onSyncRealFeeds,
  isSyncing = false,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [logs, setLogs] = useState<SystemLog[]>([]);

  const sources = [
    { key: 'BMKG', nama: 'BMKG InaTEWS', desc: 'Pusat peringatan dini tsunami resmi Indonesia.' },
    { key: 'USGS', nama: 'USGS', desc: 'Jaringan seismik global Amerika Serikat.' },
    { key: 'EMSC', nama: 'EMSC', desc: 'Pusat Seismologi Eropa-Mediterania.' },
  ] as const;
  const connected = sources.filter((s) => networkStatuses?.[s.key]?.online).length;
  const checked = sources.some((s) => networkStatuses?.[s.key]?.lastSynced);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (onSyncRealFeeds) {
        onSyncRealFeeds();
      }

      // Run live probe
      const res = await fetchAllActiveSeismicFeeds({ bmkg: true, usgs: true, emsc: true });
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
      
      const newLogs: SystemLog[] = [
        {
          id: `log-bmkg-${Date.now()}`,
          waktu: timeStr,
          kategori: 'Data',
          pesan: `BMKG InaTEWS: ${res.statuses.BMKG.online ? 'Online' : 'Offline'} (${res.statuses.BMKG.latencyMs}ms) - ${res.statuses.BMKG.eventCount} gempa aktif di-parse`,
          status: res.statuses.BMKG.online ? 'Berhasil' : 'Gagal',
        },
        {
          id: `log-usgs-${Date.now()}`,
          waktu: timeStr,
          kategori: 'Data',
          pesan: `USGS Seismology: ${res.statuses.USGS.online ? 'Online' : 'Offline'} (${res.statuses.USGS.latencyMs}ms) - ${res.statuses.USGS.eventCount} gempa aktif di-parse`,
          status: res.statuses.USGS.online ? 'Berhasil' : 'Gagal',
        },
        {
          id: `log-emsc-${Date.now()}`,
          waktu: timeStr,
          kategori: 'Data',
          pesan: `EMSC Europe: ${res.statuses.EMSC.online ? 'Online' : 'Offline'} (${res.statuses.EMSC.latencyMs}ms) - ${res.statuses.EMSC.eventCount} gempa aktif di-parse`,
          status: res.statuses.EMSC.online ? 'Berhasil' : 'Gagal',
        }
      ];

      setLogs(prev => [...newLogs, ...prev]);
    } catch (err) {
      console.warn('Refresh error:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-600">
              <Activity className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Status Sistem & Jejaring Seismik</h2>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Pemantauan langsung ketersediaan feed seismik, latensi gateway BMKG InaTEWS, USGS, dan EMSC.
          </p>
        </div>

        <button
          id="btn-refresh-system-status"
          onClick={handleRefresh}
          disabled={isRefreshing || isSyncing}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-900 hover:bg-slate-800 text-white transition-all shadow-xs shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isRefreshing || isSyncing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing || isSyncing ? 'Menguji Jaringan...' : 'Uji Koneksi Jejaring'}</span>
        </button>
      </div>

      <div
        role="status"
        className={`p-6 rounded-2xl text-white shadow-sm flex items-center gap-4 ${
          connected === 3 ? 'bg-emerald-700' : connected > 0 ? 'bg-amber-700' : 'bg-slate-800'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-7 h-7 text-white" />
        </div>
        <span className="font-extrabold text-base tracking-wide">
          {!checked ? 'Memeriksa sambungan ke sumber gempa' : `${connected} dari 3 sumber gempa tersambung`}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {sources.map((source) => {
          const status = networkStatuses?.[source.key];
          return (
            <div key={source.key} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800">{source.nama}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  status?.online ? 'text-emerald-800 bg-emerald-50' : 'text-slate-700 bg-slate-100'
                }`}>
                  {status?.online ? 'Tersambung' : status?.lastSynced ? 'Terputus' : 'Memeriksa'}
                </span>
              </div>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-black text-slate-900">
                  {status?.online ? `${(status.latencyMs / 1000).toFixed(1)}s` : '-'}
                </span>
                <span className="text-xs text-slate-600 font-medium">{status?.online ? `${status.eventCount} gempa` : ''}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">{source.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-sm text-slate-900">Log Aktivitas Sistem</h4>
          <span className="text-xs text-slate-400 font-medium">10 log terbaru</span>
        </div>
        {logs.length === 0 && (
          <p className="text-xs text-slate-600">Belum ada log. Tekan "Uji Koneksi Jejaring" untuk memeriksa sumber.</p>
        )}
        <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
          {logs.slice(0, 10).map((log) => (
            <div key={log.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
              <div className="flex items-center gap-3">
                <span className="text-slate-400 font-mono text-[11px] shrink-0">{log.waktu}</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold text-[10px] shrink-0">
                  {log.kategori}
                </span>
                <span className="text-slate-700 font-medium truncate max-w-sm sm:max-w-md">{log.pesan}</span>
              </div>
              <span className={`font-bold text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                log.status === 'Berhasil' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
              }`}>
                {log.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
