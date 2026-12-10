import { UserLocation } from '../types';
import { t } from '../i18n';

export interface GpsDetectionResult {
  location: UserLocation;
}

/**
 * Fetch elevation for given lat/lng using Open-Meteo public terrain elevation API.
 */
export async function fetchElevation(lat: number, lng: number): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.elevation) && typeof data.elevation[0] === 'number') {
        return Math.round(data.elevation[0]);
      }
    }
  } catch {
    // network timeout or offline - handled gracefully below
  }
  return null;
}

/**
 * Reverse-geocode coordinates to readable place name via OpenStreetMap Nominatim
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=14`,
      { 
        headers: { 'Accept-Language': 'id,en' },
        signal: AbortSignal.timeout(3500) 
      }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data.address;
      if (addr) {
        const primary = addr.suburb || addr.neighbourhood || addr.village || addr.town || addr.city_district || addr.city;
        const secondary = addr.city || addr.regency || addr.county || addr.state;
        if (primary && secondary) {
          return `${primary}, ${secondary}`;
        }
        if (primary) return primary;
        if (data.display_name) {
          const parts = data.display_name.split(',');
          return parts.slice(0, 2).join(',').trim();
        }
      }
    }
  } catch {
    // offline or blocked
  }
  return t('Koordinat ({lat}°, {lng}°)', { lat: lat.toFixed(4), lng: lng.toFixed(4) });
}

/**
 * Request real device GPS location with elevation & place name
 */
export async function getRealDeviceLocation(): Promise<GpsDetectionResult> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error(t('Browser Anda tidak mendukung layanan Geolocation.')));
      return;
    }
    // Browsers report this as a refused permission, which would blame the user.
    if (!window.isSecureContext) {
      reject(new Error(t('GPS hanya bisa dipakai lewat alamat HTTPS. Pilih lokasi secara manual.')));
      return;
    }

    // The first fix is often a coarse Wi-Fi or cell guess. Keep listening for a few seconds
    // and use the sharpest reading, so the pin lands where the person actually is.
    const wanted = 40;
    // A laptop can take a long time for its first reading, but once one arrives only a few more seconds are worth it.
    const firstReadingMs = 25000;
    const refineMs = 8000;
    let lastError: GeolocationPositionError | null = null;
    let best: GeolocationPosition | null = null;
    // Some devices replay a position they stored earlier; it is only used when nothing fresher arrives.
    let replayed: GeolocationPosition | null = null;
    const freshMs = 2 * 60 * 1000;
    let finished = false;
    let watchId = 0;
    let timer = 0;

    const finish = (action: () => void) => {
      if (finished) return;
      finished = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      action();
    };

    const useBestSoFar = () => {
      const pick = best ?? replayed;
      if (pick) finish(() => accept(pick));
      else failWith(lastError ?? { code: 3 } as GeolocationPositionError);
    };

    let refining = false;
    const onPosition = (pos: GeolocationPosition) => {
      if (finished) return;
      if (!refining) {
        refining = true;
        clearTimeout(timer);
        timer = window.setTimeout(useBestSoFar, refineMs);
      }
      if (Date.now() - pos.timestamp > freshMs) {
        replayed = pos;
        return;
      }
      if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos;
      if (pos.coords.accuracy <= wanted) finish(() => accept(pos));
    };

    const accept = async (pos: GeolocationPosition) => {
      {
        const { latitude, longitude, accuracy } = pos.coords;

        // The device's altitude is measured from the WGS84 ellipsoid, not sea level, so it is not used.
        const terrain = await fetchElevation(latitude, longitude);
        const finalElevation = terrain ?? 0;

        // Reverse geocode place name
        const placeName = await reverseGeocode(latitude, longitude);

        const now = new Date();
        const timeStr = t('{v}:{v2} WIB', { v: String(now.getHours()).padStart(2, '0'), v2: String(now.getMinutes()).padStart(2, '0') });

        const location: UserLocation = {
          nama: t('{placeName} (GPS Asli)', { placeName }),
          lat: latitude,
          lng: longitude,
          elevasi: finalElevation,
          elevationUnknown: terrain === null,
          isRisky: finalElevation < 40,
          isRealGps: true,
          accuracyMeters: Math.round(accuracy),
          updatedAt: timeStr,
          recordedAt: now.toISOString(),
        };

        // Cache into localStorage
        try {
          localStorage.setItem('megatrust_user_location', JSON.stringify(location));
        } catch {
          // ignore
        }

        resolve({ location });
      }
    };

    const failWith = async (err: GeolocationPositionError) => {
      let message = t('Gagal mengakses GPS perangkat.');
      if (err.code === 1) {
        // Chrome and Edge also report code 1 when the operating system's location service is off,
        // so the stored permission tells the two causes apart.
        const state = await navigator.permissions?.query({ name: 'geolocation' }).then((p) => p.state).catch(() => undefined);
        message =
          state === 'denied'
            ? t('Izin lokasi diblokir untuk situs ini. Klik ikon gembok di sebelah alamat situs, ubah Lokasi menjadi Izinkan, lalu muat ulang halaman.')
            : t('Situs ini sudah boleh memakai lokasi, tetapi perangkat menolak memberikannya. Nyalakan layanan lokasi di perangkat (Windows: Pengaturan, Privasi, Lokasi, dan izinkan aplikasi desktop), lalu coba lagi.');
      } else if (err.code === 2) {
        message = t('Sinyal GPS tidak tersedia atau perangkat sedang offline.');
      } else if (err.code === 3) {
        message = t('Waktu permintaan lokasi habis (timeout).');
      }
      finish(() => reject(new Error(message)));
    };

    // Slow or unavailable errors are not final while the other request may still answer.
    const onError = (err: GeolocationPositionError) => {
      if (finished) return;
      if (err.code === 1) {
        if (best ?? replayed) useBestSoFar();
        else failWith(err);
        return;
      }
      lastError = err;
    };

    // A quick network reading first, then the high-accuracy watch refines it.
    navigator.geolocation.getCurrentPosition(onPosition, onError, {
      enableHighAccuracy: false,
      timeout: 20000,
      maximumAge: 30000,
    });
    watchId = navigator.geolocation.watchPosition(onPosition, onError, {
      enableHighAccuracy: true,
      timeout: 30000,
      maximumAge: 0,
    });
    timer = window.setTimeout(useBestSoFar, firstReadingMs);
  });
}

/**
 * Convenience aliases
 */
export async function getUserLocationWithElevation(): Promise<UserLocation> {
  const res = await getRealDeviceLocation();
  return res.location;
}

/**
 * Search real places, cities, and coastal areas in Indonesia via OpenStreetMap Nominatim
 */
export async function searchRealLocation(query: string): Promise<UserLocation[]> {
  if (!query || query.trim().length < 2) return [];
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + t(', Indonesia'))}&limit=6&addressdetails=1`,
      { 
        headers: { 'Accept-Language': 'id,en' }, 
        signal: AbortSignal.timeout(4500) 
      }
    );
    if (res.ok) {
      const items = await res.json();
      const results: UserLocation[] = [];
      for (const item of items) {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        const terrain = await fetchElevation(lat, lng);
        const elev = terrain ?? 0;
        const shortName = item.display_name.split(',').slice(0, 3).join(',').trim();
        results.push({
          nama: shortName,
          lat,
          lng,
          elevasi: elev,
          elevationUnknown: terrain === null,
          isRisky: elev < 40,
          isRealGps: false,
        });
      }
      return results;
    }
  } catch (err) {
    console.warn('Real geocoding search error:', err);
  }
  return [];
}

/**
 * Resolve arbitrary real coordinates with live reverse geocoding and elevation
 */
export async function lookupCoordinates(lat: number, lng: number): Promise<UserLocation> {
  const terrain = await fetchElevation(lat, lng);
  const elev = terrain ?? 0;
  const placeName = await reverseGeocode(lat, lng);
  return {
    nama: placeName,
    lat,
    lng,
    elevasi: elev,
    elevationUnknown: terrain === null,
    isRisky: elev < 40,
    isRealGps: false,
  };
}

/**
 * Shortcuts to coastal areas. Elevation is looked up when one is chosen.
 */
export const REAL_INDONESIA_COASTAL_REGIONS: UserLocation[] = [
  { nama: 'Pesisir Padang, Sumatera Barat (Megathrust Mentawai)', lat: -0.9492, lng: 100.3543 },
  { nama: 'Pesisir Pelabuhan Ratu, Sukabumi (Megathrust Selat Sunda)', lat: -6.9856, lng: 106.5408 },
  { nama: 'Pesisir Cilacap & Pantai Teluk Penyu, Jawa Tengah', lat: -7.7325, lng: 109.0223 },
  { nama: 'Pesisir Pacitan & Teluk Pacitan, Jawa Timur', lat: -8.2257, lng: 111.0963 },
  { nama: 'Pesisir Meulaboh, Aceh Barat (Megathrust Aceh-Andaman)', lat: 4.1449, lng: 96.1285 },
  { nama: 'Pesisir Kuta & Sanur, Denpasar, Bali', lat: -8.7214, lng: 115.1728 },
  { nama: 'Pesisir Ampenan & Mataram, Nusa Tenggara Barat', lat: -8.5786, lng: 116.0821 },
  { nama: 'Pesisir Teluk Palu & Donggala, Sulawesi Tengah', lat: -0.8917, lng: 119.8707 },
].map((region) => ({ ...region, elevasi: 0, elevationUnknown: true, isRisky: true, isRealGps: false }));
