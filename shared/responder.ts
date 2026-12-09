// What a responder may see: counts of accounts that chose to share, never who they are.

export type ResponderCategory = 'aman' | 'menunggu' | 'sos' | 'belum';
export type ResponderCounts = Record<ResponderCategory, number>;

/** One account that opted in, with its latest timer if it has one. */
export interface SharingRow {
  status: 'idle' | 'counting' | 'sending' | 'safe' | 'dispatched' | null;
  isTest: boolean;
  deadlineAt: number | null;
  lat: number | null;
  lng: number | null;
}

export interface AreaSummary {
  label: string;
  total: number;
  counts: ResponderCounts;
}

export interface ResponderSummary {
  total: number;
  counts: ResponderCounts;
  areas: AreaSummary[];
  /** Areas with fewer accounts than this are not itemised, so nobody can be picked out. */
  minGroup: number;
  /** Accounts in areas too small to list. They are still in the totals. */
  inSmallAreas: number;
}

export const MIN_GROUP = 3;
/** About 28 km. Coarse enough that an area never points at a street or a house. */
const CELL_DEGREES = 0.25;
/** A timer that ended longer ago than this says nothing about where someone is now. */
const FRESH_MS = 24 * 60 * 60 * 1000;
const UNKNOWN_AREA = 'Lokasi tidak diketahui';

const empty = (): ResponderCounts => ({ aman: 0, menunggu: 0, sos: 0, belum: 0 });

export function categorize(row: SharingRow, now: number): ResponderCategory {
  if (!row.status || row.isTest || row.deadlineAt === null || now - row.deadlineAt > FRESH_MS) return 'belum';
  if (row.status === 'safe') return 'aman';
  if (row.status === 'dispatched') return 'sos';
  if (row.status === 'counting' || row.status === 'sending') return 'menunggu';
  return 'belum';
}

const cell = (value: number) => Math.floor(value / CELL_DEGREES) * CELL_DEGREES + CELL_DEGREES / 2;
const degrees = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(2).replace('.', ',')}° ${value < 0 ? negative : positive}`;

export function areaLabel(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return UNKNOWN_AREA;
  return `Sekitar ${degrees(cell(lat), 'LU', 'LS')}, ${degrees(cell(lng), 'BT', 'BB')}`;
}

export function summarize(rows: SharingRow[], now: number): ResponderSummary {
  const counts = empty();
  const byArea = new Map<string, AreaSummary>();
  for (const row of rows) {
    const category = categorize(row, now);
    counts[category]++;
    const label = areaLabel(row.lat, row.lng);
    const area = byArea.get(label) ?? { label, total: 0, counts: empty() };
    area.total++;
    area.counts[category]++;
    byArea.set(label, area);
  }
  const all = [...byArea.values()];
  const areas = all.filter((a) => a.total >= MIN_GROUP).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  return {
    total: rows.length,
    counts,
    areas,
    minGroup: MIN_GROUP,
    inSmallAreas: all.filter((a) => a.total < MIN_GROUP).reduce((sum, a) => sum + a.total, 0),
  };
}
