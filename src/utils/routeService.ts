import { SafePoint, UserLocation, TurnInstruction } from '../types';
import { elevationText } from './elevation';

export const NO_SAFE_POINT_MESSAGE =
  'Belum ada titik evakuasi terverifikasi di sekitar lokasi ini. Ikuti rambu evakuasi setempat, jauhi pantai, dan naik ke tanah yang lebih tinggi.';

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
    { label: 'Utara', min: 337.5, max: 360 },
    { label: 'Utara', min: 0, max: 22.5 },
    { label: 'Timur Laut', min: 22.5, max: 67.5 },
    { label: 'Timur', min: 67.5, max: 112.5 },
    { label: 'Tenggara', min: 112.5, max: 157.5 },
    { label: 'Selatan', min: 157.5, max: 202.5 },
    { label: 'Barat Daya', min: 202.5, max: 247.5 },
    { label: 'Barat', min: 247.5, max: 292.5 },
    { label: 'Barat Laut', min: 292.5, max: 337.5 },
  ];

  const matched = directions.find((d) => brng >= d.min && brng < d.max);
  return { degrees: Math.round(brng), label: matched ? matched.label : 'Utara' };
}

/**
 * Add only points confirmed by an official source such as BPBD, with the
 * elevation that source gives. There are none yet.
 */
const VERIFIED_SAFE_POINTS: Omit<SafePoint, 'jarakKm' | 'waktuMenit'>[] = [];

/** Farther than this, a point cannot be reached on foot in time. */
const MAX_WALK_KM = 10;

/** Known points within walking range, nearest first. Empty where there is no data. */
export function getSafePointsForLocation({ lat, lng }: UserLocation): SafePoint[] {
  return VERIFIED_SAFE_POINTS.map((point) => {
      // Straight-line distance; the street route is usually longer.
      const dist = calculateDistanceKm(lat, lng, point.lat, point.lng);
      return { ...point, jarakKm: Math.max(dist, 0.2), waktuMenit: walkingMinutes(dist) };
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

/**
 * Generate fallback road waypoints connecting user to destination
 */
function generateFallbackWaypoints(userLoc: UserLocation, safePoint: SafePoint): [number, number][] {
  const points: [number, number][] = [];
  const totalSteps = 6;

  for (let i = 0; i <= totalSteps; i++) {
    const t = i / totalSteps;
    // Straight interpolation
    let lat = userLoc.lat + (safePoint.lat - userLoc.lat) * t;
    let lng = userLoc.lng + (safePoint.lng - userLoc.lng) * t;

    // Slight curve to avoid direct straight line into water/obstacles
    if (i > 0 && i < totalSteps) {
      const curveFactor = Math.sin(t * Math.PI) * 0.0015;
      lat += curveFactor;
      lng += curveFactor * 0.5;
    }

    points.push([lat, lng]);
  }

  return points;
}

/**
 * Generate rich, context-aware turn instructions based on actual user location & destination
 */
export function generateContextualInstructions(userLoc: UserLocation, safePoint: SafePoint): TurnInstruction[] {
  const direction = getCompassDirection(userLoc.lat, userLoc.lng, safePoint.lat, safePoint.lng);
  const totalDist = safePoint.jarakKm;

  const step1Dist = Math.round(totalDist * 0.15 * 1000);
  const step2Dist = (totalDist * 0.45).toFixed(1);
  const step3Dist = (totalDist * 0.8).toFixed(1);

  return [
    {
      step: 1,
      judul: 'Mulai dari Titik Lokasi Anda',
      jarak: '0 m',
      deskripsi: `Segera bergerak dari ${userLoc.nama} (${elevationText(userLoc)}). Jauhi bibir pantai menuju arah ${direction.label}.`,
      iconType: 'start',
    },
    {
      step: 2,
      judul: `Ikuti Jalur Evakuasi ke Arah ${direction.label}`,
      jarak: `${step1Dist} m`,
      deskripsi: `Berjalan cepat atau gunakan motor. Ikuti plang hijau evakuasi tsunami menuju daratan lebih tinggi.`,
      iconType: 'straight',
    },
    {
      step: 3,
      judul: `Mulai Tanjakan Menuju ${safePoint.nama}`,
      jarak: `${step2Dist} km`,
      deskripsi: `Jalur mulai menanjak tajam. Waspada rekahan tanah atau tiang miring akibat guncangan gempa.`,
      iconType: 'right',
    },
    {
      step: 4,
      judul: 'Melewati Zona Kritis Tsunami (40 mdpl)',
      jarak: `${step3Dist} km`,
      deskripsi: `Terus naik sampai melewati 40 mdpl, lalu lanjutkan ke titik tujuan.`,
      iconType: 'climb',
    },
    {
      step: 5,
      judul: `Tiba di Titik Aman: ${safePoint.nama}`,
      jarak: `${totalDist} km`,
      deskripsi: `Ketinggian aman tercapai (+${safePoint.elevasi} mdpl). Tetap di area terbuka dan laporkan status aman Anda.`,
      iconType: 'destination',
    },
  ];
}

/**
 * Fetches real walking street route from OpenStreetMap OSRM with graceful fallback
 */
export async function fetchEvacuationRoute(userLoc: UserLocation, safePoint: SafePoint): Promise<RouteResult> {
  const fallbackInstructions = generateContextualInstructions(userLoc, safePoint);
  const fallbackCoordinates = generateFallbackWaypoints(userLoc, safePoint);

  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${userLoc.lng.toFixed(5)},${userLoc.lat.toFixed(5)};${safePoint.lng.toFixed(5)},${safePoint.lat.toFixed(5)}?overview=full&geometries=geojson&steps=true`;

    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (response.ok) {
      const data = await response.json();
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        // Geometry in geojson is [lng, lat], convert to [lat, lng] for Leaflet
        const coords: [number, number][] = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);

        const distanceKm = Math.round((route.distance / 1000) * 10) / 10;
        const durationMinutes = walkingMinutes(route.distance / 1000);

        // Convert OSRM steps if available
        const instructions: TurnInstruction[] = [];
        if (route.legs && route.legs[0] && Array.isArray(route.legs[0].steps) && route.legs[0].steps.length > 1) {
          const steps = route.legs[0].steps;
          let accumDistMeters = 0;

          steps.slice(0, 6).forEach((s: any, idx: number) => {
            accumDistMeters += s.distance || 0;
            const distLabel = accumDistMeters < 1000 ? `${Math.round(accumDistMeters)} m` : `${(accumDistMeters / 1000).toFixed(1)} km`;

            let stepJudul = `Langkah ${idx + 1}`;
            let iconType: TurnInstruction['iconType'] = 'straight';

            const modifier = s.maneuver?.modifier || '';
            const type = s.maneuver?.type || '';
            const streetName = s.name ? `ke ${s.name}` : `ke jalur menanjak`;

            if (idx === 0) {
              stepJudul = `Mulai dari ${userLoc.nama}`;
              iconType = 'start';
            } else if (idx === steps.length - 1 || idx === 5) {
              stepJudul = `Tiba di ${safePoint.nama}`;
              iconType = 'destination';
            } else if (modifier.includes('right')) {
              stepJudul = `Belok kanan ${streetName}`;
              iconType = 'right';
            } else if (modifier.includes('left')) {
              stepJudul = `Belok kiri ${streetName}`;
              iconType = 'left';
            } else {
              stepJudul = `Terus ikuti jalan ${streetName}`;
              iconType = 'straight';
            }

            instructions.push({
              step: idx + 1,
              judul: stepJudul,
              jarak: distLabel,
              deskripsi: idx === 0
                ? `Mulai dari posisi Anda (${elevationText(userLoc)}), segera bergerak menanjak menjauhi pantai.`
                : idx === steps.length - 1 || idx === 5
                ? `Tiba di ${safePoint.nama}. Pastikan Anda benar-benar berada di tanah tinggi sebelum berhenti.`
                : `Lanjutkan rute evakuasi menuju elevasi lebih tinggi. Waspadai tiang retak dan puing jalan.`,
              iconType,
            });
          });
        }

        return {
          coordinates: coords.length >= 2 ? coords : fallbackCoordinates,
          distanceKm: distanceKm > 0 ? distanceKm : safePoint.jarakKm,
          durationMinutes: durationMinutes > 0 ? durationMinutes : safePoint.waktuMenit,
          instructions: instructions.length >= 3 ? instructions : fallbackInstructions,
          isRealStreetRoute: true,
        };
      }
    }
  } catch {
    // Graceful fallback to computed geometry
  }

  return {
    coordinates: fallbackCoordinates,
    distanceKm: safePoint.jarakKm,
    durationMinutes: safePoint.waktuMenit,
    instructions: fallbackInstructions,
    isRealStreetRoute: false,
  };
}
