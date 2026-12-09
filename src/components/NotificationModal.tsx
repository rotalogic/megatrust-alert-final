import React from 'react';
import { Bell, AlertTriangle, CheckCircle, Clock, X, ExternalLink } from 'lucide-react';
import { Earthquake } from '../types';
import { t } from '../i18n';
import { placeText, coordinateText } from '../utils/quakeText';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  earthquakes: Earthquake[];
  onSelectEarthquake: (eq: Earthquake) => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  earthquakes,
  onSelectEarthquake,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-slate-900/30 backdrop-blur-xs">
      <div className="w-full max-w-sm sm:max-w-md bg-panel rounded-2xl shadow-2xl border border-line overflow-hidden animate-in slide-in-from-top-4 duration-200">
        <div className="p-4 border-b border-line flex items-center justify-between bg-panel-raised">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-tone-red-300" />
            <h3 className="font-extrabold text-sm text-fg">{t('Notifikasi Peringatan')}</h3>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-tone-red-200">
              {t('{length} Gempa', { length: earthquakes.length })}
            </span>
          </div>
          <button
            id="btn-close-notifications"
            onClick={onClose}
            className="p-1 rounded-lg text-fg-4 hover:text-fg-3 hover:bg-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-[70vh] overflow-y-auto space-y-2.5 divide-y divide-line">
          {earthquakes.length === 0 && (
            <p className="p-3 text-xs text-fg-3">{t('Belum ada laporan gempa yang diterima.')}</p>
          )}
          {earthquakes.map((eq) => (
            <div
              key={eq.id}
              onClick={() => {
                onSelectEarthquake(eq);
                onClose();
              }}
              className="pt-2.5 first:pt-0 cursor-pointer p-2 rounded-xl hover:bg-panel-raised transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-md text-xs font-black ${
                    eq.magnitudo >= 7.0 
                      ? 'bg-red-600 text-white' 
                      : 'bg-amber-700 text-white'
                  }`}>
                    M {eq.magnitudo}
                  </span>
                  {eq.potensiTsunami && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-red-500/20 text-tone-red-200">
                      {t('POTENSI TSUNAMI')}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-fg-4 font-medium">
                  {eq.waktuRelatif}
                </span>
              </div>
              <p className="text-xs font-bold text-fg mt-1.5 leading-snug">
                {placeText(eq.lokasi)}
              </p>
              <p className="text-[11px] text-fg-3 mt-0.5">
                {t('Kedalaman {kedalaman} • Sumber {sumber}', { kedalaman: eq.kedalaman, sumber: eq.sumber })}
              </p>
            </div>
          ))}
        </div>

        <div className="p-3 bg-panel-raised border-t border-line text-center">
          <p className="text-[11px] text-fg-3">
            {t('Sumber data: BMKG, USGS, dan EMSC')}
          </p>
        </div>
      </div>
    </div>
  );
};
