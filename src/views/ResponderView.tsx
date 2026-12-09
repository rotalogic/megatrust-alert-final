import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Users } from 'lucide-react';
import { api } from '../utils/api';
import type { ResponderCategory, ResponderSummary } from '../../shared/responder';

const REFRESH_MS = 30_000;

const CATEGORIES: { key: ResponderCategory; label: string; hint: string; tone: string }[] = [
  { key: 'aman', label: 'Saya Aman', hint: 'Sudah menekan "Saya Aman".', tone: 'bg-emerald-50 border-emerald-300 text-emerald-950' },
  { key: 'menunggu', label: 'Belum merespons', hint: 'Timer berjalan dan belum dikonfirmasi aman.', tone: 'bg-amber-50 border-amber-300 text-amber-950' },
  { key: 'sos', label: 'SOS terkirim', hint: 'Timer habis dan pesan SOS sudah dikirim.', tone: 'bg-red-50 border-red-300 text-red-950' },
  { key: 'belum', label: 'Belum ada status', hint: 'Berbagi aktif, tetapi tidak ada timer yang berjalan dalam 24 jam terakhir.', tone: 'bg-slate-50 border-slate-300 text-slate-900' },
];

const time = (ms: number) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const ResponderView: React.FC = () => {
  const [summary, setSummary] = useState<ResponderSummary | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api<{ summary: ResponderSummary; generatedAt: number }>('/responder/summary');
      setSummary(data.summary);
      setUpdatedAt(data.generatedAt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Data tidak bisa dimuat.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Dasbor Responder</h2>
            <p className="text-xs text-slate-600 leading-relaxed mt-1">
              Jumlah akun yang memilih berbagi status. Tidak ada nama, kontak, atau koordinat pasti di sini, dan wilayah hanya ditampilkan
              bila berisi {summary?.minGroup ?? 3} akun atau lebih.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={isLoading}
          className="min-h-11 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>Muat Ulang</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-900">
          {error}
        </p>
      )}

      {summary && (
        <>
          <p className="text-xs text-slate-200 font-semibold">
            {summary.total} akun berbagi status. Diperbarui {updatedAt ? time(updatedAt) : '-'}, otomatis tiap 30 detik. Angka hanya mencakup
            akun yang menyalakan berbagi; sisanya tidak terlihat sama sekali.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {CATEGORIES.map((c) => (
              <div key={c.key} className={`p-5 rounded-2xl border ${c.tone}`}>
                <div className="text-4xl font-black tracking-tight">{summary.counts[c.key]}</div>
                <div className="text-sm font-extrabold mt-1">{c.label}</div>
                <p className="text-xs mt-1 leading-relaxed">{c.hint}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100">
              <h3 className="font-extrabold text-base text-slate-900">Per wilayah (sel sekitar 28 km)</h3>
              {summary.inSmallAreas > 0 && (
                <p className="text-xs text-slate-600 mt-1">
                  {summary.inSmallAreas} akun berada di wilayah yang terlalu kecil untuk dirinci. Mereka tetap ada di angka di atas.
                </p>
              )}
            </div>
            {summary.areas.length === 0 ? (
              <p className="p-5 text-xs text-slate-700 leading-relaxed">
                Belum ada wilayah dengan {summary.minGroup} akun atau lebih, jadi belum ada rincian per wilayah.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 text-slate-800">
                      <th scope="col" className="px-4 py-3 font-extrabold">Wilayah</th>
                      {CATEGORIES.map((c) => (
                        <th key={c.key} scope="col" className="px-4 py-3 font-extrabold text-right">{c.label}</th>
                      ))}
                      <th scope="col" className="px-4 py-3 font-extrabold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.areas.map((area) => (
                      <tr key={area.label} className="border-t border-slate-100 text-slate-900">
                        <th scope="row" className="px-4 py-3 font-bold">{area.label}</th>
                        {CATEGORIES.map((c) => (
                          <td key={c.key} className="px-4 py-3 text-right font-semibold">{area.counts[c.key]}</td>
                        ))}
                        <td className="px-4 py-3 text-right font-black">{area.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
