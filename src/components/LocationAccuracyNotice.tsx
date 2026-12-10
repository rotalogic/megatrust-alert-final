import React from 'react';
import { MapPinned } from 'lucide-react';
import { t } from '../i18n';
import type { UserLocation } from '../types';

/** Above this a GPS reading cannot be told apart from a nearby town, so the person should check it. */
export const ACCURACY_NOTICE_M = 100;

interface LocationAccuracyNoticeProps {
  location: UserLocation;
  onSetManually: () => void;
}

/** A laptop without a GPS chip gets a position from Wi-Fi or the network, which can be a town away. */
export const LocationAccuracyNotice: React.FC<LocationAccuracyNoticeProps> = ({ location, onSetManually }) => {
  const accuracy = location.accuracyMeters;
  if (!location.isRealGps || accuracy === undefined || accuracy <= ACCURACY_NOTICE_M) return null;

  const rounded = accuracy >= 1000 ? `${(accuracy / 1000).toFixed(1)} km` : `${accuracy} m`;

  return (
    <div role="note" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-tone-amber-100">
      <MapPinned className="w-5 h-5 shrink-0" />
      <p className="flex-1 min-w-48 leading-relaxed">
        {t('Posisi ini perkiraan dari jaringan, bisa meleset sekitar {akurasi}. Perangkat tanpa chip GPS (kebanyakan laptop) paling sering begini. Bila tidak sesuai, atur lokasi manual atau geser pin merah di peta.', { akurasi: rounded })}
      </p>
      <button
        type="button"
        onClick={onSetManually}
        className="min-h-11 px-4 rounded-xl border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 font-bold cursor-pointer"
      >
        {t('Atur lokasi manual')}
      </button>
    </div>
  );
};
