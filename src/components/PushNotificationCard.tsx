import React from 'react';
import { BellRing, Loader2 } from 'lucide-react';
import { PushState, usePushNotifications } from '../hooks/usePushNotifications';
import { UserLocation } from '../types';

const STATUS: Record<PushState, { label: string; tone: string; detail: string }> = {
  checking: { label: 'Memeriksa', tone: 'bg-slate-100 text-slate-800', detail: 'Memeriksa dukungan perangkat dan server.' },
  unsupported: {
    label: 'Tidak didukung',
    tone: 'bg-slate-200 text-slate-900',
    detail: 'Browser ini tidak mendukung notifikasi latar belakang. Peringatan gempa hanya muncul selama aplikasi terbuka.',
  },
  'needs-install': {
    label: 'Pasang dulu',
    tone: 'bg-amber-100 text-amber-900',
    detail: 'Di iPhone dan iPad, notifikasi hanya bekerja setelah aplikasi dipasang ke layar utama (Bagikan, lalu Tambah ke Layar Utama). Sebelum itu, peringatan hanya muncul selama aplikasi terbuka.',
  },
  'dev-build': {
    label: 'Versi pengembangan',
    tone: 'bg-slate-200 text-slate-900',
    detail: 'Notifikasi latar belakang hanya tersedia pada build produksi.',
  },
  'server-off': {
    label: 'Server belum aktif',
    tone: 'bg-slate-200 text-slate-900',
    detail: 'Server ini belum diberi kunci VAPID, jadi notifikasi latar belakang mati. Peringatan gempa hanya muncul selama aplikasi terbuka.',
  },
  blocked: {
    label: 'Diblokir',
    tone: 'bg-red-100 text-red-900',
    detail: 'Izin notifikasi untuk situs ini ditolak. Buka pengaturan situs di browser untuk mengizinkannya, lalu muat ulang.',
  },
  off: {
    label: 'Mati',
    tone: 'bg-slate-100 text-slate-800',
    detail: 'Aktifkan agar server mengirim notifikasi saat ada gempa yang memenuhi ambang Anda, walau aplikasi ditutup.',
  },
  on: {
    label: 'Aktif',
    tone: 'bg-emerald-100 text-emerald-900',
    detail: 'Server memantau BMKG dan USGS tiap menit dan mengirim notifikasi ke perangkat ini bila gempa memenuhi ambang magnitudo dan radius Anda.',
  },
};

export const PushNotificationCard: React.FC<{ userLocation: UserLocation }> = ({ userLocation }) => {
  const { state, message, busy, hasPlace, enable, disable, sendTest } = usePushNotifications(userLocation);
  const status = STATUS[state];
  const canToggle = state === 'off' || state === 'on';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BellRing className="w-4 h-4 text-red-600" />
          <h4 className="font-extrabold text-sm text-slate-900">Notifikasi Saat Aplikasi Ditutup</h4>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${status.tone}`}>{status.label}</span>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">{status.detail}</p>

      {canToggle && (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Server menyimpan lokasi Anda dibulatkan sekitar 1 km untuk menilai jarak gempa. Data ini dihapus saat Anda mematikan notifikasi.
            Isi notifikasi hanya jarak dan sumber; keterangan tsunami resmi dibaca di aplikasi.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={state === 'on' ? disable : enable}
              disabled={busy || (state === 'off' && !hasPlace)}
              className="min-h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{state === 'on' ? 'Matikan Notifikasi' : 'Aktifkan Notifikasi'}</span>
            </button>
            {state === 'on' && (
              <button
                type="button"
                onClick={sendTest}
                disabled={busy}
                className="min-h-11 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed text-slate-800 text-xs font-bold cursor-pointer"
              >
                Kirim Pesan Uji
              </button>
            )}
          </div>
          {state === 'off' && !hasPlace && (
            <p className="text-[11px] text-amber-900 font-semibold">Pilih lokasi atau gunakan GPS dulu agar server tahu gempa mana yang dekat.</p>
          )}
        </div>
      )}

      {message && (
        <p role="status" className="text-xs font-semibold text-slate-800">
          {message}
        </p>
      )}
    </div>
  );
};
