import React from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  Clock, 
  Radio, 
  Share2, 
  CheckCircle2, 
  RotateCcw,
  Send,
  ExternalLink,
  MapPin
} from 'lucide-react';
import { formatTimeLeft } from '../utils/deadManSwitch';
import { EmergencyContact, UserLocation, SosDispatchRecord } from '../types';

interface SafetyCheckinBannerProps {
  status: 'idle' | 'counting' | 'safe' | 'dispatched';
  secondsLeft: number;
  durationSeconds: number;
  onConfirmSafe: () => void;
  onStartCountdown: (seconds?: number) => void;
  onTestImmediateSos: () => void;
  userLocation: UserLocation;
  contacts: EmergencyContact[];
  lastDispatch?: SosDispatchRecord | null;
}

export const SafetyCheckinBanner: React.FC<SafetyCheckinBannerProps> = ({
  status,
  secondsLeft,
  durationSeconds,
  onConfirmSafe,
  onStartCountdown,
  onTestImmediateSos,
  userLocation,
  contacts,
  lastDispatch,
}) => {
  const durationHours = Math.round(durationSeconds / 3600);

  if (status === 'idle') {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs text-slate-900">
                Otomatisasi Kontak Darurat (Dead Man's Switch {durationHours} Jam)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Siaga Otomatis
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Jika terjadi gempa dan tombol "Saya Aman" tidak ditekan dalam {durationHours} jam, sistem akan otomatis mengirim koordinat GPS ke {contacts.length} kontak darurat.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id="btn-start-manual-safety-check"
            onClick={() => onStartCountdown(durationSeconds)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            Aktifkan Timer Sekarang
          </button>
          <button
            id="btn-test-quick-countdown"
            onClick={() => onStartCountdown(30)}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors"
            title="Mulai countdown 30 detik untuk demonstrasi cepat"
          >
            Demo 30 Detik
          </button>
        </div>
      </div>
    );
  }

  if (status === 'counting') {
    const isCritical = secondsLeft < 600; // < 10 mins or test mode
    return (
      <div className={`rounded-2xl border p-4 shadow-md transition-all ${
        isCritical 
          ? 'bg-red-50 border-red-300 ring-2 ring-red-400/50' 
          : 'bg-amber-50/90 border-amber-300'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isCritical ? 'bg-red-600 text-white animate-bounce' : 'bg-amber-500 text-white'
            }`}>
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-red-700">
                  PEMANTAUAN KESELAMATAN PASCA BENCANA
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white text-slate-900 border border-slate-200 text-[11px] font-black font-mono shadow-xs">
                  ⏱️ {formatTimeLeft(secondsLeft)} Tersisa
                </span>
              </div>
              <h4 className="text-sm font-black text-slate-900 mt-1 leading-snug">
                Konfirmasi Kondisi Anda: Tekan tombol "Saya Aman"
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Jika timer habis, koordinat GPS ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}) &amp; elevasi ({userLocation.elevasi} mdpl) akan otomatis dikirimkan ke kontak darurat via Telegram atau WhatsApp (kontak yang belum tersambung akan dibukakan jendela WhatsApp manual).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              id="btn-i-am-safe-confirm"
              onClick={onConfirmSafe}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all hover:scale-105 cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>SAYA AMAN</span>
            </button>

            <button
              id="btn-force-sos-now"
              onClick={onTestImmediateSos}
              className="px-3.5 py-3 rounded-xl bg-white text-red-700 border border-red-300 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="Kirimkan SOS darurat sekarang juga tanpa menunggu timer"
            >
              <Send className="w-4 h-4 text-red-600" />
              <span>Kirim SOS Sekarang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'safe') {
    return (
      <div className="bg-emerald-50 rounded-2xl border border-emerald-300 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-xs text-emerald-900">
              Kondisi Aman Berhasil Dikonfirmasi!
            </div>
            <p className="text-[11px] text-emerald-700 mt-0.5">
              Timer otomatis dihentikan. Pengiriman SOS darurat dibatalkan. Keluarga Anda dapat diinfokan bahwa Anda selamat.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onStartCountdown(durationSeconds)}
            className="px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100/50 flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mulai Ulang Pemantauan</span>
          </button>
        </div>
      </div>
    );
  }

  // status === 'dispatched'
  const hasil = lastDispatch?.hasilPengiriman || [];
  const otomatisBerhasil = hasil.filter(h => h.metode !== 'wa-manual' && h.berhasil).length;
  const otomatisGagal = hasil.filter(h => h.metode !== 'wa-manual' && !h.berhasil).length;
  const manual = hasil.filter(h => h.metode === 'wa-manual').length;
  const headline = otomatisBerhasil > 0
    ? `${otomatisBerhasil} Kontak Menerima Pesan Otomatis Tanpa Sentuhan Manusia`
    : manual > 0
    ? 'Jendela WhatsApp Dibuka, Perlu Ditekan "Kirim" Secara Manual'
    : 'Menunggu Kontak Darurat Diaktifkan (Lihat Pengaturan)';

  return (
    <div className="bg-red-600 text-white rounded-2xl border border-red-700 p-4 shadow-xl animate-in slide-in-from-top-3 duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white text-red-700 uppercase tracking-wider">
                SOS OTOMATIS TERKIRIM
              </span>
              <span className="text-xs text-red-200 font-medium">Waktu Habis (Tidak ada respons "Saya Aman")</span>
            </div>
            <h4 className="text-sm font-extrabold text-white mt-1">{headline}</h4>
            <p className="text-xs text-red-100 mt-0.5">
              Lokasi: {userLocation.nama} ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}) • Elevasi: {userLocation.elevasi} mdpl
            </p>
            <p className="text-xs text-red-100 mt-0.5">
              Sirine akan berbunyi ulang otomatis setiap 15 menit sampai Anda menekan "Saya Sudah Aman Sekarang".
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={onConfirmSafe}
            className="px-4 py-2.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 font-extrabold text-xs flex items-center gap-1.5 shadow-md transition-all"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Saya Sudah Aman Sekarang</span>
          </button>

          <button
            onClick={onTestImmediateSos}
            className="px-3.5 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-white border border-red-500 font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Kirim Ulang SOS</span>
          </button>
        </div>
      </div>

      {hasil.length > 0 && (
        <div className="mt-3.5 pt-3.5 border-t border-red-500/60 space-y-1.5">
          {hasil.map((h, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              {h.berhasil ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              )}
              <span className="font-bold text-white">{h.kontak}</span>
              <span className="text-red-100">
                {h.metode === 'telegram-otomatis'
                  ? (h.berhasil ? '• Otomatis via Telegram' : '• Gagal dikirim otomatis (Telegram)')
                  : h.metode === 'callmebot-otomatis'
                  ? (h.berhasil ? '• Otomatis via WhatsApp' : '• Gagal dikirim otomatis (WhatsApp)')
                  : '• Mode manual (wa.me)'}
              </span>
            </div>
          ))}
          {(otomatisGagal > 0 || manual > 0) && (
            <p className="text-[11px] text-red-100/90 pt-1">
              Hubungkan Telegram atau WhatsApp (CallMeBot) di Pengaturan &rarr; Kontak Darurat agar semua kontak menerima pesan 100% otomatis.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
