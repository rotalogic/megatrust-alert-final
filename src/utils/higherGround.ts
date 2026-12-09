import { SafePoint, UserLocation } from '../types';
import { MAX_SAMPLES, compassLabel, pickHigherGround, samplePoints } from '../../shared/higherGround';
import { walkingMinutes } from './routeService';
import { knownElevation } from './elevation';
import { t } from '../i18n';

const CACHE_KEY = 'megatrust_higher_ground';
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const TERRAIN_URL = 'https://api.open-meteo.com/v1/elevation';

export const TERRAIN_SOURCE = {
  instansi: 'Perkiraan aplikasi dari data elevasi',
  rujukan: 'Model medan Copernicus DEM 90 m lewat Open-Meteo, bisa meleset beberapa meter',
};

interface CacheEntry {
  key: string;
  savedAt: number;
  points: SafePoint[];
}

/** About 110 m, so small GPS drift reuses the last answer and an offline phone keeps it. */
const placeKey = ({ lat, lng }: UserLocation) => `${lat.toFixed(3)},${lng.toFixed(3)}`;

function readCache(key: string): SafePoint[] | null {
  try {
    const entry = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as CacheEntry | null;
    if (entry && entry.key === key && Date.now() - entry.savedAt < CACHE_MAX_AGE_MS) return entry.points;
  } catch {
    // unreadable cache is the same as none
  }
  return null;
}

function writeCache(key: string, points: SafePoint[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ key, savedAt: Date.now(), points } satisfies CacheEntry));
  } catch {
    // storage full or blocked; the answer just is not kept
  }
}

async function fetchHeights(samples: { lat: number; lng: number }[]): Promise<(number | null)[]> {
  const params = new URLSearchParams({
    latitude: samples.map((p) => p.lat.toFixed(4)).join(','),
    longitude: samples.map((p) => p.lng.toFixed(4)).join(','),
  });
  const response = await fetch(`${TERRAIN_URL}?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(t('Layanan elevasi menjawab {status}', { status: response.status }));
  const data = await response.json();
  if (!Array.isArray(data.elevation)) throw new Error(t('Jawaban elevasi tidak dikenali'));
  return data.elevation.map((value: unknown) => (typeof value === 'number' ? value : null));
}

/**
 * Higher ground near the user, found from terrain heights. Throws when the terrain
 * service cannot be reached and nothing is cached; an empty list means none was found.
 */
export async function findHigherGround(location: UserLocation): Promise<SafePoint[]> {
  const key = placeKey(location);
  const cached = readCache(key);
  if (cached) return cached;

  const samples = samplePoints(location).slice(0, MAX_SAMPLES);
  const heights = await fetchHeights(samples);
  const today = new Date().toISOString().slice(0, 10);

  const points = pickHigherGround(location, samples, heights, knownElevation(location)).map<SafePoint>((ground, index) => ({
    id: `perkiraan-${key}-${index}`,
    nama: t('Tanah lebih tinggi ke arah {compassLabel}', { compassLabel: compassLabel(ground.arah) }),
    alamat: t('Perkiraan dari data elevasi. Bukan titik evakuasi resmi.'),
    lat: Math.round(ground.lat * 1e5) / 1e5,
    lng: Math.round(ground.lng * 1e5) / 1e5,
    elevasi: ground.elevasi,
    catatan: null,
    sumber: { ...TERRAIN_SOURCE, tanggalAkses: today },
    jarakKm: Math.max(ground.jarakKm, 0.2),
    waktuMenit: walkingMinutes(ground.jarakKm),
    jenis: 'perkiraan',
  }));
  // An answer made only of gaps proves nothing, so it is not kept.
  if (heights.some((height) => height !== null)) writeCache(key, points);
  return points;
}
