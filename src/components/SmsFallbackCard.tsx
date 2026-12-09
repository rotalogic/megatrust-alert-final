import React, { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { api } from '../utils/api';
import { t } from '../i18n';

type SmsState = 'checking' | 'off' | 'on' | 'unknown';

export const SmsFallbackCard: React.FC = () => {
  const [state, setState] = useState<SmsState>('checking');

  useEffect(() => {
    let cancelled = false;
    api<{ enabled: boolean }>('/sms/status')
      .then((data) => !cancelled && setState(data.enabled ? 'on' : 'off'))
      .catch(() => !cancelled && setState('unknown'));
    return () => {
      cancelled = true;
    };
  }, []);

  const label = { checking: t('Memeriksa'), off: t('Mati'), on: t('Aktif'), unknown: t('Tidak diketahui') }[state];
  const tone = state === 'on' ? 'bg-emerald-500/20 text-emerald-100' : 'bg-ink text-white';

  return (
    <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-4 h-4 text-red-300" />
          <h4 className="font-extrabold text-sm text-white">{t('SMS Cadangan untuk SOS')}</h4>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${tone}`}>{label}</span>
      </div>

      {state === 'on' ? (
        <p className="text-xs text-slate-300 leading-relaxed">
          {t('Bila Telegram atau WhatsApp gagal, atau kontak tidak punya saluran otomatis, server mengirim SOS lewat SMS ke nomor kontak. Penyedia SMS bisa menarik biaya, dan status "diterima" berarti penyedia menerima pesan, bukan bahwa kontak sudah membacanya.')}
        </p>
      ) : state === 'off' ? (
        <p className="text-xs text-slate-300 leading-relaxed">
          {t('Fitur ini mati di server ini, jadi SOS tidak dikirim lewat SMS. Kontak tanpa Telegram atau WhatsApp otomatis hanya menerima pesan bila seseorang menekan tombol WhatsApp di layar SOS. Pemilik server bisa menyalakannya dengan pengaturan penyedia SMS.')}
        </p>
      ) : (
        <p className="text-xs text-slate-300 leading-relaxed">
          {state === 'checking' ? t('Memeriksa status server.') : t('Status server tidak bisa dibaca sekarang, jadi anggap SMS belum aktif.')}
        </p>
      )}
    </div>
  );
};
