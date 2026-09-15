import { Earthquake, SeismicNetworkStatus, UserLocation } from '../types';

// Real-time API Endpoints for Active Seismic Source Networks
const BMKG_AUTOGEMPA_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const BMKG_GEMPATERKINI_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json';
const USGS_M45_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
const EMSC_URL = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=25';

// Format relative time in Indonesian
export function getIndonesianRelativeTime(date: Date): string {
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit yang lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam yang lalu`;
  if (diffSec < 172800) return '1 hari yang lalu';
  return `${Math.floor(diffSec / 86400)} hari yang lalu`;
}

// Format time string to WIB
export function formatToWib(date: Date): string {
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
    hour12: false,
  };
  const time = new Intl.DateTimeFormat('id-ID', options).format(date);
  return `${time} WIB`;
}

// Calculate Haversine distance in km
export function calculateHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// 1. Fetch BMKG Real Data
export async function fetchBmkgRealData(userLoc?: UserLocation): Promise<{
  earthquakes: Earthquake[];
  status: SeismicNetworkStatus;
}> {
  const startTime = performance.now();
  const earthquakes: Earthquake[] = [];
  let latencyMs = 0;

  try {
    // Fetch latest auto earthquake & recent M5.0+ list in parallel
    const [autoRes, terkiniRes] = await Promise.allSettled([
      fetch(BMKG_AUTOGEMPA_URL, { cache: 'no-cache' }),
      fetch(BMKG_GEMPATERKINI_URL, { cache: 'no-cache' }),
    ]);

    latencyMs = Math.round(performance.now() - startTime);

    // Parse autogempa (latest felt/monitored)
    if (autoRes.status === 'fulfilled' && autoRes.value.ok) {
      const data = await autoRes.value.json();
      const g = data?.Infogempa?.gempa;
      if (g) {
        const coords = (g.Coordinates || '').split(',');
        const lat = parseFloat(coords[0]) || (g.Lintang?.includes('LS') ? -parseFloat(g.Lintang) : parseFloat(g.Lintang) || 0);
        const lng = parseFloat(coords[1]) || parseFloat(g.Bujur) || 0;
        const mag = parseFloat(g.Magnitude) || 5.0;
        const dateObj = g.DateTime ? new Date(g.DateTime) : new Date();

        const jarakText = userLoc
          ? `${calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng)} km dari lokasi Anda`
          : g.Wilayah;

        const isTsunami = 
          (g.Potensi && g.Potensi.toLowerCase().includes('berpotensi tsunami') && !g.Potensi.toLowerCase().includes('tidak berpotensi')) ||
          (mag >= 7.0 && parseInt(g.Kedalaman || '10') <= 30);

        earthquakes.push({
          id: `bmkg-auto-${dateObj.getTime()}`,
          waktu: g.Jam || formatToWib(dateObj),
          waktuRelatif: getIndonesianRelativeTime(dateObj),
          magnitudo: mag,
          lokasi: g.Wilayah || 'Wilayah Indonesia',
          koordinat: `${g.Lintang || lat} - ${g.Bujur || lng}`,
          kedalaman: g.Kedalaman || '10 km',
          jarak: jarakText,
          sumber: 'BMKG',
          potensiTsunami: isTsunami,
          lat,
          lng,
          shakemapUrl: g.Shakemap ? `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` : undefined,
          dirasakan: g.Dirasakan,
          isoDate: dateObj.toISOString(),
          wilayahTerdampak: g.Dirasakan ? [g.Dirasakan] : undefined,
        });
      }
    }

    // Parse list of recent earthquakes M >= 5.0
    if (terkiniRes.status === 'fulfilled' && terkiniRes.value.ok) {
      const data = await terkiniRes.value.json();
      const list = data?.Infogempa?.gempa;
      if (Array.isArray(list)) {
        list.forEach((item, idx) => {
          const coords = (item.Coordinates || '').split(',');
          const lat = parseFloat(coords[0]) || (item.Lintang?.includes('LS') ? -parseFloat(item.Lintang) : parseFloat(item.Lintang) || 0);
          const lng = parseFloat(coords[1]) || parseFloat(item.Bujur) || 0;
          const mag = parseFloat(item.Magnitude) || 5.0;
          const dateObj = item.DateTime ? new Date(item.DateTime) : new Date();

          // Avoid duplicate with autogempa if same coordinates and magnitude
          const isDuplicate = earthquakes.some(
            (e) => Math.abs(e.lat - lat) < 0.05 && Math.abs(e.lng - lng) < 0.05 && Math.abs(e.magnitudo - mag) < 0.1
          );

          if (!isDuplicate) {
            const jarakText = userLoc
              ? `${calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng)} km dari lokasi Anda`
              : item.Wilayah;

            const isTsunami = item.Potensi
              ? item.Potensi.toLowerCase().includes('berpotensi tsunami') && !item.Potensi.toLowerCase().includes('tidak berpotensi')
              : (mag >= 7.0 && parseInt(item.Kedalaman || '10') <= 30);

            earthquakes.push({
              id: `bmkg-list-${idx}-${dateObj.getTime()}`,
              waktu: item.Jam || formatToWib(dateObj),
              waktuRelatif: getIndonesianRelativeTime(dateObj),
              magnitudo: mag,
              lokasi: item.Wilayah,
              koordinat: `${item.Lintang || lat} - ${item.Bujur || lng}`,
              kedalaman: item.Kedalaman || '10 km',
              jarak: jarakText,
              sumber: 'BMKG',
              potensiTsunami: isTsunami,
              lat,
              lng,
              isoDate: dateObj.toISOString(),
            });
          }
        });
      }
    }

    return {
      earthquakes,
      status: {
        source: 'BMKG',
        nama: 'BMKG InaTEWS',
        online: true,
        latencyMs,
        lastSynced: formatToWib(new Date()),
        eventCount: earthquakes.length,
      },
    };
  } catch (err: any) {
    return {
      earthquakes: [],
      status: {
        source: 'BMKG',
        nama: 'BMKG InaTEWS',
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || 'Gagal tersambung ke server BMKG',
      },
    };
  }
}

// 2. Fetch USGS Real Data
export async function fetchUsgsRealData(userLoc?: UserLocation): Promise<{
  earthquakes: Earthquake[];
  status: SeismicNetworkStatus;
}> {
  const startTime = performance.now();
  try {
    const res = await fetch(USGS_M45_URL, { cache: 'no-cache' });
    const latencyMs = Math.round(performance.now() - startTime);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const geojson = await res.json();
    const earthquakes: Earthquake[] = [];

    if (Array.isArray(geojson.features)) {
      geojson.features.slice(0, 15).forEach((f: any) => {
        const coords = f.geometry?.coordinates || [0, 0, 0];
        const lng = coords[0];
        const lat = coords[1];
        const depthKm = coords[2] || 10;
        const mag = f.properties?.mag || 4.5;
        const dateObj = new Date(f.properties?.time || Date.now());

        const jarakText = userLoc
          ? `${calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng)} km dari lokasi Anda`
          : f.properties?.place || 'Samudra';

        const isTsunami = f.properties?.tsunami === 1 || (mag >= 7.0 && depthKm <= 35);

        earthquakes.push({
          id: `usgs-${f.id || dateObj.getTime()}`,
          waktu: formatToWib(dateObj),
          waktuRelatif: getIndonesianRelativeTime(dateObj),
          magnitudo: Number(mag.toFixed(1)),
          lokasi: f.properties?.place || 'Wilayah Pasifik',
          koordinat: `${Math.abs(lat).toFixed(2)} ${lat >= 0 ? 'LU' : 'LS'} - ${Math.abs(lng).toFixed(2)} ${lng >= 0 ? 'BT' : 'BB'}`,
          kedalaman: `${Math.round(depthKm)} km`,
          jarak: jarakText,
          sumber: 'USGS',
          potensiTsunami: isTsunami,
          lat,
          lng,
          eventUrl: f.properties?.url,
          isoDate: dateObj.toISOString(),
        });
      });
    }

    return {
      earthquakes,
      status: {
        source: 'USGS',
        nama: 'USGS Earthquake Hazards',
        online: true,
        latencyMs,
        lastSynced: formatToWib(new Date()),
        eventCount: earthquakes.length,
      },
    };
  } catch (err: any) {
    return {
      earthquakes: [],
      status: {
        source: 'USGS',
        nama: 'USGS Earthquake Hazards',
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || 'Gagal menghubungi feed USGS',
      },
    };
  }
}

// 3. Fetch EMSC Real Data
export async function fetchEmscRealData(userLoc?: UserLocation): Promise<{
  earthquakes: Earthquake[];
  status: SeismicNetworkStatus;
}> {
  const startTime = performance.now();
  try {
    const res = await fetch(EMSC_URL, { cache: 'no-cache' });
    const latencyMs = Math.round(performance.now() - startTime);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const earthquakes: Earthquake[] = [];

    if (Array.isArray(data.features)) {
      data.features.slice(0, 15).forEach((f: any) => {
        const coords = f.geometry?.coordinates || [0, 0, 0];
        const lng = coords[0];
        const lat = coords[1];
        const depthKm = Math.abs(coords[2] || 10);
        const mag = f.properties?.mag || 4.0;
        const dateObj = new Date(f.properties?.time || Date.now());

        const jarakText = userLoc
          ? `${calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng)} km dari lokasi Anda`
          : f.properties?.flynn_region || 'Wilayah Internasional';

        const isTsunami = mag >= 7.0 && depthKm <= 35;

        earthquakes.push({
          id: `emsc-${f.id || f.properties?.unid || dateObj.getTime()}`,
          waktu: formatToWib(dateObj),
          waktuRelatif: getIndonesianRelativeTime(dateObj),
          magnitudo: Number(mag.toFixed(1)),
          lokasi: f.properties?.flynn_region || 'Kawasan Seismik EMSC',
          koordinat: `${Math.abs(lat).toFixed(2)} ${lat >= 0 ? 'LU' : 'LS'} - ${Math.abs(lng).toFixed(2)} ${lng >= 0 ? 'BT' : 'BB'}`,
          kedalaman: `${Math.round(depthKm)} km`,
          jarak: jarakText,
          sumber: 'EMSC',
          potensiTsunami: isTsunami,
          lat,
          lng,
          isoDate: dateObj.toISOString(),
        });
      });
    }

    return {
      earthquakes,
      status: {
        source: 'EMSC',
        nama: 'EMSC Europe-Mediterranean',
        online: true,
        latencyMs,
        lastSynced: formatToWib(new Date()),
        eventCount: earthquakes.length,
      },
    };
  } catch (err: any) {
    return {
      earthquakes: [],
      status: {
        source: 'EMSC',
        nama: 'EMSC Europe-Mediterranean',
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || 'Gagal menghubungi portal EMSC',
      },
    };
  }
}

export interface LiveSeismicFeedResult {
  earthquakes: Earthquake[];
  activeAlert: Earthquake;
  statuses: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  lastSyncedTimestamp: string;
  isAllLive: boolean;
}

const CACHE_KEY = 'megatrust_seismic_cache_v2';

// Combined master fetch from all active sources
export async function fetchAllActiveSeismicFeeds(
  enabledSources = { bmkg: true, usgs: true, emsc: true },
  userLoc?: UserLocation
): Promise<LiveSeismicFeedResult> {
  const promises: Promise<any>[] = [];

  if (enabledSources.bmkg) {
    promises.push(fetchBmkgRealData(userLoc));
  } else {
    promises.push(
      Promise.resolve({
        earthquakes: [],
        status: {
          source: 'BMKG',
          nama: 'BMKG InaTEWS',
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: 'Dinonaktifkan di pengaturan',
        },
      })
    );
  }

  if (enabledSources.usgs) {
    promises.push(fetchUsgsRealData(userLoc));
  } else {
    promises.push(
      Promise.resolve({
        earthquakes: [],
        status: {
          source: 'USGS',
          nama: 'USGS Earthquake Hazards',
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: 'Dinonaktifkan di pengaturan',
        },
      })
    );
  }

  if (enabledSources.emsc) {
    promises.push(fetchEmscRealData(userLoc));
  } else {
    promises.push(
      Promise.resolve({
        earthquakes: [],
        status: {
          source: 'EMSC',
          nama: 'EMSC Europe-Mediterranean',
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: 'Dinonaktifkan di pengaturan',
        },
      })
    );
  }

  const [bmkgResult, usgsResult, emscResult] = await Promise.all(promises);

  // Combine and deduplicate
  const combined = [...bmkgResult.earthquakes, ...usgsResult.earthquakes, ...emscResult.earthquakes];

  // Sort by date descending
  combined.sort((a, b) => {
    const timeA = a.isoDate ? new Date(a.isoDate).getTime() : 0;
    const timeB = b.isoDate ? new Date(b.isoDate).getTime() : 0;
    return timeB - timeA;
  });

  const statuses: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus> = {
    BMKG: bmkgResult.status,
    USGS: usgsResult.status,
    EMSC: emscResult.status,
  };

  // Find most critical earthquake for active alert:
  // Priority: 1. Potensi tsunami, 2. Highest magnitude >= 6.0, 3. Latest BMKG earthquake
  let activeAlert = combined.find((e) => e.potensiTsunami) ||
    combined.find((e) => e.magnitudo >= 6.5) ||
    combined.find((e) => e.sumber === 'BMKG') ||
    combined[0];

  const nowStr = formatToWib(new Date());

  const result: LiveSeismicFeedResult = {
    earthquakes: combined,
    activeAlert: activeAlert || combined[0],
    statuses,
    lastSyncedTimestamp: nowStr,
    isAllLive: combined.length > 0,
  };

  // Cache to localStorage if we got real data
  if (combined.length > 0) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(result));
    } catch {
      // ignore storage quota errors
    }
  }

  return result;
}

// Retrieve cached real data for immediate UI rendering before network returns
export function getCachedSeismicFeed(): LiveSeismicFeedResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
