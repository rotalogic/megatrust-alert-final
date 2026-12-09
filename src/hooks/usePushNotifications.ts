import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import { UserLocation } from '../types';
import { t } from '../i18n';

export type PushState =
  | 'checking'
  | 'unsupported'
  | 'needs-install'
  | 'dev-build'
  | 'server-off'
  | 'blocked'
  | 'off'
  | 'on';

interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

/** The server only needs the area, so the place is cut to about 1 km before it leaves the phone. */
const coarse = (location: UserLocation) => ({
  lat: Math.round(location.lat * 100) / 100,
  lng: Math.round(location.lng * 100) / 100,
});

/**
 * Web Push for quake alerts while the app is closed. Without it (unsupported browser, no server keys,
 * permission refused) alerts still come from the app's own polling, but only while it is open.
 */
export function usePushNotifications(location: UserLocation) {
  const [state, setState] = useState<PushState>('checking');
  const [config, setConfig] = useState<PushConfig | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hasPlace = !location.isPlaceholder;
  const place = coarse(location);

  const currentSubscription = async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription());

  useEffect(() => {
    let cancelled = false;
    const set = (next: PushState) => !cancelled && setState(next);

    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        return set(isIos() && !isInstalled() ? 'needs-install' : 'unsupported');
      }
      if (!import.meta.env.PROD) return set('dev-build');
      let loaded: PushConfig;
      try {
        loaded = await api<PushConfig>('/push/config');
      } catch {
        return set('server-off');
      }
      if (cancelled) return;
      setConfig(loaded);
      if (!loaded.enabled || !loaded.publicKey) return set('server-off');
      if (Notification.permission === 'denied') return set('blocked');
      set((await currentSubscription()) ? 'on' : 'off');
    })().catch(() => set('unsupported'));

    return () => {
      cancelled = true;
    };
  }, []);

  // The server judges "near me" from the saved place, so it follows the user when the location changes.
  useEffect(() => {
    if (state !== 'on' || !hasPlace) return;
    (async () => {
      const subscription = await currentSubscription();
      if (subscription) await api('/push/subscription', 'PUT', { subscription: subscription.toJSON(), location: place });
    })().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, hasPlace, place.lat, place.lng]);

  const enable = useCallback(async () => {
    if (!config?.publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setState(Notification.permission === 'denied' ? 'blocked' : 'off');
        setMessage(t('Izin notifikasi tidak diberikan.'));
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      // Some browsers (and browsers without a Google connection) never answer; do not leave the button spinning.
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await Promise.race([
          registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.publicKey) }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(t('Browser tidak mendapat jawaban dari layanan push. Coba lagi saat online, atau pakai Chrome, Edge, atau Firefox biasa.'))), 20_000)
          ),
        ]));
      await api('/push/subscription', 'PUT', { subscription: subscription.toJSON(), location: place });
      setState('on');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('Gagal mengaktifkan notifikasi.'));
    } finally {
      setBusy(false);
    }
  }, [config, place.lat, place.lng]);

  const disable = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        await api('/push/subscription', 'DELETE', { endpoint: subscription.endpoint }).catch(() => undefined);
        await subscription.unsubscribe();
      }
      setState('off');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('Gagal mematikan notifikasi.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTest = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api('/push/test', 'POST', {});
      setMessage(t('Pesan uji dikirim. Bila tidak muncul dalam beberapa detik, periksa pengaturan notifikasi perangkat.'));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t('Gagal mengirim pesan uji.'));
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, message, busy, hasPlace, enable, disable, sendTest };
}
