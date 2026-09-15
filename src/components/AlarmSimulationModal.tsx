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
import { Earthquake } from '../types';

interface AlarmSimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  earthquake: Earthquake;
  onNavigateToMap: () => void;
}

export const AlarmSimulationModal: React.FC<AlarmSimulationModalProps> = ({
  isOpen,
  onClose,
  earthquake,
  onNavigateToMap,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);

  useEffect(() => {
    if (isOpen) {
      setIsPlaying(true);
      setSecondsLeft(30);
      sirenPlayer.start(30, () => {
        setIsPlaying(false);
      });

      const interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        clearInterval(interval);
        sirenPlayer.stop();
      };
    } else {
      sirenPlayer.stop();
      setIsPlaying(false);
    }
  }, [isOpen]);

  const toggleSound = () => {
    if (isPlaying) {
      sirenPlayer.stop();
      setIsPlaying(false);
    } else {
      sirenPlayer.start(secondsLeft > 0 ? secondsLeft : 30, () => setIsPlaying(false));
      setIsPlaying(true);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden border-2 border-red-500">
        {/* Siren flash header bar */}
        <div className="bg-red-600 border-b border-red-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center animate-bounce">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-wide uppercase">PERINGATAN DARURAT</span>
                <span className="bg-white/20 text-xs px-2 py-0.5 rounded-full font-bold">
                  {secondsLeft}s
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-red-100 font-medium">
                <span>Sistem Peringatan Dini Gempa &amp; Tsunami</span>
                <span>•</span>
                <span className="font-bold underline decoration-white/40">
                  {sirenPlayer.getTone() === 'uploaded-siren'
                    ? 'Nada: Audio Unggahan Pengguna'
                    : sirenPlayer.getTone() === 'custom-file'
                    ? `Nada: ${sirenPlayer.getCustomAudioInfo().fileName || 'Audio Kustom'}`
                    : 'Nada: Sirine Sistem'}
                </span>
              </div>
            </div>
          </div>
          <button
            id="btn-close-alarm-modal"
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
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-red-600 text-white font-black text-2xl flex items-center justify-center shadow-md shadow-red-500/30 shrink-0">
                M {earthquake.magnitudo}
              </div>
              <div>
                <span className="text-[11px] font-extrabold text-red-600 uppercase tracking-wider">
                  POTENSI TSUNAMI AKTIF
                </span>
                <h3 className="font-extrabold text-slate-900 text-base leading-snug">
                  {earthquake.lokasi}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kedalaman {earthquake.kedalaman} • Sumber Resmi BMKG InaTEWS
                </p>
              </div>
            </div>
          </div>

          {/* Action guidance */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Instruksi Evakuasi Segera:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  1
                </div>
                <div>
                  <span className="font-bold text-slate-800">Tinggalkan Pantai</span>
                  <p className="text-slate-500 text-[11px] mt-0.5">Segera jauhi garis pantai tanpa menunggu air surut.</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  2
                </div>
                <div>
                  <span className="font-bold text-slate-800">Menuju Ketinggian</span>
                  <p className="text-slate-500 text-[11px] mt-0.5">Targetkan elevasi minimal ≥ 40 mdpl (Bukit Malimbu).</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  3
                </div>
                <div>
                  <span className="font-bold text-slate-800">Utamakan Jalan Kaki</span>
                  <p className="text-slate-500 text-[11px] mt-0.5">Hindari kendaraan bermotor yang memicu kemacetan.</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  4
                </div>
                <div>
                  <span className="font-bold text-slate-800">Bawa Tas Siaga</span>
                  <p className="text-slate-500 text-[11px] mt-0.5">Bawa dokumen penting, air minum, dan senter.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              id="btn-modal-toggle-sound"
              onClick={toggleSound}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm border transition-all ${
                isPlaying
                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isPlaying ? 'Heningkan Suara' : 'Bunyikan Alarm'}</span>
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
              <span>Buka Rute Evakuasi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
