import { Earthquake, SeismicNetworkStatus, UserLocation } from '../types';
import { distanceKm as calculateHaversineDistanceKm } from '../../shared/quake';
import { t, locale } from '../i18n';

export { calculateHaversineDistanceKm };

// Real-time API Endpoints for Active Seismic Source Networks
const BMKG_AUTOGEMPA_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const BMKG_GEMPATERKINI_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json';
const USGS_M45_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
const EMSC_URL = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=25';

// A hanging source must not hold back the others, or no quake would ever be seen.
const feedRequest = (): RequestInit => ({ cache: 'no-cache', signal: AbortSignal.timeout(10_000) });

// Format relative time in Indonesian
export function getIndonesianRelativeTime(date: Date): string {
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return t('Baru saja');
  if (diffSec < 3600) return t('{Math} menit yang lalu', { Math: Math.floor(diffSec / 60) });
  if (diffSec < 86400) return t('{Math} jam yang lalu', { Math: Math.floor(diffSec / 3600) });
  if (diffSec < 172800) return t('1 hari yang lalu');
  return t('{Math} hari yang lalu', { Math: Math.floor(diffSec / 86400) });
}

// Recomputed on screen too: a cached "2 menit yang lalu" would otherwise stay forever.
export function relativeToNow(isoDate: string | undefined): string {
  return isoDate ? getIndonesianRelativeTime(new Date(isoDate)) : t('waktu tidak diketahui');
}

function bmkgTsunami(statement: string | undefined, magnitude: number, depthKm: number): boolean {
  const said = statement?.toLowerCase() ?? '';
  if (said.includes('tsunami')) return !said.includes('tidak berpotensi');
  return magnitude >= 7.0 && depthKm <= 30;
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
  const time = new Intl.DateTimeFormat(locale(), options).format(date);
  return t('{time} WIB', { time });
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
      fetch(BMKG_AUTOGEMPA_URL, feedRequest()),
      fetch(BMKG_GEMPATERKINI_URL, feedRequest()),
    ]);

    latencyMs = Math.round(performance.now() - startTime);

    // allSettled never throws, so a total outage has to be raised by hand.
    if (![autoRes, terkiniRes].some((r) => r.status === 'fulfilled' && r.value.ok)) {
      throw new Error(t('Server BMKG tidak merespons'));
    }

    // Parse autogempa (latest felt/monitored)
    if (autoRes.status === 'fulfilled' && autoRes.value.ok) {
      const data = await autoRes.value.json();
      const g = data?.Infogempa?.gempa;
      // A record without magnitude or position is skipped rather than filled in.
      if (g && g.Coordinates && Number.isFinite(parseFloat(g.Magnitude))) {
        const [lat, lng] = g.Coordinates.split(',').map(Number);
        const mag = parseFloat(g.Magnitude);
        const dateObj = g.DateTime ? new Date(g.DateTime) : new Date();

        const jarakText = userLoc
          ? t('{calculateHaversineDistanceKm} km dari lokasi Anda', { calculateHaversineDistanceKm: calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng) })
          : g.Wilayah;

        earthquakes.push({
          id: `bmkg-auto-${dateObj.getTime()}`,
          waktu: g.Jam || t('Jam tidak diketahui'),
          waktuRelatif: relativeToNow(g.DateTime),
          magnitudo: mag,
          lokasi: g.Wilayah || t('Wilayah tidak disebutkan'),
          koordinat: `${g.Lintang || lat} - ${g.Bujur || lng}`,
          kedalaman: g.Kedalaman || t('tidak diketahui'),
          jarak: jarakText,
          sumber: 'BMKG',
          potensiTsunami: bmkgTsunami(g.Potensi, mag, parseInt(g.Kedalaman || '10')),
          keterangan: g.Potensi,
          lat,
          lng,
          shakemapUrl: g.Shakemap ? `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` : undefined,
          dirasakan: g.Dirasakan,
          isoDate: g.DateTime ? dateObj.toISOString() : undefined,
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
          const mag = parseFloat(item.Magnitude);
          if (!item.Coordinates || !Number.isFinite(mag)) return;
          const [lat, lng] = item.Coordinates.split(',').map(Number);
          const dateObj = item.DateTime ? new Date(item.DateTime) : new Date();

          // Avoid duplicate with autogempa if same coordinates and magnitude
          const isDuplicate = earthquakes.some(
            (e) => Math.abs(e.lat - lat) < 0.05 && Math.abs(e.lng - lng) < 0.05 && Math.abs(e.magnitudo - mag) < 0.1
          );

          if (!isDuplicate) {
            const jarakText = userLoc
              ? t('{calculateHaversineDistanceKm} km dari lokasi Anda', { calculateHaversineDistanceKm: calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng) })
              : item.Wilayah;

            earthquakes.push({
              id: `bmkg-list-${idx}-${dateObj.getTime()}`,
              waktu: item.Jam || t('Jam tidak diketahui'),
              waktuRelatif: relativeToNow(item.DateTime),
              magnitudo: mag,
              lokasi: item.Wilayah,
              koordinat: `${item.Lintang || lat} - ${item.Bujur || lng}`,
              kedalaman: item.Kedalaman || t('tidak diketahui'),
              jarak: jarakText,
              sumber: 'BMKG',
              potensiTsunami: bmkgTsunami(item.Potensi, mag, parseInt(item.Kedalaman || '10')),
              keterangan: item.Potensi,
              lat,
              lng,
              isoDate: item.DateTime ? dateObj.toISOString() : undefined,
            });
          }
        });
      }
    }

    return {
      earthquakes,
      status: {
        source: 'BMKG',
        nama: t('BMKG InaTEWS'),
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
        nama: t('BMKG InaTEWS'),
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || t('Gagal tersambung ke server BMKG'),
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
    const res = await fetch(USGS_M45_URL, feedRequest());
    const latencyMs = Math.round(performance.now() - startTime);

    if (!res.ok) throw new Error(t('HTTP {status}', { status: res.status }));
    const geojson = await res.json();
    const earthquakes: Earthquake[] = [];

    if (Array.isArray(geojson.features)) {
      geojson.features.slice(0, 15).forEach((f: any) => {
        const coords = f.geometry?.coordinates;
        const mag = f.properties?.mag;
        if (!coords || typeof mag !== 'number') return;
        const [lng, lat] = coords;
        const depthKm = coords[2] ?? 10;
        const dateObj = new Date(f.properties?.time || Date.now());

        const jarakText = userLoc
          ? t('{calculateHaversineDistanceKm} km dari lokasi Anda', { calculateHaversineDistanceKm: calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng) })
          : f.properties?.place || 'Samudra';

        // USGS's `tsunami` flag only marks large oceanic events, so it is not used here.
        const isTsunami = mag >= 7.0 && depthKm <= 35;

        earthquakes.push({
          id: `usgs-${f.id || dateObj.getTime()}`,
          waktu: f.properties?.time ? formatToWib(dateObj) : t('Jam tidak diketahui'),
          waktuRelatif: relativeToNow(f.properties?.time ? dateObj.toISOString() : undefined),
          magnitudo: Number(mag.toFixed(1)),
          lokasi: f.properties?.place || t('Wilayah Pasifik'),
          koordinat: `${Math.abs(lat).toFixed(2)} ${lat >= 0 ? 'LU' : 'LS'} - ${Math.abs(lng).toFixed(2)} ${lng >= 0 ? 'BT' : 'BB'}`,
          kedalaman: `${Math.round(depthKm)} km`,
          jarak: jarakText,
          sumber: 'USGS',
          potensiTsunami: isTsunami,
          lat,
          lng,
          eventUrl: f.properties?.url,
          isoDate: f.properties?.time ? dateObj.toISOString() : undefined,
        });
      });
    }

    return {
      earthquakes,
      status: {
        source: 'USGS',
        nama: t('USGS Earthquake Hazards'),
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
        nama: t('USGS Earthquake Hazards'),
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || t('Gagal menghubungi feed USGS'),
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
    const res = await fetch(EMSC_URL, feedRequest());
    const latencyMs = Math.round(performance.now() - startTime);

    if (!res.ok) throw new Error(t('HTTP {status}', { status: res.status }));
    const data = await res.json();
    const earthquakes: Earthquake[] = [];

    if (Array.isArray(data.features)) {
      data.features.slice(0, 15).forEach((f: any) => {
        const coords = f.geometry?.coordinates;
        const mag = f.properties?.mag;
        if (!coords || typeof mag !== 'number') return;
        const [lng, lat] = coords;
        const depthKm = Math.abs(coords[2] ?? 10);
        const dateObj = new Date(f.properties?.time || Date.now());

        const jarakText = userLoc
          ? t('{calculateHaversineDistanceKm} km dari lokasi Anda', { calculateHaversineDistanceKm: calculateHaversineDistanceKm(userLoc.lat, userLoc.lng, lat, lng) })
          : f.properties?.flynn_region || t('Wilayah Internasional');

        const isTsunami = mag >= 7.0 && depthKm <= 35;

        earthquakes.push({
          id: `emsc-${f.id || f.properties?.unid || dateObj.getTime()}`,
          waktu: f.properties?.time ? formatToWib(dateObj) : t('Jam tidak diketahui'),
          waktuRelatif: relativeToNow(f.properties?.time),
          magnitudo: Number(mag.toFixed(1)),
          lokasi: f.properties?.flynn_region || t('Wilayah tidak disebutkan'),
          koordinat: `${Math.abs(lat).toFixed(2)} ${lat >= 0 ? 'LU' : 'LS'} - ${Math.abs(lng).toFixed(2)} ${lng >= 0 ? 'BT' : 'BB'}`,
          kedalaman: `${Math.round(depthKm)} km`,
          jarak: jarakText,
          sumber: 'EMSC',
          potensiTsunami: isTsunami,
          lat,
          lng,
          isoDate: f.properties?.time ? dateObj.toISOString() : undefined,
        });
      });
    }

    return {
      earthquakes,
      status: {
        source: 'EMSC',
        nama: t('EMSC Europe-Mediterranean'),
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
        nama: t('EMSC Europe-Mediterranean'),
        online: false,
        latencyMs: Math.round(performance.now() - startTime),
        lastSynced: formatToWib(new Date()),
        eventCount: 0,
        error: err.message || t('Gagal menghubungi portal EMSC'),
      },
    };
  }
}

export interface LiveSeismicFeedResult {
  earthquakes: Earthquake[];
  statuses: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  lastSyncedTimestamp: string;
  isAllLive: boolean;
}

const CACHE_KEY = 'megatrust_seismic_cache_v3';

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
          nama: t('BMKG InaTEWS'),
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: t('Dinonaktifkan di pengaturan'),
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
          nama: t('USGS Earthquake Hazards'),
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: t('Dinonaktifkan di pengaturan'),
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
          nama: t('EMSC Europe-Mediterranean'),
          online: false,
          latencyMs: 0,
          lastSynced: '-',
          eventCount: 0,
          error: t('Dinonaktifkan di pengaturan'),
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

  const nowStr = formatToWib(new Date());

  const result: LiveSeismicFeedResult = {
    earthquakes: combined,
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
