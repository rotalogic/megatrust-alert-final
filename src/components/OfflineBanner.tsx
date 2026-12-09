import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { t } from '../i18n';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div role="status" className="px-4 py-2.5 bg-amber-500/20 border-b border-amber-400/50 text-tone-amber-100 text-xs font-semibold flex items-start gap-2">
      <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        {t('Tidak ada sambungan internet. Panduan evakuasi, tas siaga, titik aman yang sudah dimuat, dan alarm tetap bisa dibuka. Data gempa terbaru dan peta belum bisa dimuat. Timer SOS yang sudah berjalan tetap dipantau server, tetapi tidak bisa dibatalkan dari sini sampai sambungan kembali.')}
      </p>
    </div>
  );
};
