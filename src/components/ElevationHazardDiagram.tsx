import React from 'react';
import { UserLocation, SafePoint, Earthquake } from '../types';
import { NO_POINT_ELEVATION, pointElevationShort } from '../utils/elevation';
import { t } from '../i18n';

interface ElevationHazardDiagramProps {
  userLocation: UserLocation;
  /** Without a known evacuation point only the user's own height is drawn. */
  destination?: SafePoint;
  earthquake: Earthquake | null;
}

type TsunamiCategory = 'AWAS' | 'SIAGA' | 'WASPADA' | 'TANPA PERINGATAN' | 'BELUM ADA DATA GEMPA';

/**
 * Estimasi tinggi limpasan gelombang (indikatif, bukan angka resmi BMKG).
 * Ambang batasnya mengikuti tiga kategori resmi InaTEWS: AWAS (> 3m),
 * SIAGA (0.5-3m), WASPADA (<= 0.5m). Magnitudo dipakai sebagai proksi
 * keparahan di atas ambang minimum M 7.0 yang memicu status AWAS.
 */
function estimateRunupMeters(earthquake: Earthquake | null): number {
  if (!earthquake?.potensiTsunami) return 0;
  return Math.min(3 + Math.max(earthquake.magnitudo - 7, 0) * 6, 25);
}

function classifyTsunami(earthquake: Earthquake | null, runupMeters: number): TsunamiCategory {
  if (!earthquake) return 'BELUM ADA DATA GEMPA';
  if (!earthquake.potensiTsunami) return 'TANPA PERINGATAN';
  if (runupMeters > 3) return 'AWAS';
  if (runupMeters >= 0.5) return 'SIAGA';
  return 'WASPADA';
}

const CATEGORY_STYLE: Record<TsunamiCategory, { text: string; dot: string }> = {
  AWAS: { text: 'text-red-200', dot: 'bg-red-600' },
  SIAGA: { text: 'text-amber-200', dot: 'bg-amber-500' },
  WASPADA: { text: 'text-amber-300', dot: 'bg-amber-400' },
  'TANPA PERINGATAN': { text: 'text-slate-200', dot: 'bg-slate-500' },
  'BELUM ADA DATA GEMPA': { text: 'text-slate-200', dot: 'bg-slate-400' },
};

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const CHART_TOP = 28;
const CHART_BOTTOM = 168;
const CHART_LEFT = 150;
const CHART_RIGHT = 780;
const SAMPLES = 28;

export const ElevationHazardDiagram: React.FC<ElevationHazardDiagramProps> = ({
  userLocation,
  destination: chosenDestination,
  earthquake,
}) => {
  // A point whose source states no elevation is not drawn: there is no height to plot.
  const destination = chosenDestination && chosenDestination.elevasi !== null ? chosenDestination : undefined;
  const destinationNotDrawn = chosenDestination && !destination ? chosenDestination : undefined;
  const runupMeters = estimateRunupMeters(earthquake);
  const category = classifyTsunami(earthquake, runupMeters);
  const style = CATEGORY_STYLE[category];

  const targetElevation = destination?.elevasi ?? userLocation.elevasi;
  const destinationLabel = destination ? pointElevationShort(destination) : null;
  const roundedMax = Math.max(60, Math.ceil((Math.max(targetElevation, 40, runupMeters) + 15) / 10) * 10);
  const yFor = (elevation: number) =>
    CHART_BOTTOM - (Math.min(elevation, roundedMax) / roundedMax) * (CHART_BOTTOM - CHART_TOP);

  // Only the two end elevations are data. The ease-in-out curve between them is a
  // drawing, which the caption below the chart says.
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES;
    const elevation = userLocation.elevasi + (targetElevation - userLocation.elevasi) * easeInOutQuad(t);
    const x = CHART_LEFT + t * (CHART_RIGHT - CHART_LEFT);
    return { x, y: yFor(elevation), elevation };
  });

  const terrainLinePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const terrainFillPath = `${terrainLinePath} L ${CHART_RIGHT},${CHART_BOTTOM} L ${CHART_LEFT},${CHART_BOTTOM} Z`;

  const hazardCrossing = points.find((p) => p.elevation >= runupMeters);
  const hazardEdgeX = runupMeters <= 0 ? CHART_LEFT : hazardCrossing ? hazardCrossing.x : CHART_RIGHT;

  const gridStep = roundedMax > 200 ? 100 : roundedMax > 80 ? 20 : 10;
  const gridLines: number[] = [];
  for (let e = 0; e <= roundedMax; e += gridStep) gridLines.push(e);

  const userPoint = points[0];
  const destPoint = points[points.length - 1];
  const isUserSafe = userLocation.elevasi >= 40;
  const seaSurfaceY = yFor(0);

  return (
    <div className="relative rounded-2xl bg-gradient-to-b from-sky-50 via-slate-50 to-slate-100 border border-line overflow-hidden">
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-panel/90 border border-line shadow-xs">
        <span className={`w-2 h-2 rounded-full ${style.dot} ${category === 'AWAS' ? 'animate-pulse' : ''}`} />
        <span className={`text-[10px] font-black tracking-wide ${style.text}`}>{t(category)}</span>
      </div>

      <svg viewBox="0 0 800 200" className="w-full h-56 px-1 py-1" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ehd-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0369a1" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="ehd-hazard" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dc2626" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="ehd-terrain" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
        </defs>

        {gridLines.map((e) => (
          <g key={e}>
            <line
              x1={CHART_LEFT}
              y1={yFor(e)}
              x2={CHART_RIGHT}
              y2={yFor(e)}
              stroke="#cbd5e1"
              strokeWidth="1"
              strokeDasharray={e === 0 ? undefined : '3 4'}
            />
            <text x={CHART_LEFT - 8} y={yFor(e) + 3} fill="#94a3b8" fontSize="9" fontWeight="700" textAnchor="end">
              {e}m
            </text>
          </g>
        ))}

        <path d={`M 0,${seaSurfaceY} L ${CHART_LEFT},${seaSurfaceY} L ${CHART_LEFT},${CHART_BOTTOM} L 0,${CHART_BOTTOM} Z`} fill="url(#ehd-sea)" />
        <path stroke="#e0f2fe" strokeWidth="1.5" fill="none" opacity="0.75">
          <animate
            attributeName="d"
            dur="3.5s"
            repeatCount="indefinite"
            values={`M 0,${seaSurfaceY + 4} Q 35,${seaSurfaceY} 75,${seaSurfaceY + 4} T 150,${seaSurfaceY + 4};M 0,${seaSurfaceY} Q 35,${seaSurfaceY + 5} 75,${seaSurfaceY} T 150,${seaSurfaceY};M 0,${seaSurfaceY + 4} Q 35,${seaSurfaceY} 75,${seaSurfaceY + 4} T 150,${seaSurfaceY + 4}`}
          />
        </path>

        {runupMeters > 0 && (
          <>
            <path
              d={`M 0,${seaSurfaceY} L 0,${yFor(runupMeters)} L ${hazardEdgeX.toFixed(1)},${yFor(runupMeters)} L ${CHART_LEFT},${seaSurfaceY} Z`}
              fill="url(#ehd-hazard)"
              className={category === 'AWAS' ? 'animate-pulse' : ''}
            />
            <line x1={0} y1={yFor(runupMeters)} x2={hazardEdgeX} y2={yFor(runupMeters)} stroke="#dc2626" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={6} y={yFor(runupMeters) - 6} fill="#dc2626" fontSize="10" fontWeight="800">
              {t('Estimasi limpasan ~{runupMeters}m ({category})', { runupMeters: runupMeters.toFixed(1), category: t(category) })}
            </text>
          </>
        )}

        <path d={terrainFillPath} fill="url(#ehd-terrain)" />
        <path d={terrainLinePath} stroke="#0f172a" strokeWidth="2.5" fill="none" strokeLinecap="round" />

        <line x1={CHART_LEFT} y1={yFor(40)} x2={CHART_RIGHT} y2={yFor(40)} stroke="#059669" strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={CHART_LEFT + 10} y={yFor(40) - 6} fill="#059669" fontSize="10" fontWeight="800">
          {t('Ambang aman ≥ 40 mdpl')}
        </text>

        <g transform={`translate(${userPoint.x.toFixed(1)}, ${userPoint.y.toFixed(1)})`}>
          <circle r="12" fill={isUserSafe ? 'rgba(16,185,129,0.2)' : 'rgba(220,38,38,0.25)'} className="animate-ping" />
          <circle r="5.5" fill={isUserSafe ? '#059669' : '#dc2626'} stroke="#fff" strokeWidth="1.5" />
          <text x="10" y="-10" fontSize="10" fontWeight="800" fill={isUserSafe ? '#059669' : '#dc2626'}>
            {t('Anda ({elevasi}m)', { elevasi: userLocation.elevasi })}
          </text>
        </g>

        {destination && (
          <g transform={`translate(${destPoint.x.toFixed(1)}, ${destPoint.y.toFixed(1)})`}>
            <circle r="14" fill="rgba(16,185,129,0.22)" className="animate-pulse" />
            <circle r="5.5" fill="#059669" stroke="#fff" strokeWidth="1.5" />
            <text x="-8" y="-12" fontSize="10" fontWeight="800" fill="#059669" textAnchor="end">
              {destination.nama} ({destinationLabel})
            </text>
          </g>
        )}
      </svg>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 pb-3 -mt-1 text-[10px] font-semibold text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-500/60" /> {' '}{t('Zona Bahaya Gelombang')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 bg-emerald-600" /> {' '}{t('Ambang Aman 40 mdpl')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-600" /> {' '}{t('Posisi Anda')}
        </span>
        {destination && (
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600" /> {' '}{t('Titik Evakuasi')}
          </span>
        )}
        {destinationNotDrawn && (
          <span className="w-full font-medium">
            {t('{nama}: {NO_POINT_ELEVATION}, jadi tidak digambar.', { nama: destinationNotDrawn.nama, NO_POINT_ELEVATION: t(NO_POINT_ELEVATION) })}
          </span>
        )}
        <span className="w-full font-medium">{t('Bentuk tanah pada gambar adalah skema, bukan profil sebenarnya.')}</span>
      </div>
    </div>
  );
};
