import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Users } from 'lucide-react';
import { api } from '../utils/api';
import type { ResponderCategory, ResponderSummary } from '../../shared/responder';
import { t, locale } from '../i18n';

const REFRESH_MS = 30_000;

const CATEGORIES: { key: ResponderCategory; label: string; hint: string; tone: string }[] = [
  { key: 'aman', label: 'Saya Aman', hint: 'Sudah menekan "Saya Aman".', tone: 'bg-emerald-500/10 border-emerald-400/50 text-emerald-100' },
  { key: 'menunggu', label: 'Belum merespons', hint: 'Timer berjalan dan belum dikonfirmasi aman.', tone: 'bg-amber-500/10 border-amber-400/50 text-amber-100' },
  { key: 'sos', label: 'SOS terkirim', hint: 'Timer habis dan pesan SOS sudah dikirim.', tone: 'bg-red-500/10 border-red-400/50 text-red-100' },
  { key: 'belum', label: 'Belum ada status', hint: 'Berbagi aktif, tetapi tidak ada timer yang berjalan dalam 24 jam terakhir.', tone: 'bg-panel-raised border-line text-white' },
];

const time = (ms: number) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });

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
      setError(err instanceof Error ? err.message : t('Data tidak bisa dimuat.'));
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
      <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-ink text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-black text-white tracking-tight">{t('Dasbor Responder')}</h2>
            <p className="text-xs text-slate-300 leading-relaxed mt-1">
              {t('Jumlah akun yang memilih berbagi status. Tidak ada nama, kontak, atau koordinat pasti di sini, dan wilayah hanya ditampilkan bila berisi')}{' '} {summary?.minGroup ?? 3} {' '}{t('akun atau lebih.')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={isLoading}
          className="min-h-11 px-4 rounded-xl border border-line hover:bg-panel-raised disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>{t('Muat Ulang')}</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 text-xs font-bold text-red-100">
          {error}
        </p>
      )}

      {summary && (
        <>
          <p className="text-xs text-slate-200 font-semibold">
            {t('{total} akun berbagi status. Diperbarui', { total: summary.total })}{' '} {updatedAt ? time(updatedAt) : '-'}{t(', otomatis tiap 30 detik. Angka hanya mencakup akun yang menyalakan berbagi; sisanya tidak terlihat sama sekali.')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {CATEGORIES.map((c) => (
              <div key={c.key} className={`p-5 rounded-2xl border ${c.tone}`}>
                <div className="text-4xl font-black tracking-tight">{summary.counts[c.key]}</div>
                <div className="text-sm font-extrabold mt-1">{t(c.label)}</div>
                <p className="text-xs mt-1 leading-relaxed">{t(c.hint)}</p>
              </div>
            ))}
          </div>

          <div className="bg-panel rounded-2xl border border-line shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-line">
              <h3 className="font-extrabold text-base text-white">{t('Per wilayah (sel sekitar 28 km)')}</h3>
              {summary.inSmallAreas > 0 && (
                <p className="text-xs text-slate-300 mt-1">
                  {t('{inSmallAreas} akun berada di wilayah yang terlalu kecil untuk dirinci. Mereka tetap ada di angka di atas.', { inSmallAreas: summary.inSmallAreas })}
                </p>
              )}
            </div>
            {summary.areas.length === 0 ? (
              <p className="p-5 text-xs text-slate-200 leading-relaxed">
                {t('Belum ada wilayah dengan {minGroup} akun atau lebih, jadi belum ada rincian per wilayah.', { minGroup: summary.minGroup })}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-panel-raised text-white">
                      <th scope="col" className="px-4 py-3 font-extrabold">{t('Wilayah')}</th>
                      {CATEGORIES.map((c) => (
                        <th key={c.key} scope="col" className="px-4 py-3 font-extrabold text-right">{t(c.label)}</th>
                      ))}
                      <th scope="col" className="px-4 py-3 font-extrabold text-right">{t('Total')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.areas.map((area) => (
                      <tr key={area.label} className="border-t border-line text-white">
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
