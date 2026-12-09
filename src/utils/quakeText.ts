import { getLang, t } from '../i18n';

const DIRECTIONS: Record<string, string> = {
  utara: 'Utara',
  selatan: 'Selatan',
  timur: 'Timur',
  barat: 'Barat',
  timurlaut: 'Timur Laut',
  tenggara: 'Tenggara',
  baratdaya: 'Barat Daya',
  baratlaut: 'Barat Laut',
};

/**
 * BMKG writes the place in Indonesian ("Pusat gempa berada di laut 82 km Selatan Tanggamus").
 * USGS and EMSC already write English, so only the BMKG phrase needs converting, and only in English.
 */
export function placeText(lokasi: string): string {
  if (getLang() === 'id') return lokasi;
  const match = lokasi.match(/^Pusat gempa berada di (laut|darat) (\d+(?:[.,]\d+)?) km (\w+) (.+)$/i);
  if (!match) return lokasi;
  const [, medium, km, bearing, place] = match;
  const direction = DIRECTIONS[bearing.toLowerCase()];
  if (!direction) return lokasi;
  const vars = { km, arah: t(direction), tempat: place };
  return medium.toLowerCase() === 'laut'
    ? t('Pusat gempa di laut, {km} km {arah} {tempat}', vars)
    : t('Pusat gempa di darat, {km} km {arah} {tempat}', vars);
}

/** BMKG prints "6.20 LS - 104.83 BT"; English readers know the same marks as S, N, E and W. */
export function coordinateText(koordinat: string): string {
  if (getLang() === 'id') return koordinat;
  return koordinat
    .replace(/\bLS\b/g, 'S')
    .replace(/\bLU\b/g, 'N')
    .replace(/\bBT\b/g, 'E')
    .replace(/\bBB\b/g, 'W');
}
