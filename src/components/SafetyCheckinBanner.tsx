import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Loader2, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { formatDuration, formatTimeLeft, summarizeReach, whatsappLink } from '../../shared/sos';
import type { SosStatus } from '../../shared/sos';
import type { QuakeCriteria } from '../../shared/quake';
import type { SosTimer } from '../hooks/useSosTimer';
import type { EmergencyContact } from '../types';
import { t } from '../i18n';

interface SafetyCheckinBannerProps {
  sos: SosTimer;
  durationSeconds: number;
  contacts: EmergencyContact[];
  botToken: string;
  contactsReady: boolean;
  autoTrigger: QuakeCriteria | 'off' | 'no-location' | 'no-feed';
  onConfirmSafe: () => void;
  onStartCountdown: (seconds?: number) => void;
  onSendNow: () => void;
  onOpenContacts: () => void;
}

const HEADLINES: Record<SosStatus, { badge: string; title: string }> = {
  'Terkirim Otomatis': { badge: 'SOS TERKIRIM', title: 'Semua kontak darurat sudah menerima pesan' },
  'Terkirim Sebagian': { badge: 'SOS TERKIRIM SEBAGIAN', title: 'Sebagian kontak belum menerima pesan' },
  'Gagal Terkirim': { badge: 'SOS BELUM TERKIRIM', title: 'Pengiriman otomatis gagal. Hubungi kontak Anda langsung' },
  'Belum Terkonfirmasi': { badge: 'SOS BELUM PASTI', title: 'Server tidak terjangkau, penerimaan belum bisa dipastikan' },
  'Tidak Ada Kontak Otomatis': { badge: 'SOS BELUM TERKIRIM', title: 'Tidak ada kontak otomatis. Kirim sendiri lewat tombol di bawah' },
};

export const SafetyCheckinBanner: React.FC<SafetyCheckinBannerProps> = ({
  sos,
  durationSeconds,
  contacts,
  botToken,
  contactsReady,
  autoTrigger,
  onConfirmSafe,
  onStartCountdown,
  onSendNow,
  onOpenContacts,
}) => {
  const reach = summarizeReach(contacts, botToken);
  const duration = formatDuration(durationSeconds);

  const reachWarning =
    !contactsReady || (reach.total > 0 && reach.manual === 0)
      ? null
      : reach.total === 0
      ? t('Belum ada kontak darurat. SOS tidak akan sampai ke siapa pun.')
      : reach.otomatis === 0
      ? t('Semua kontak masih manual. Kalau HP mati atau Anda pingsan, tidak ada yang menerima pesan.')
      : t('{manual} kontak masih manual dan tidak akan menerima pesan kalau HP mati.', { manual: reach.manual });

  const triggerNote =
    autoTrigger === 'off'
      ? t('Pemicu otomatis dimatikan di Pengaturan.')
      : autoTrigger === 'no-location'
      ? t('Pemicu otomatis belum bekerja: lokasi Anda belum terbaca.')
      : autoTrigger === 'no-feed'
      ? t('Pemicu otomatis belum bekerja: data gempa belum tersambung.')
      : t('Menyala otomatis saat ada gempa M {v} ke atas dalam {radiusKm} km, selama aplikasi terbuka.', { v: autoTrigger.minMagnitude.toFixed(1), radiusKm: autoTrigger.radiusKm });

  const warning = reachWarning && (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-tone-amber-100">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <p className="flex-1 min-w-48 text-xs font-bold">{reachWarning}</p>
      <button onClick={onOpenContacts} className="min-h-11 px-3 rounded-lg bg-panel border border-amber-400/50 text-tone-amber-100 hover:bg-panel-raised text-xs font-bold cursor-pointer">
        {t('Atur Kontak')}
      </button>
    </div>
  );

  if (sos.status === 'idle') {
    return (
      <div className="bg-panel rounded-2xl border border-line p-5 h-full">
        <div className="flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 text-tone-red-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-fg">{t('Timer SOS belum aktif ({duration})', { duration })}</p>
              <p className="text-xs text-fg-3 mt-1 leading-relaxed">
                {t('Kalau "Saya Aman" tidak ditekan sampai waktu habis, lokasi Anda dikirim ke {otomatis} kontak otomatis.', { otomatis: reach.otomatis })}
              </p>
              <p className={`text-xs mt-1 font-bold leading-relaxed ${autoTrigger === 'no-location' || autoTrigger === 'no-feed' ? 'text-tone-amber-300' : 'text-fg-3'}`}>
                {triggerNote}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn-start-manual-safety-check"
              onClick={() => onStartCountdown(durationSeconds)}
              className="min-h-11 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              {t('Aktifkan Timer Sekarang')}
            </button>
            <button
              id="btn-test-quick-countdown"
              onClick={() => onStartCountdown(30)}
              className="min-h-11 px-3.5 rounded-xl bg-panel hover:bg-panel-raised text-fg border border-line text-xs font-bold cursor-pointer"
              title={t('Pesan yang terkirim diberi label uji coba')}
            >
              {t('Uji Coba 30 Detik')}
            </button>
          </div>
        </div>
        {warning}
      </div>
    );
  }

  if (sos.status === 'counting') {
    return (
      <div className="rounded-2xl border border-amber-400/50 bg-panel p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black text-tone-red-300">{sos.isTest ? t('UJI COBA') : t('PEMANTAUAN KESELAMATAN')}</span>
              <span className="px-2 py-0.5 rounded-md bg-panel-raised border border-line text-fg text-[11px] font-black font-mono">
                {t('{formatTimeLeft} tersisa', { formatTimeLeft: formatTimeLeft(sos.secondsLeft) })}
              </span>
            </div>
            <h4 className="text-sm font-black text-fg mt-1">{t('Tekan "Saya Aman" sebelum waktu habis')}</h4>
            {sos.reason && <p className="text-xs font-bold text-tone-red-200 mt-0.5">{t('Dinyalakan otomatis: {reason}', { reason: sos.reason })}</p>}
            <p role="status" className={`text-xs mt-0.5 font-medium ${sos.serverBacked ? 'text-fg-3' : 'text-tone-red-300'}`}>
              {sos.serverBacked
                ? t('Tercatat di server: SOS tetap terkirim ke kontak otomatis walau HP ini mati.')
                : t('Belum tercatat di server. Biarkan halaman ini terbuka; kalau HP mati, SOS tidak terkirim.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              id="btn-i-am-safe-confirm"
              onClick={onConfirmSafe}
              className="min-h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5" />
              {t('SAYA AMAN')}
            </button>
            <button
              id="btn-force-sos-now"
              onClick={onSendNow}
              className="min-h-11 px-3.5 rounded-xl bg-panel text-tone-red-200 border border-red-400/50 hover:bg-panel-raised text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {t('Kirim SOS Sekarang')}
            </button>
          </div>
        </div>
        {warning}
      </div>
    );
  }

  if (sos.status === 'safe') {
    return (
      <div
        role="status"
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          sos.safePending ? 'bg-red-500/10 border-red-400/50' : 'bg-emerald-500/10 border-emerald-400/40'
        }`}
      >
        <div className="flex items-center gap-3">
          {sos.safePending ? (
            <Loader2 className="w-6 h-6 text-tone-red-300 animate-spin shrink-0" />
          ) : (
            <CheckCircle2 className="w-6 h-6 text-tone-emerald-300 shrink-0" />
          )}
          <div>
            <p className={`font-extrabold text-xs ${sos.safePending ? 'text-tone-red-100' : 'text-tone-emerald-100'}`}>
              {sos.safePending ? t('"Saya Aman" belum sampai ke server') : t('Anda sudah menyatakan aman')}
            </p>
            <p className={`text-[11px] mt-0.5 ${sos.safePending ? 'text-tone-red-200' : 'text-tone-emerald-200'}`}>
              {sos.safePending
                ? t('Mencoba lagi otomatis. Jangan tutup halaman, atau server tetap mengirim SOS.')
                : t('Timer berhenti dan tidak ada SOS yang akan dikirim.')}
            </p>
          </div>
        </div>
        <button
          onClick={() => onStartCountdown(durationSeconds)}
          className="min-h-11 px-3 rounded-xl bg-panel border border-line text-fg hover:bg-panel-raised text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t('Mulai Timer Baru')}
        </button>
      </div>
    );
  }

  const record = sos.record && sos.record.trigger !== 'test' ? sos.record : null;
  const headline = record && !sos.isSending ? HEADLINES[record.status] : { badge: 'MENGIRIM SOS', title: t('Menunggu hasil pengiriman') };

  return (
    <div role="alert" className="bg-red-700 text-white rounded-2xl p-4 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white text-red-800">
            {record?.isTest ? t('UJI COBA: {badge}', { badge: t(headline.badge) }) : t(headline.badge)}
          </span>
          <h4 className="text-sm font-extrabold mt-1.5">{t(headline.title)}</h4>
          <p className="text-xs text-red-100 mt-0.5">{t('Sirine berbunyi lagi setiap 15 menit sampai Anda menekan tombol aman.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button onClick={onConfirmSafe} className="min-h-11 px-4 rounded-xl bg-white text-emerald-800 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer">
            <ShieldCheck className="w-4 h-4" />
            {t('Saya Sudah Aman Sekarang')}
          </button>
          <button
            onClick={onSendNow}
            disabled={sos.isSending}
            className="min-h-11 px-3.5 rounded-xl bg-red-900 border border-red-400 font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {sos.isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {t('Kirim Ulang SOS')}
          </button>
        </div>
      </div>

      {record && (
        <ul className="mt-3.5 pt-3.5 border-t border-red-500 space-y-2">
          {record.results.map((result) => {
            const contact = contacts.find((c) => c.id === result.contactId);
            const link = !result.berhasil && contact ? whatsappLink(contact.nomor, record.message) : null;
            return (
              <li key={result.contactId} className="flex flex-wrap items-center gap-2 text-xs">
                {result.berhasil ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />}
                <span className="font-bold">{result.kontak}</span>
                <span className="text-red-100 flex-1 min-w-40">
                  {result.keterangan}
                  {result.bisaDicobaLagi && t(' Server mencoba lagi otomatis.')}
                </span>
                {link && (
                  <a href={link} target="_blank" rel="noopener noreferrer" className="min-h-11 px-3 rounded-lg bg-white text-red-800 font-bold inline-flex items-center">
                    {t('Kirim lewat WhatsApp')}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
