import { useEffect, useState } from 'react';
import { SafePoint, UserLocation } from '../types';
import { findHigherGround } from '../utils/higherGround';
import type { HigherGroundStatus } from '../utils/routeService';

interface Result {
  points: SafePoint[];
  status: HigherGroundStatus;
}

/** Terrain-based estimates for the user's current spot; re-runs only when the spot really moves (about 110 m). */
export function useHigherGround(location: UserLocation): Result {
  const [result, setResult] = useState<Result>({ points: [], status: 'idle' });
  const enabled = !location.isPlaceholder;
  const lat = Number(location.lat.toFixed(3));
  const lng = Number(location.lng.toFixed(3));
  const elevation = location.elevationUnknown ? null : location.elevasi;

  useEffect(() => {
    if (!enabled) {
      setResult({ points: [], status: 'idle' });
      return;
    }
    let cancelled = false;
    setResult({ points: [], status: 'loading' });
    findHigherGround({ ...location, lat, lng, elevasi: elevation ?? 0, elevationUnknown: elevation === null })
      .then((points) => !cancelled && setResult({ points, status: 'ready' }))
      .catch(() => !cancelled && setResult({ points: [], status: 'error' }));
    return () => {
      cancelled = true;
    };
    // `location` is reduced to its rounded parts above on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, lat, lng, elevation]);

  return result;
}
