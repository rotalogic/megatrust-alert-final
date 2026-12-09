import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../utils/api';
import { sendFromBrowser } from '../utils/sosFallback';
import { describeQuake, QuakeMatch } from '../../shared/quake';
import type { DeadManStatus, EmergencyContact, SosRecord, UserLocation } from '../types';
import { t } from '../i18n';

interface ServerTimer {
  status: DeadManStatus | 'sending';
  durationSeconds?: number;
  remainingSeconds?: number;
  isTest?: boolean;
  dispatch?: SosRecord | null;
  coveredUntil?: number;
  reason?: string | null;
}

type QuakeTrigger = { time: number; reason: string };

interface Timer {
  status: DeadManStatus;
  durationSeconds: number;
  deadline: number;
  isTest: boolean;
  /** True once the server holds this deadline, so it fires even if this phone dies. */
  serverBacked: boolean;
  isSending: boolean;
}

const IDLE: Timer = { status: 'idle', durationSeconds: 14400, deadline: 0, isTest: false, serverBacked: false, isSending: false };
const SERVER_GRACE_MS = 90_000;

export function useSosTimer(userId: string, location: UserLocation, contacts: EmergencyContact[], botToken: string) {
  const [timer, setTimer] = useState<Timer>(IDLE);
  const [record, setRecord] = useState<SosRecord | null>(null);
  const [history, setHistory] = useState<SosRecord[]>([]);
  const [safePending, setSafePending] = useState(false);
  const [isTestSending, setIsTestSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [reason, setReason] = useState<string | null>(null);
  /** Set once the first server check has finished, successfully or not. */
  const [ready, setReady] = useState(false);

  // Kept on the phone too, so a reload without signal does not re-trigger an answered quake.
  const coverKey = `megatrust_quake_cover_${userId}`;
  const coveredUntil = useRef(Number(localStorage.getItem(coverKey)) || 0);
  const cover = useCallback(
    (until: number) => {
      if (until <= coveredUntil.current) return;
      coveredUntil.current = until;
      localStorage.setItem(coverKey, String(until));
    },
    [coverKey]
  );
  const quakeRef = useRef<QuakeTrigger | undefined>(undefined);

  // Bumped by every local action so a slower, older server reply is ignored.
  const generation = useRef(0);
  const latest = useRef({ timer, location, contacts, botToken, safePending });
  latest.current = { timer, location, contacts, botToken, safePending };
  const gpsFix = useRef<UserLocation | null>(null);
  const fallbackRan = useRef(false);

  const currentLocation = () => gpsFix.current ?? latest.current.location;

  const refreshHistory = useCallback(() => {
    api<{ history: SosRecord[] }>('/sos/history').then((d) => setHistory(d.history)).catch(() => {});
  }, []);

  const apply = useCallback((server: ServerTimer) => {
    setNow(Date.now());
    setTimer({
      status: server.status === 'sending' ? 'dispatched' : server.status,
      durationSeconds: server.durationSeconds ?? IDLE.durationSeconds,
      deadline: Date.now() + (server.remainingSeconds ?? 0) * 1000,
      isTest: server.isTest ?? false,
      serverBacked: true,
      isSending: server.status === 'sending',
    });
    if (server.dispatch) setRecord(server.dispatch);
    setReason(server.reason ?? null);
    cover(server.coveredUntil ?? 0);
  }, [cover]);

  const sync = useCallback(async () => {
    const startedAt = generation.current;
    const server = await api<ServerTimer>('/sos/timer');
    if (startedAt !== generation.current || latest.current.safePending) return;
    // A countdown that never reached the server must not be erased by its older state.
    const local = latest.current.timer;
    if (local.status !== 'idle' && !local.serverBacked) return;
    apply(server);
    if (server.dispatch) refreshHistory();
  }, [apply, refreshHistory]);

  const register = useCallback(
    async (durationSeconds: number, isTest: boolean) => {
      const startedAt = generation.current;
      try {
        const server = await api<ServerTimer>('/sos/timer', 'POST', {
          durationSeconds,
          isTest,
          location: currentLocation(),
          quake: quakeRef.current,
        });
        if (startedAt === generation.current) apply(server);
      } catch (err) {
        if (startedAt !== generation.current) return;
        if (err instanceof ApiError && err.status === 409) {
          setError(err.message);
          generation.current += 1;
          setTimer(IDLE);
          sync().catch(() => {});
        }
      }
    },
    [apply, sync]
  );

  const arm = useCallback(
    (durationSeconds: number, options: { isTest?: boolean; quake?: QuakeTrigger } = {}) => {
      const isTest = options.isTest || durationSeconds <= 60;
      const running = latest.current.timer;
      if (isTest && running.status === 'counting' && !running.isTest) {
        setError(t('Timer darurat sedang berjalan. Tekan "Saya Aman" dulu sebelum uji coba.'));
        return;
      }
      generation.current += 1;
      fallbackRan.current = false;
      quakeRef.current = options.quake;
      setReason(options.quake?.reason ?? null);
      if (!isTest) cover(Date.now());
      setError(null);
      setSafePending(false);
      setRecord(null);
      setNow(Date.now());
      setTimer({ status: 'counting', durationSeconds, deadline: Date.now() + durationSeconds * 1000, isTest, serverBacked: false, isSending: false });
      register(durationSeconds, isTest);
    },
    [register, cover]
  );

  /** Starts the real countdown for a quake; false when one is already running. */
  const armFromQuake = useCallback(
    (match: QuakeMatch, durationSeconds: number) => {
      const t = latest.current.timer;
      if ((t.status === 'counting' || t.status === 'dispatched') && !t.isTest) return false;
      arm(durationSeconds, { quake: { time: match.time, reason: describeQuake(match) } });
      return true;
    },
    [arm]
  );

  const pushSafe = useCallback(async () => {
    try {
      await api('/sos/safe', 'POST');
      setSafePending(false);
    } catch {
      setSafePending(true);
    }
  }, []);

  const confirmSafe = useCallback(() => {
    generation.current += 1;
    setError(null);
    setSafePending(true);
    if (!latest.current.timer.isTest) cover(Date.now());
    setTimer((t) => ({ ...t, status: 'safe', isSending: false }));
    pushSafe();
  }, [pushSafe, cover]);

  const fallbackSend = useCallback(async (trigger: 'timer' | 'manual') => {
    const { timer: t, contacts: list, botToken: token } = latest.current;
    setTimer((prev) => ({ ...prev, status: 'dispatched', isSending: true }));
    const sent = await sendFromBrowser({
      contacts: list,
      botToken: token,
      location: currentLocation().isPlaceholder ? null : currentLocation(),
      trigger,
      isTest: t.isTest && trigger === 'timer',
      durationSeconds: t.durationSeconds,
    });
    setRecord(sent);
    setTimer((prev) => (prev.status === 'safe' ? prev : { ...prev, status: 'dispatched', isSending: false }));
  }, []);

  const sendNow = useCallback(async () => {
    generation.current += 1;
    setError(null);
    setTimer((t) => ({ ...t, status: 'dispatched', isTest: false, isSending: true }));
    setRecord(null);
    try {
      const data = await api<{ dispatch: SosRecord }>('/sos/send', 'POST', { location: currentLocation() });
      setRecord(data.dispatch);
      setTimer((t) => (t.status === 'safe' ? t : { ...t, serverBacked: true, isSending: false }));
      refreshHistory();
    } catch {
      await fallbackSend('manual');
    }
  }, [fallbackSend, refreshHistory]);

  const sendTest = useCallback(async () => {
    setError(null);
    setIsTestSending(true);
    try {
      const data = await api<{ dispatch: SosRecord }>('/sos/send', 'POST', { location: currentLocation(), isTest: true });
      setRecord(data.dispatch);
      refreshHistory();
    } catch (err) {
      setError(t('Uji kirim gagal: {message}', { message: (err as Error).message }));
    } finally {
      setIsTestSending(false);
    }
  }, [refreshHistory]);

  useEffect(() => {
    sync()
      .catch(() => setError(t('Server SOS tidak bisa dihubungi.')))
      .finally(() => setReady(true));
    refreshHistory();
  }, [sync, refreshHistory]);

  useEffect(() => {
    if (timer.status !== 'counting') return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [timer.status]);

  const secondsLeft = timer.status === 'counting' ? Math.max(0, Math.ceil((timer.deadline - now) / 1000)) : 0;
  const isDue = timer.status === 'counting' && secondsLeft === 0;

  const isRetrying = timer.status === 'dispatched' && !!record?.results.some((r) => r.bisaDicobaLagi);

  // Keep asking the server while it may be about to send, or retry registering.
  useEffect(() => {
    if (timer.status !== 'counting' && !timer.isSending && !isRetrying) return;
    const poll = setInterval(() => {
      const t = latest.current.timer;
      if (t.status === 'counting' && !t.serverBacked) {
        const left = Math.ceil((t.deadline - Date.now()) / 1000);
        // 60 s or less would be stored as a rehearsal; the phone fallback covers that window.
        if (left > 60) register(left, t.isTest);
      } else {
        sync().catch(() => {});
      }
    }, isDue || timer.isSending ? 3000 : 15_000);
    return () => clearInterval(poll);
  }, [timer.status, timer.isSending, isRetrying, isDue, register, sync]);

  // The phone sends on its own only if the server cannot be relied on.
  useEffect(() => {
    if (!isDue || fallbackRan.current) return;
    const timeout = setTimeout(
      () => {
        if (fallbackRan.current) return;
        fallbackRan.current = true;
        api<ServerTimer>('/sos/timer')
          .then((server) => (latest.current.timer.serverBacked ? apply(server) : fallbackSend('timer')))
          .catch(() => fallbackSend('timer'));
      },
      latest.current.timer.serverBacked ? SERVER_GRACE_MS : 0
    );
    return () => clearTimeout(timeout);
  }, [isDue, apply, fallbackSend]);

  useEffect(() => {
    if (!safePending) return;
    const retry = setInterval(pushSafe, 5000);
    window.addEventListener('online', pushSafe);
    return () => {
      clearInterval(retry);
      window.removeEventListener('online', pushSafe);
    };
  }, [safePending, pushSafe]);

  // While counting, follow the phone's position so the SOS reports where it is now.
  const followsGps = timer.status === 'counting' && location.accuracyMeters !== undefined;
  useEffect(() => {
    gpsFix.current = null;
    if (!followsGps || !('geolocation' in navigator)) return;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        gpsFix.current = {
          nama: t('Posisi GPS terbaru'),
          lat: coords.latitude,
          lng: coords.longitude,
          // The phone has moved since the terrain lookup, so no elevation is reported.
          elevasi: latest.current.location.elevasi,
          elevationUnknown: true,
          isRisky: latest.current.location.isRisky,
          isRealGps: true,
          recordedAt: new Date().toISOString(),
        };
      },
      () => {},
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [followsGps]);

  useEffect(() => {
    if (timer.status !== 'counting') return;
    const beat = () => api('/sos/heartbeat', 'POST', { location: currentLocation() }).catch(() => {});
    beat();
    const interval = setInterval(beat, 60_000);
    return () => clearInterval(interval);
  }, [timer.status, location]);

  return {
    ...timer,
    secondsLeft,
    reason,
    ready,
    coveredUntil: () => coveredUntil.current,
    armFromQuake,
    record,
    history,
    safePending,
    isTestSending,
    error,
    arm,
    confirmSafe,
    sendNow,
    sendTest,
  };
}

export type SosTimer = ReturnType<typeof useSosTimer>;
