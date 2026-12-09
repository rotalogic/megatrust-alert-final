import { Quake } from '../shared/quake';

// The same public feeds the app reads in the browser.
const BMKG_AUTOGEMPA = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const BMKG_GEMPATERKINI = 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json';
const USGS_M45_DAY = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';

export interface FeedQuake extends Quake {
  lokasi: string;
}

function bmkgRecord(item: any): FeedQuake | null {
  const magnitudo = parseFloat(item?.Magnitude);
  const [lat, lng] = String(item?.Coordinates ?? '').split(',').map(Number);
  const time = Date.parse(item?.DateTime);
  // A record missing magnitude, position or time is skipped, never filled in.
  if (!Number.isFinite(magnitudo) || !Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(time)) return null;
  return { magnitudo, lat, lng, sumber: 'BMKG', isoDate: new Date(time).toISOString(), lokasi: String(item.Wilayah ?? 'wilayah tidak disebutkan') };
}

export function parseBmkg(autogempa: unknown, gempaterkini: unknown): FeedQuake[] {
  const latest = (autogempa as any)?.Infogempa?.gempa;
  const list = (gempaterkini as any)?.Infogempa?.gempa;
  return [latest, ...(Array.isArray(list) ? list : [])].map(bmkgRecord).filter((q): q is FeedQuake => q !== null);
}

export function parseUsgs(geojson: unknown): FeedQuake[] {
  const features = (geojson as any)?.features;
  if (!Array.isArray(features)) return [];
  const quakes: FeedQuake[] = [];
  for (const feature of features) {
    const coordinates = feature?.geometry?.coordinates;
    const magnitudo = feature?.properties?.mag;
    const time = feature?.properties?.time;
    if (!Array.isArray(coordinates) || typeof magnitudo !== 'number' || typeof time !== 'number') continue;
    const [lng, lat] = coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    quakes.push({ magnitudo, lat, lng, sumber: 'USGS', isoDate: new Date(time).toISOString(), lokasi: String(feature.properties.place ?? 'wilayah tidak disebutkan') });
  }
  return quakes;
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${url} menjawab ${response.status}`);
  return response.json();
}

/** Each agency is tried on its own, so one outage does not hide quakes the other still reports. */
export async function fetchQuakes(): Promise<FeedQuake[]> {
  const [auto, terkini, usgs] = await Promise.allSettled([getJson(BMKG_AUTOGEMPA), getJson(BMKG_GEMPATERKINI), getJson(USGS_M45_DAY)]);
  const value = (r: PromiseSettledResult<unknown>) => (r.status === 'fulfilled' ? r.value : null);
  if (auto.status === 'rejected' && terkini.status === 'rejected' && usgs.status === 'rejected') {
    throw new Error('Semua sumber gempa tidak terjangkau');
  }
  return [...parseBmkg(value(auto), value(terkini)), ...parseUsgs(value(usgs))];
}
