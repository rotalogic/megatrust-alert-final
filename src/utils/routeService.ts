import { SafePoint, UserLocation, TurnInstruction } from '../types';
import officialPoints from '../../data/titik-evakuasi.csv';
import { t } from '../i18n';

export type HigherGroundStatus = 'idle' | 'loading' | 'ready' | 'error';

export const NO_SAFE_POINT_MESSAGE =
  'Belum ada titik evakuasi terverifikasi di sekitar lokasi ini. Ikuti rambu evakuasi setempat, jauhi pantai, dan naik ke tanah yang lebih tinggi.';

/** What to say when there is no destination, depending on whether the terrain search is still running. */
export function noSafePointMessage(status: HigherGroundStatus): string {
  if (status === 'loading') return t('Mencari tanah yang lebih tinggi dari data elevasi di sekitar Anda...');
  if (status === 'error') {
    return t('Data elevasi tidak bisa dimuat dan belum ada titik evakuasi terverifikasi di sekitar lokasi ini. Ikuti rambu evakuasi setempat, jauhi pantai, dan naik ke tanah yang lebih tinggi.');
  }
  if (status === 'ready') {
    return t('Tidak ada tanah yang jelas lebih tinggi dalam 3 km menurut data elevasi, dan belum ada titik evakuasi terverifikasi di sini. Ikuti rambu dan arahan petugas, jauhi pantai.');
  }
  return t(NO_SAFE_POINT_MESSAGE);
}

/** An official point within this walk wins; farther than that, nearby higher ground is the better first move. */
const OFFICIAL_PREFERRED_MIN = 15;

export function preferredSafePoint(points: SafePoint[]): SafePoint | undefined {
  const official = points.find((point) => point.jenis === 'resmi');
  if (official && official.waktuMenit <= OFFICIAL_PREFERRED_MIN) return official;
  return points.find((point) => point.jenis === 'perkiraan') ?? official;
}

/** About 5 km/h. The public router answers with car timings even for the foot profile. */
export const walkingMinutes = (km: number): number => Math.max(Math.round(km * 12), 2);

/**
 * Calculates the great-circle distance between two coordinates in kilometers (Haversine formula)
 */
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Calculates bearing and cardinal direction in Indonesian
 */
export function getCompassDirection(lat1: number, lon1: number, lat2: number, lon2: number): {
  degrees: number;
  label: string;
} {
  const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(((lon2 - lon1) * Math.PI) / 180);
  let brng = (Math.atan2(y, x) * 180) / Math.PI;
  brng = (brng + 360) % 360;

  const directions = [
    { label: t('Utara'), min: 337.5, max: 360 },
    { label: t('Utara'), min: 0, max: 22.5 },
    { label: t('Timur Laut'), min: 22.5, max: 67.5 },
    { label: t('Timur'), min: 67.5, max: 112.5 },
    { label: t('Tenggara'), min: 112.5, max: 157.5 },
    { label: t('Selatan'), min: 157.5, max: 202.5 },
    { label: t('Barat Daya'), min: 202.5, max: 247.5 },
    { label: t('Barat'), min: 247.5, max: 292.5 },
    { label: t('Barat Laut'), min: 292.5, max: 337.5 },
  ];

  const matched = directions.find((d) => brng >= d.min && brng < d.max);
  return { degrees: Math.round(brng), label: matched ? matched.label : t('Utara') };
}

/** Farther than this, a point cannot be reached on foot in time. */
const MAX_WALK_KM = 10;

/** Known points within walking range, nearest first. Empty where there is no data. */
export function getSafePointsForLocation({ lat, lng }: UserLocation): SafePoint[] {
  return officialPoints.map((point) => {
      // Straight-line distance; the street route is usually longer.
      const dist = calculateDistanceKm(lat, lng, point.lat, point.lng);
      return { ...point, jarakKm: Math.max(dist, 0.2), waktuMenit: walkingMinutes(dist), jenis: 'resmi' as const };
    })
    .filter((point) => point.jarakKm <= MAX_WALK_KM)
    .sort((a, b) => a.jarakKm - b.jarakKm);
}

export interface RouteResult {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  instructions: TurnInstruction[];
  isRealStreetRoute: boolean;
}

const distanceLabel = (meters: number) =>
  meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;

const arrivalNote = (point: SafePoint) =>
  point.jenis === 'perkiraan'
    ? t('Perkiraan elevasi {elevasi} mdpl dari data medan. Belum dicek apakah ada jalan, bangunan, atau izin masuk.', { elevasi: point.elevasi })
    : point.elevasi === null
      ? t('Titik ini dari {instansi}. Sumber tidak mencantumkan elevasinya.', { instansi: t(point.sumber.instansi) })
      : t('Elevasi titik ini {elevasi} mdpl menurut {instansi}.', { elevasi: point.elevasi, instansi: t(point.sumber.instansi) });

/** Used without a street route: direction and distance only, since the terrain and roads are unknown. */
function straightLineInstructions(userLoc: UserLocation, safePoint: SafePoint): TurnInstruction[] {
  const direction = getCompassDirection(userLoc.lat, userLoc.lng, safePoint.lat, safePoint.lng);
  return [
    {
      step: 1,
      judul: t('Bergerak ke arah {label}', { label: direction.label }),
      jarak: '0 m',
      deskripsi: t('Rute jalan tidak tersedia. Pilih jalan yang aman, ikuti rambu evakuasi, dan jauhi pantai.'),
      iconType: 'start',
    },
    {
      step: 2,
      judul: t('Tujuan: {nama}', { nama: safePoint.nama }),
      jarak: `${safePoint.jarakKm} km`,
      deskripsi: t('Jarak garis lurus. {arrivalNote}', { arrivalNote: arrivalNote(safePoint) }),
      iconType: 'destination',
    },
  ];
}

interface OsrmStep {
  distance?: number;
  name?: string;
  maneuver?: { type?: string; modifier?: string };
}

function streetInstructions(steps: OsrmStep[], safePoint: SafePoint): TurnInstruction[] {
  let walked = 0;
  return steps.map((step, index) => {
    const jarak = distanceLabel(walked);
    walked += step.distance ?? 0;

    if (index === steps.length - 1) {
      return { step: index + 1, judul: t('Tiba di {nama}', { nama: safePoint.nama }), jarak, deskripsi: arrivalNote(safePoint), iconType: 'destination' };
    }

    const modifier = step.maneuver?.modifier ?? '';
    const turn = index === 0 ? null : modifier.includes('right') ? 'right' : modifier.includes('left') ? 'left' : null;
    const verb = index === 0 ? t('Mulai berjalan') : turn === 'right' ? t('Belok kanan') : turn === 'left' ? t('Belok kiri') : t('Terus');
    return {
      step: index + 1,
      judul: step.name ? t('{verb} di {nama}', { verb, nama: step.name }) : verb,
      jarak,
      deskripsi: t('Lanjutkan sekitar {distanceLabel}.', { distanceLabel: distanceLabel(step.distance ?? 0) }),
      iconType: index === 0 ? 'start' : turn ?? 'straight',
    };
  });
}

/**
 * Fetches a street route from OpenStreetMap's OSRM, or falls back to a straight line
 */
export async function fetchEvacuationRoute(userLoc: UserLocation, safePoint: SafePoint): Promise<RouteResult> {
  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${userLoc.lng.toFixed(5)},${userLoc.lat.toFixed(5)};${safePoint.lng.toFixed(5)},${safePoint.lat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;

    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (response.ok) {
      const data = await response.json();
      const route = data.code === 'Ok' ? data.routes?.[0] : undefined;
      // Geometry in geojson is [lng, lat], convert to [lat, lng] for Leaflet
      const coordinates: [number, number][] = route?.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]) ?? [];
      const steps: OsrmStep[] = route?.legs?.[0]?.steps ?? [];

      if (coordinates.length >= 2 && steps.length >= 2 && route.distance > 0) {
        return {
          coordinates,
          distanceKm: Math.round((route.distance / 1000) * 10) / 10,
          durationMinutes: walkingMinutes(route.distance / 1000),
          instructions: streetInstructions(steps, safePoint),
          isRealStreetRoute: true,
        };
      }
    }
  } catch {
    // offline or the router is down
  }

  return {
    coordinates: [
      [userLoc.lat, userLoc.lng],
      [safePoint.lat, safePoint.lng],
    ],
    distanceKm: safePoint.jarakKm,
    durationMinutes: safePoint.waktuMenit,
    instructions: straightLineInstructions(userLoc, safePoint),
    isRealStreetRoute: false,
  };
}
