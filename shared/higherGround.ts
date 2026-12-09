// Finds higher ground from terrain heights alone, for places with no official evacuation point.
// The result is an estimate: heights say nothing about roads, fences, buildings or tsunami reach.

export interface LatLng {
  lat: number;
  lng: number;
}

export interface HigherGround extends LatLng {
  elevasi: number;
  jarakKm: number;
  /** Degrees clockwise from north, 0 to 359. */
  arah: number;
}

/** Same threshold as the "low coastal zone" shown elsewhere in the app. */
export const SAFE_ELEVATION_M = 40;
/** A candidate must be at least this much above the user, so a 1 m rise is not offered as an escape. */
const MIN_GAIN_M = 10;
const RING_KM = [0.4, 0.8, 1.3, 2, 3];
const BEARING_STEP = 22.5;
/** The elevation service answers at most 100 coordinates per request. */
export const MAX_SAMPLES = 100;
/** Options in the same direction add nothing, so each pick must differ from the others by this much. */
const MIN_SPREAD_DEG = 60;

const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

export function bearingDegrees(from: LatLng, to: LatLng): number {
  const y = Math.sin(rad(to.lng - from.lng)) * Math.cos(rad(to.lat));
  const x = Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) - Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(rad(to.lng - from.lng));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

const COMPASS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
export const compassLabel = (degrees: number): string => COMPASS[Math.round(degrees / 45) % 8];

/** Rings of points around the user, nearest ring first. */
export function samplePoints(origin: LatLng): LatLng[] {
  const points: LatLng[] = [];
  for (const km of RING_KM) {
    for (let bearing = 0; bearing < 360; bearing += BEARING_STEP) {
      const dLat = (km * Math.cos(rad(bearing))) / 111.32;
      const dLng = (km * Math.sin(rad(bearing))) / (111.32 * Math.cos(rad(origin.lat)));
      points.push({ lat: origin.lat + dLat, lng: origin.lng + dLng });
    }
  }
  return points;
}

const angleGap = (a: number, b: number) => {
  const gap = Math.abs(a - b) % 360;
  return gap > 180 ? 360 - gap : gap;
};

/**
 * Nearest points that stand clearly higher, in different directions.
 * `heights[i]` belongs to `samples[i]`; null means the service gave no answer for it.
 * `ownElevation` is null when the user's own height is unknown.
 */
export function pickHigherGround(
  origin: LatLng,
  samples: LatLng[],
  heights: (number | null)[],
  ownElevation: number | null,
  limit = 3,
): HigherGround[] {
  const floor = Math.max(SAFE_ELEVATION_M, ownElevation === null ? 0 : ownElevation + MIN_GAIN_M);
  const candidates: HigherGround[] = [];
  samples.forEach((point, i) => {
    const height = heights[i];
    if (typeof height !== 'number' || !Number.isFinite(height) || height < floor) return;
    candidates.push({
      ...point,
      elevasi: Math.round(height),
      jarakKm: Math.round(distanceKm(origin, point) * 10) / 10,
      arah: bearingDegrees(origin, point),
    });
  });
  candidates.sort((a, b) => a.jarakKm - b.jarakKm);

  const picked: HigherGround[] = [];
  for (const candidate of candidates) {
    if (picked.every((other) => angleGap(other.arah, candidate.arah) >= MIN_SPREAD_DEG)) picked.push(candidate);
    if (picked.length === limit) break;
  }
  return picked;
}
