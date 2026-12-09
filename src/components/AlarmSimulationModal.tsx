import React, { useEffect, useState } from 'react';
import { 
  AlertTriangle, 
  Volume2, 
  VolumeX, 
  CheckCircle, 
  MapPin, 
  ArrowRight, 
  X,
  Compass
} from 'lucide-react';
import { sirenPlayer } from '../utils/audio';
import { Earthquake, SafePoint } from '../types';
import { GoogleMapsLink } from './GoogleMapsLink';
import { tsunamiStatement } from '../../shared/quake';
import { t } from '../i18n';
import { placeText, coordinateText } from '../utils/quakeText';

interface AlarmSimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Null when the alarm is raised by hand before any quake data arrived. */
  earthquake: Earthquake | null;
  onNavigateToMap: () => void;
  safePoint?: SafePoint;
}

export const AlarmSimulationModal: React.FC<AlarmSimulationModalProps> = ({
  isOpen,
  onClose,
  earthquake,
  onNavigateToMap,
  safePoint,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsPlaying(true);
      sirenPlayer.start();
      return () => sirenPlayer.stop();
    }
    sirenPlayer.stop();
    setIsPlaying(false);
  }, [isOpen]);

  const toggleSound = () => {
    if (isPlaying) {
      sirenPlayer.stop();
      setIsPlaying(false);
    } else {
      sirenPlayer.start();
      setIsPlaying(true);
    }
  };

  if (!isOpen) return null;

  const hasTsunamiRisk = earthquake?.potensiTsunami ?? false;
  const steps = hasTsunamiRisk
    ? [
        [t('Tinggalkan Pantai'), t('Segera jauhi garis pantai tanpa menunggu air surut.')],
        [t('Menuju Ketinggian'), t('Targetkan elevasi minimal 40 mdpl.')],
        [t('Utamakan Jalan Kaki'), t('Hindari kendaraan bermotor yang memicu kemacetan.')],
        [t('Bawa Tas Siaga'), t('Bawa dokumen penting, air minum, dan senter.')],
      ]
    : [
        [t('Lindungi Kepala'), t('Merunduk, berlindung di bawah meja kokoh, dan berpegangan.')],
        [t('Keluar Setelah Guncangan'), t('Gunakan tangga, jauhi kaca, tiang, dan dinding retak.')],
        [t('Waspadai Pesisir'), t('Jika guncangan di pantai terasa kuat atau lama, tetap naik ke tempat tinggi.')],
        [t('Pantau BMKG'), t('Ikuti pembaruan resmi dan bersiap untuk gempa susulan.')],
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl max-h-full overflow-y-auto bg-panel rounded-2xl shadow-2xl border-2 border-red-500">
        {/* Siren flash header bar */}
        <div className="bg-red-700 border-b border-red-800 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center animate-bounce">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-wide uppercase">
                  {!earthquake ? t('Alarm manual') : earthquake.isDrill ? t('Simulasi latihan') : t('Peringatan darurat')}
                </span>
                <span className="bg-white/20 text-xs px-2 py-0.5 rounded-full font-bold">
                  {isPlaying ? t('Berulang') : t('Senyap')}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-red-100 font-medium">
                <span>{t('Sistem Peringatan Dini Gempa & Tsunami')}</span>
                <span>•</span>
                <span className="font-bold underline decoration-white/40">
                  {sirenPlayer.getTone() === 'uploaded-siren'
                    ? t('Nada: Sirine Standar')
                    : sirenPlayer.getTone() === 'custom-file'
                    ? t('Nada: {v}', { v: sirenPlayer.getCustomAudioInfo().fileName || 'Audio Kustom' })
                    : t('Nada: Sirine Sistem')}
                </span>
              </div>
            </div>
          </div>
          <button
            id="btn-close-alarm-modal"
            aria-label={t('Tutup peringatan')}
            onClick={() => {
              sirenPlayer.stop();
              onClose();
            }}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Big Alert Banner */}
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 flex items-center justify-between">
            {earthquake ? (
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-red-600 text-white font-black text-lg whitespace-nowrap flex items-center justify-center shadow-md shadow-red-500/30 shrink-0">
                  M {earthquake.magnitudo}
                </div>
                <div>
                  <span className="text-[11px] font-extrabold text-tone-red-200 uppercase tracking-wider">
                    {tsunamiStatement(earthquake, t).title}
                  </span>
                  <h3 className="font-extrabold text-fg text-base leading-snug">
                    {placeText(earthquake.lokasi)}
                  </h3>
                  <p className="text-xs text-fg-3 mt-0.5">
                    {t('{waktu} ({waktuRelatif}) • Kedalaman {kedalaman} • Sumber {sumber}', { waktu: earthquake.waktu, waktuRelatif: earthquake.waktuRelatif, kedalaman: earthquake.kedalaman, sumber: earthquake.sumber })}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm font-bold text-fg">
                {t('Belum ada data gempa. Alarm ini Anda nyalakan sendiri.')}
              </p>
            )}
          </div>

          {/* Action guidance */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-4">
              {hasTsunamiRisk ? t('Instruksi Evakuasi Segera:') : t('Langkah Keselamatan:')}
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {steps.map(([title, detail], index) => (
                <li key={title} className="p-3 rounded-xl bg-panel-raised border border-line flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-red-500/20 text-tone-red-200 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <div>
                    <span className="font-bold text-fg">{title}</span>
                    <p className="text-fg-3 text-[11px] mt-0.5">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <GoogleMapsLink
            onDark
            destination={safePoint}
            onClick={() => {
              // Whoever opens directions has heard the alarm; the steps stay on screen.
              sirenPlayer.stop();
              setIsPlaying(false);
            }}
          />

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              id="btn-modal-toggle-sound"
              onClick={toggleSound}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm border transition-all ${
                isPlaying
                  ? 'bg-amber-500/10 text-tone-amber-100 border-amber-400/50 hover:bg-amber-500/20'
                  : 'bg-panel-raised text-fg-2 border-line hover:bg-ink'
              }`}
            >
              {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isPlaying ? t('Heningkan Suara') : t('Bunyikan Alarm')}</span>
            </button>

            <button
              id="btn-modal-open-route"
              onClick={() => {
                sirenPlayer.stop();
                onClose();
                onNavigateToMap();
              }}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-500/25 transition-all"
            >
              <Compass className="w-4 h-4" />
              <span>{t('Buka Peta')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
