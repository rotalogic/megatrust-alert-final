import React, { useEffect, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { api } from '../utils/api';

export const ResponderSharingCard: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<{ enabled: boolean }>('/sharing')
      .then((data) => !cancelled && setEnabled(data.enabled))
      .catch(() => !cancelled && setError('Pilihan berbagi tidak bisa dimuat.'));
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async () => {
    if (enabled === null) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ enabled: boolean }>('/sharing', 'PUT', { enabled: !enabled });
      setEnabled(data.enabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pilihan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <HeartHandshake className="w-4 h-4 text-red-600" />
          <h4 className="font-extrabold text-sm text-slate-900">Bagikan Status ke Responder</h4>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${enabled ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-900'}`}>
          {enabled === null ? 'Memeriksa' : enabled ? 'Aktif' : 'Mati'}
        </span>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        Bawaannya mati. Bila dinyalakan, responder yang ditunjuk pengelola server hanya melihat <strong>jumlah</strong> akun menurut status
        (Saya Aman, belum merespons, SOS terkirim) per wilayah sekitar 28 km. Nama, kontak, dan koordinat pasti Anda tidak dikirim, dan wilayah
        yang berisi kurang dari 3 akun tidak dirinci. Matikan kapan saja; Anda langsung hilang dari hitungan.
      </p>

      <button
        type="button"
        onClick={toggle}
        disabled={busy || enabled === null}
        aria-pressed={!!enabled}
        className="min-h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
      >
        {enabled ? 'Berhenti Berbagi' : 'Bagikan Status'}
      </button>

      {error && (
        <p role="alert" className="text-xs font-semibold text-red-900">
          {error}
        </p>
      )}
    </div>
  );
};
