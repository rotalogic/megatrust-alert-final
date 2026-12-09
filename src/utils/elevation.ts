import { UserLocation } from '../types';
import { SAFE_ELEVATION_M } from '../../shared/higherGround';
import { t } from '../i18n';

export { SAFE_ELEVATION_M };

/** Null for the stand-in position and when the terrain service gave no answer. */
export const knownElevation = (location: UserLocation): number | null =>
  location.isPlaceholder || location.elevationUnknown ? null : location.elevasi;

export function elevationText(location: UserLocation, unit = 'mdpl'): string {
  const metres = knownElevation(location);
  return metres === null ? t('elevasi belum diketahui') : `${metres} ${unit}`;
}

type PointWithElevation = { elevasi: number | null };

/** "+40 mdpl", or null when the source states no elevation for the point. */
export const pointElevation = (point: PointWithElevation): string | null =>
  point.elevasi === null ? null : t('+{elevasi} mdpl', { elevasi: point.elevasi });

/** Same as `pointElevation`, shortened to "+40m" for map pins. */
export const pointElevationShort = (point: PointWithElevation): string | null =>
  point.elevasi === null ? null : `+${point.elevasi}m`;

export const NO_POINT_ELEVATION = 'elevasi tidak tercantum di sumber';

/** Metres to climb from where the user stands, or null when either side is unknown. */
export const climbMetres = (point: PointWithElevation, myElevation: number | null): number | null =>
  point.elevasi === null || myElevation === null ? null : point.elevasi - myElevation;

export function elevationZone(location: UserLocation): 'unknown' | 'low' | 'high' {
  const metres = knownElevation(location);
  if (metres === null) return 'unknown';
  return metres < SAFE_ELEVATION_M ? 'low' : 'high';
}
