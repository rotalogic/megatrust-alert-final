import React, { useState, useEffect, useRef } from 'react';
import { 
  BellRing, 
  Volume2, 
  VolumeX, 
  Vibrate, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Play, 
  Square, 
  RotateCcw, 
  Sparkles, 
  ShieldCheck,
  Smartphone,
  Trash2
} from 'lucide-react';
import { sirenPlayer } from '../utils/audio';
import { DrillRecord } from '../types';
import { formatWib } from '../../shared/sos';
import { t } from '../i18n';

function loadDrills(key: string): DrillRecord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export const LatihanView: React.FC<{ userId: string }> = ({ userId }) => {
  const storageKey = `megatrust_drills_${userId}`;
  const [isRunning, setIsRunning] = useState(false);
  const [drillDuration, setDrillDuration] = useState(30); // seconds
  const [countdown, setCountdown] = useState(30);
  const [selectedScenario, setSelectedScenario] = useState('tsunami');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrateEnabled, setVibrateEnabled] = useState(true);
  const [fullscreenAlert, setFullscreenAlert] = useState(true);
  const [drillLogs, setDrillLogs] = useState<DrillRecord[]>(() => loadDrills(storageKey));
  const startedAt = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(drillLogs));
    } catch {
      // Storage is full or blocked: the history then lasts until the page closes.
    }
  }, [storageKey, drillLogs]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => setCountdown((prev) => Math.max(prev - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (isRunning && countdown === 0) handleStopDrill(true);
  }, [isRunning, countdown]);

  const handleStartDrill = () => {
    startedAt.current = Date.now();
    setCountdown(drillDuration);
    setIsRunning(true);

    if (soundEnabled) {
      sirenPlayer.start(drillDuration);
    }

    if (vibrateEnabled && 'vibrate' in navigator) {
      navigator.vibrate([1000, 500, 1000, 500, 1500]);
    }
  };

  const handleStopDrill = (completed = false) => {
    setIsRunning(false);
    sirenPlayer.stop();
    if ('vibrate' in navigator) navigator.vibrate(0);

    const elapsed = Math.min(Math.round((Date.now() - startedAt.current) / 1000), drillDuration);
    const newRecord: DrillRecord = {
      id: `drill-${Date.now()}`,
      tanggal: formatWib(new Date()),
      skenario: selectedScenario === 'tsunami' ? t('Gempa + Potensi Tsunami (M 7.4)') : t('Gempa Darat Dangkal (M 6.2)'),
      durasi: t('{elapsed} detik', { elapsed }),
      hasil: completed ? 'Selesai' : 'Dibatalkan',
    };
    setDrillLogs((logs) => [newRecord, ...logs]);
  };

  return (
    <div className="space-y-6">
      {/* Top Disclaimer Banner - Exact match */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-amber-100 flex items-center justify-between gap-3 flex-wrap text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
          <span>
            <strong>{t('Mode Latihan Simulasi:')}</strong> {' '}{t('Ini adalah simulasi pengujian alarm dan kesiapsiagaan mandiri. Tidak ada gempa bumi sungguhan.')}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-amber-500/30 text-amber-100 font-extrabold text-[10px] shrink-0">
          {t('LATIHAN ≠ DARURAT')}
        </span>
      </div>

      {/* Main Grid: Siren Button Left (7 cols), Instructions Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {/* Central Siren Action Card */}
          <div className="bg-panel rounded-2xl border border-line p-8 shadow-xs text-center space-y-6 flex flex-col items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {t('Pusat Kontrol Simulasi')}
              </span>
              <h2 className="text-xl font-black text-white mt-1">
                {t('Uji Alarm Evakuasi Mandiri')}
              </h2>
              <p className="text-xs text-slate-300 mt-1 max-w-md">
                {t('Tekan tombol di bawah untuk membunyikan sirine bahaya, getaran perangkat, dan timer evakuasi.')}
              </p>
            </div>

            {/* Giant Interactive Button with ripple animations */}
            <div className="relative my-4">
              {isRunning && (
                <>
                  <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
                  <div className="absolute -inset-4 rounded-full bg-red-500/10 siren-active" />
                </>
              )}

              <button
                id="btn-giant-drill-siren"
                onClick={isRunning ? () => handleStopDrill(false) : handleStartDrill}
                className={`relative w-48 h-48 sm:w-56 sm:h-56 rounded-full flex flex-col items-center justify-center p-6 text-white font-black shadow-2xl transition-all transform active:scale-95 ${
                  isRunning
                    ? 'bg-gradient-to-tr from-amber-600 to-red-600 ring-8 ring-red-400/50 animate-pulse'
                    : 'bg-gradient-to-tr from-red-600 via-rose-600 to-red-500 hover:from-red-500 hover:to-rose-500 shadow-red-600/30'
                }`}
              >
                {isRunning ? (
                  <>
                    <Square className="w-10 h-10 mb-2 fill-white" />
                    <span className="text-2xl font-black tracking-tight">{countdown}s</span>
                    <span className="text-xs font-bold uppercase tracking-wider mt-1 text-red-100">
                      {t('Hentikan Latihan')}
                    </span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-12 h-12 mb-2" />
                    <span className="text-lg font-black tracking-wide uppercase">{t('MULAI LATIHAN')}</span>
                    <span className="text-[11px] font-medium text-red-100 mt-1">
                      {t('Bunyikan Sirine')}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Duration Selector */}
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <Clock className="w-4 h-4 text-slate-400" />
              <span>{t('Durasi Latihan:')}</span>
              <div className="flex gap-1.5">
                {[15, 30, 60, 120].map((d) => (
                  <button
                    key={d}
                    disabled={isRunning}
                    onClick={() => { setDrillDuration(d); setCountdown(d); }}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      drillDuration === d
                        ? 'bg-ink text-white font-black'
                        : 'bg-panel-raised text-slate-300 hover:bg-ink'
                    }`}
                  >
                    {d < 60 ? `${d}s` : `${d / 60}m`}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Feature Toggles */}
            <div className="w-full pt-4 border-t border-line grid grid-cols-2 sm:grid-cols-3 gap-3 text-left">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-line bg-panel-raised cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="rounded text-red-300 focus:ring-red-500 w-4 h-4"
                />
                <span className="font-bold text-white">{t('Suara Alarm')}</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-line bg-panel-raised cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={vibrateEnabled}
                  onChange={(e) => setVibrateEnabled(e.target.checked)}
                  className="rounded text-red-300 focus:ring-red-500 w-4 h-4"
                />
                <span className="font-bold text-white">{t('Getar Haptik')}</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-line bg-panel-raised cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={fullscreenAlert}
                  onChange={(e) => setFullscreenAlert(e.target.checked)}
                  className="rounded text-red-300 focus:ring-red-500 w-4 h-4"
                />
                <span className="font-bold text-white">{t('Layar Darurat')}</span>
              </label>
            </div>
          </div>

          {/* Skenario Latihan Cards */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-white">{t('Pilihan Skenario Latihan')}</h4>
            <div className="space-y-2">
              <button
                onClick={() => setSelectedScenario('tsunami')}
                disabled={isRunning}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all ${
                  selectedScenario === 'tsunami'
                    ? 'border-red-500 bg-red-500/10 shadow-xs'
                    : 'border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-white">{t('Gempa Megathrust + Potensi Tsunami (M 7.4)')}</span>
                  <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-200 font-extrabold text-[10px]">{t('Tinggi')}</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {t('Simulasi gempa lepas pantai dengan peringatan tsunami 2 menit setelah guncangan.')}
                </p>
              </button>

              <button
                onClick={() => setSelectedScenario('darat')}
                disabled={isRunning}
                className={`w-full p-3.5 rounded-2xl border text-left transition-all ${
                  selectedScenario === 'darat'
                    ? 'border-amber-500 bg-amber-500/10 shadow-xs'
                    : 'border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-white">{t('Gempa Daratan Dangkal (M 6.2)')}</span>
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 font-extrabold text-[10px]">{t('Sedang')}</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {t('Simulasi gempa darat fokus pada perlindungan diri (Drop, Cover, Hold On) dan bangunan roboh.')}
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Right Instructions & Log History (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Langkah Latihan */}
          <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-white">{t('Prosedur Saat Alarm Berbunyi')}</h4>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-red-500/20 text-red-200 font-bold text-[11px] flex items-center justify-center shrink-0">1</span>
                <span>{t('Jangan panik, segera lakukan "Merunduk, Berlindung, Bertahan".')}</span>
              </div>
              <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-red-500/20 text-red-200 font-bold text-[11px] flex items-center justify-center shrink-0">2</span>
                <span>{t('Matikan kompor dan sakelar listrik bila memungkinkan.')}</span>
              </div>
              <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-red-500/20 text-red-200 font-bold text-[11px] flex items-center justify-center shrink-0">3</span>
                <span>{t('Bawa Tas Siaga Bencana dan bergegas keluar melalui jalur evakuasi aman.')}</span>
              </div>
              <div className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-red-500/20 text-red-200 font-bold text-[11px] flex items-center justify-center shrink-0">4</span>
                <span>{t('Hitung waktu yang diperlukan untuk mencapai titik aman di sekitar rumah.')}</span>
              </div>
            </div>
          </div>

          {/* Riwayat Latihan Table */}
          <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-sm text-white">{t('Catatan Riwayat Latihan')}</h4>
              <button
                onClick={() => setDrillLogs([])}
                className="text-[11px] text-slate-400 hover:text-red-300 flex items-center gap-1 font-semibold"
                title={t('Hapus riwayat')}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('Hapus')}</span>
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {drillLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl border border-line bg-panel-raised flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-white">{log.skenario}</div>
                    <div className="text-[10px] text-slate-400">{t('{tanggal} • Durasi: {durasi}', { tanggal: log.tanggal, durasi: log.durasi })}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                    log.hasil === 'Selesai' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-ink text-slate-300'
                  }`}>
                    {t(log.hasil)}
                  </span>
                </div>
              ))}
              {drillLogs.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">{t('Belum ada rekaman latihan.')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
