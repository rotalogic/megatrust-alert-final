import { UserLocation } from '../types';

export const SAFE_ELEVATION_M = 40;

/** Null for the stand-in position and when the terrain service gave no answer. */
export const knownElevation = (location: UserLocation): number | null =>
  location.isPlaceholder || location.elevationUnknown ? null : location.elevasi;

export function elevationText(location: UserLocation, unit = 'mdpl'): string {
  const metres = knownElevation(location);
  return metres === null ? 'elevasi belum diketahui' : `${metres} ${unit}`;
}

export function elevationZone(location: UserLocation): 'unknown' | 'low' | 'high' {
  const metres = knownElevation(location);
  if (metres === null) return 'unknown';
  return metres < SAFE_ELEVATION_M ? 'low' : 'high';
}
