import { describeQuake, findTriggerQuakes, isSameEvent, QuakeMatch } from '../shared/quake';
import { FeedQuake } from './quakeFeed';
import { PushRow, PushTarget, Store } from './store';

export interface PushPayload {
  title: string;
  body: string;
  /** Same tag replaces an earlier alert instead of stacking. */
  tag: string;
  url: string;
}

export type SendPush = (target: PushTarget, payload: PushPayload) => Promise<void>;

/** 404 and 410 mean the browser dropped the subscription, so it is deleted. */
export const isGone = (err: unknown): boolean => {
  const status = (err as { statusCode?: number } | null)?.statusCode;
  return status === 404 || status === 410;
};

/** Coordinates are kept to about 1 km: enough to judge "within 200 km", not enough to find a house. */
const roundPlace = (value: number) => Math.round(value * 100) / 100;

export function createPushService(store: Store, send: SendPush, now: () => number = Date.now) {
  async function deliver(row: PushRow, payload: PushPayload): Promise<boolean> {
    try {
      await send(row, payload);
      return true;
    } catch (err) {
      if (isGone(err)) store.deletePushSubscription(row.endpoint);
      else console.error('[push] Gagal mengirim:', (err as Error).message);
      return false;
    }
  }

  const wasAlreadySent = (row: PushRow, match: QuakeMatch): boolean =>
    !!row.lastEvent &&
    isSameEvent(
      { quake: { magnitudo: 0, sumber: '', lat: row.lastEvent.lat, lng: row.lastEvent.lng }, time: row.lastEvent.time, distanceKm: 0 },
      match
    );

  return {
    subscribe(userId: string, target: PushTarget, place: { lat: number; lng: number }): void {
      store.savePushSubscription(userId, target, { lat: roundPlace(place.lat), lng: roundPlace(place.lng) });
    },

    unsubscribe(userId: string, endpoint: string): void {
      store.deletePushSubscription(endpoint, userId);
    },

    count(userId: string): number {
      return store.pushSubscriptionsOf(userId).length;
    },

    /** Sends one harmless message to this account's browsers so the setup can be checked without a real quake. */
    async sendTest(userId: string): Promise<number> {
      const rows = store.pushSubscriptionsOf(userId);
      const results = await Promise.all(
        rows.map((row) =>
          deliver(row, {
            title: 'Uji notifikasi MegaTrust Alert',
            body: 'Ini pesan uji, bukan peringatan gempa. Notifikasi latar belakang berfungsi di perangkat ini.',
            tag: 'megat-test',
            url: '/',
          })
        )
      );
      return results.filter(Boolean).length;
    },

    /** Tells each subscribed browser about the newest quake that meets its owner's thresholds. Returns how many were sent. */
    async notify(quakes: FeedQuake[]): Promise<number> {
      const at = now();
      let sent = 0;
      for (const row of store.allPushSubscriptions()) {
        const { minMagnitude, radiusKm } = store.getSettings(row.userId);
        const [match] = findTriggerQuakes(quakes, row, { minMagnitude, radiusKm }, row.lastEvent?.time ?? 0, at);
        if (!match || wasAlreadySent(row, match)) continue;

        const delivered = await deliver(row, {
          title: `Gempa M ${match.quake.magnitudo.toFixed(1)} dekat lokasi Anda`,
          // Only distance and source. The tsunami statement is the app's and BMKG's to make, not a push body's.
          body: `${describeQuake(match)}. Buka MegaTrust Alert untuk keterangan resmi dan arah evakuasi.`,
          tag: 'megat-quake',
          url: '/',
        });
        if (delivered) {
          store.markPushSent(row.endpoint, { time: match.time, lat: match.quake.lat, lng: match.quake.lng });
          sent++;
        }
      }
      return sent;
    },
  };
}

export type PushService = ReturnType<typeof createPushService>;
