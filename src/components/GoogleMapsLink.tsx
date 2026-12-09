import React from 'react';
import { Navigation } from 'lucide-react';
import { SafePoint } from '../types';
import { t } from '../i18n';

/**
 * Maps URLs open the Google Maps app on phones. No start point is sent, so
 * Maps works from the device's own position.
 */
const mapsUrl = (destination?: SafePoint) =>
  destination
    ? `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=walking`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t('tempat evakuasi tsunami'))}`;

interface GoogleMapsLinkProps {
  /** Without a known point, Maps searches for evacuation places nearby. */
  destination?: SafePoint;
  onClick?: () => void;
  /** Hint text colour for a dark card. */
  onDark?: boolean;
}

export const GoogleMapsLink: React.FC<GoogleMapsLinkProps> = ({ destination, onClick, onDark = false }) => (
  <div className="space-y-1.5">
    <a
      href={mapsUrl(destination)}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      className={`w-full min-h-11 px-4 py-2.5 rounded-xl text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-colors ${onDark ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-blue-600 hover:bg-blue-700'}`}
    >
      <Navigation className="w-4 h-4 shrink-0" />
      <span>{destination ? t('Arahkan lewat Google Maps') : t('Cari Tempat Evakuasi di Google Maps')}</span>
    </a>
    {!destination && (
      <p className={`text-[11px] leading-relaxed ${onDark ? 'text-slate-300' : 'text-slate-600'}`}>
        {t('Hasil pencarian Google belum dicek oleh aplikasi ini. Utamakan rambu evakuasi dan tanah tinggi.')}
      </p>
    )}
  </div>
);
