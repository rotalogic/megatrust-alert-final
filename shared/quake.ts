// Decides when a real earthquake should raise the alarm and start the SOS timer.

export interface QuakeCriteria {
  minMagnitude: number;
  radiusKm: number;
}

export const DEFAULT_CRITERIA: QuakeCriteria = { minMagnitude: 6.5, radiusKm: 200 };
export const CRITERIA_LIMITS = { minMagnitude: [5, 8], radiusKm: [50, 800] } as const;

/** Older reports never trigger, so opening the app does not replay yesterday's quake. */
const FRESH_MS = 30 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export interface Quake {
  magnitudo: number;
  lat: number;
  lng: number;
  sumber: string;
  /** Origin time from the source; absent means unknown and never triggers. */
  isoDate?: string;
}

export interface QuakeMatch<Q extends Quake = Quake> {
  quake: Q;
  time: number;
  distanceKm: number;
}

interface Point {
  lat: number;
  lng: number;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** Newest first. `coveredUntil` skips quakes the user has already answered for. */
export function findTriggerQuakes<Q extends Quake>(
  quakes: Q[],
  location: (Point & { isPlaceholder?: boolean }) | null,
  criteria: QuakeCriteria,
  coveredUntil: number,
  now: number
): QuakeMatch<Q>[] {
  if (!location || location.isPlaceholder) return [];
  return quakes
    .map((quake) => ({
      quake,
      time: quake.isoDate ? Date.parse(quake.isoDate) : NaN,
      distanceKm: distanceKm(location.lat, location.lng, quake.lat, quake.lng),
    }))
    .filter(
      (m) =>
        m.time > coveredUntil &&
        now - m.time <= FRESH_MS &&
        m.time - now <= CLOCK_SKEW_MS &&
        m.quake.magnitudo >= criteria.minMagnitude &&
        m.distanceKm <= criteria.radiusKm
    )
    .sort((a, b) => b.time - a.time);
}

/** Several agencies report one event with slightly different times and epicentres. */
export function isSameEvent(a: QuakeMatch, b: QuakeMatch): boolean {
  return Math.abs(a.time - b.time) <= 3 * 60 * 1000 && distanceKm(a.quake.lat, a.quake.lng, b.quake.lat, b.quake.lng) <= 200;
}

const RECENT_WARNING_MS = 24 * 60 * 60 * 1000;

/** The quake shown by default. Expects newest first; returns null when no source gave data. */
export function pickHeadline<Q extends { sumber: string; potensiTsunami: boolean; isoDate?: string }>(
  quakes: Q[],
  now: number
): Q | null {
  const official = quakes.filter((q) => q.sumber === 'BMKG');
  const warning = official.find((q) => q.potensiTsunami && q.isoDate && now - Date.parse(q.isoDate) <= RECENT_WARNING_MS);
  return warning ?? official[0] ?? quakes[0] ?? null;
}

/** Turns an Indonesian sentence into the reader's language; `{slot}` values are filled from vars. */
export type Translate = (id: string, vars?: Record<string, string | number>) => string;

const keepIndonesian: Translate = (id, vars) =>
  vars ? id.replace(/\{(\w+)\}/g, (slot, name: string) => (name in vars ? String(vars[name]) : slot)) : id;

/** Says who made the tsunami call, so an app estimate never reads as an official warning. */
export function tsunamiStatement(
  quake: {
    sumber: string;
    potensiTsunami: boolean;
    keterangan?: string;
    isDrill?: boolean;
  },
  tr: Translate = keepIndonesian
): { title: string; detail: string } {
  if (quake.isDrill) {
    return {
      title: tr('Skenario latihan'),
      detail: tr('Ini simulasi, bukan peringatan. Berlatihlah: jauhi pantai dan naik ke tempat setinggi minimal 40 mdpl.'),
    };
  }
  if (quake.keterangan && /tsunami/i.test(quake.keterangan)) {
    return {
      title: quake.potensiTsunami ? tr('Berpotensi tsunami') : tr('Tidak berpotensi tsunami'),
      detail: tr('Keterangan {sumber}: "{keterangan}". {saran}', {
        sumber: quake.sumber,
        keterangan: tr(quake.keterangan),
        saran: quake.potensiTsunami
          ? tr('Jauhi pantai dan naik ke tempat setinggi minimal 40 mdpl.')
          : tr('Tetap waspada gempa susulan.'),
      }),
    };
  }
  if (quake.potensiTsunami) {
    return {
      title: tr('Mungkin memicu tsunami'),
      detail: tr(
        'Ini perkiraan aplikasi dari magnitudo dan kedalaman, bukan peringatan resmi. Jika Anda di pesisir: jauhi pantai dan naik ke tempat setinggi minimal 40 mdpl. Cek BMKG.'
      ),
    };
  }
  return {
    title: tr('Belum ada keterangan tsunami'),
    detail: tr(
      'Data {sumber} ini tidak memuat keterangan tsunami. Jika guncangan di pantai terasa kuat atau lama, tetap naik ke tempat tinggi.',
      { sumber: quake.sumber }
    ),
  };
}

export function describeQuake({ quake, distanceKm: km }: QuakeMatch): string {
  return `Gempa M ${quake.magnitudo.toFixed(1)}, ${km} km dari Anda (${quake.sumber})`;
}
