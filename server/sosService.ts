import { randomUUID } from 'node:crypto';
import { buildSosMessage, deriveSosStatus, SosContact, SosDeliveryResult, SosLocation, SosRecord, SosTrigger } from '../shared/sos';
import { Store, Timer } from './store';

export type Deliver = (contacts: SosContact[], botToken: string, message: string) => Promise<SosDeliveryResult[]>;

/** Timers this short exist only for rehearsal, so their message says so. */
const REHEARSAL_SECONDS = 60;
/** Seconds to wait before each further attempt; about two hours in total. */
const RETRY_DELAYS = [30, 60, 120, 300, 600, 900, 1800, 3600];
const RETRY_LEASE_MS = 120_000;

export class TimerConflictError extends Error {}

export interface QuakeTrigger {
  time: number;
  reason: string;
}

export function createSosService(store: Store, deliver: Deliver, now: () => number = Date.now) {
  async function send(
    userId: string,
    input: { runId: string; trigger: SosTrigger; isTest: boolean; location: SosLocation | null; durationSeconds?: number }
  ): Promise<SosRecord> {
    const { contacts, telegramBotToken } = store.getSettings(userId);
    const message = buildSosMessage({ ...input, now: new Date(now()) });
    const results = await deliver(contacts, telegramBotToken, message);
    return store.addLog(userId, {
      runId: input.runId,
      createdAt: now(),
      trigger: input.trigger,
      isTest: input.isTest,
      status: deriveSosStatus(results),
      location: input.location,
      message,
      results,
    });
  }

  function planRetry(userId: string, entry: SosRecord, attempt: number): void {
    if (entry.isTest || !entry.results.some((r) => r.bisaDicobaLagi)) return;
    store.scheduleRetry(userId, entry.runId, attempt, now() + RETRY_DELAYS[attempt] * 1000);
  }

  const isActive = (userId: string, runId: string) => {
    const timer = store.getTimer(userId);
    return timer?.runId === runId && timer.status === 'dispatched';
  };

  async function retry({ userId, runId, attempt }: { userId: string; runId: string; attempt: number }): Promise<void> {
    if (!store.claimRetry(userId, now(), now() + RETRY_LEASE_MS)) return;
    const entry = store.logForRun(userId, runId);
    if (!entry || !isActive(userId, runId)) return store.clearRetry(userId);

    const { contacts, telegramBotToken } = store.getSettings(userId);
    const waiting = new Set(entry.results.filter((r) => r.bisaDicobaLagi).map((r) => r.contactId));
    const fresh = await deliver(contacts.filter((c) => waiting.has(c.id)), telegramBotToken, entry.message);
    if (!isActive(userId, runId)) return;

    const isLast = attempt + 1 >= RETRY_DELAYS.length;
    const results = entry.results.map((old) => {
      const result = fresh.find((r) => r.contactId === old.contactId) ?? old;
      // A contact removed since the first send has no fresh result and is dropped from the queue.
      const keepTrying = !isLast && result !== old && result.bisaDicobaLagi;
      return waiting.has(old.contactId) ? { ...result, bisaDicobaLagi: keepTrying } : old;
    });
    const updated = { ...entry, results, status: deriveSosStatus(results) };
    store.updateLog(updated);
    store.clearRetry(userId);
    if (!isLast) planRetry(userId, updated, attempt + 1);
  }

  async function dispatch(timer: Timer): Promise<boolean> {
    if (!store.transition(timer.userId, timer.runId, 'counting', 'sending')) return false;
    try {
      const entry = await send(timer.userId, {
        runId: timer.runId,
        trigger: 'timer',
        isTest: timer.isTest,
        location: timer.location,
        durationSeconds: timer.durationSeconds,
      });
      // False means "Saya Aman" arrived while sending, so nothing is retried.
      if (store.transition(timer.userId, timer.runId, 'sending', 'dispatched')) planRetry(timer.userId, entry, 0);
      return true;
    } catch (err) {
      store.transition(timer.userId, timer.runId, 'sending', 'counting');
      throw err;
    }
  }

  return {
    arm(
      userId: string,
      input: { durationSeconds: number; location: SosLocation | null; isTest: boolean; quake?: QuakeTrigger }
    ): Timer {
      const isTest = input.isTest || input.durationSeconds <= REHEARSAL_SECONDS;
      const current = store.getTimer(userId);
      const isRealRunning = !!current && !current.isTest && ['counting', 'sending', 'dispatched'].includes(current.status);
      if (isTest && current?.status === 'counting' && !current.isTest) {
        throw new TimerConflictError('Timer darurat sedang berjalan. Tekan "Saya Aman" dulu sebelum uji coba.');
      }
      // An aftershock, or the same quake seen by another device, never pushes a deadline back.
      if (input.quake && current && (isRealRunning || input.quake.time <= store.getCover(userId).coveredUntil)) {
        return current;
      }
      const timer = store.startTimer({
        userId,
        status: 'counting',
        durationSeconds: input.durationSeconds,
        deadlineAt: now() + input.durationSeconds * 1000,
        isTest,
        location: input.location,
      });
      if (!isTest) {
        store.setCover(userId, { coveredUntil: now(), runId: timer.runId, reason: input.quake?.reason ?? null });
      }
      return timer;
    },

    confirmSafe(userId: string): void {
      const timer = store.getTimer(userId);
      store.markSafe(userId);
      if (timer && !timer.isTest) store.setCover(userId, { coveredUntil: now(), runId: null, reason: null });
    },

    state(userId: string) {
      const timer = store.getTimer(userId);
      const cover = store.getCover(userId);
      if (!timer) return { status: 'idle' as const, coveredUntil: cover.coveredUntil };
      return {
        coveredUntil: cover.coveredUntil,
        reason: cover.runId === timer.runId ? cover.reason : null,
        status: timer.status,
        durationSeconds: timer.durationSeconds,
        remainingSeconds: Math.max(0, Math.ceil((timer.deadlineAt - now()) / 1000)),
        isTest: timer.isTest,
        dispatch: timer.status === 'dispatched' ? store.logForRun(userId, timer.runId) : null,
      };
    },

    async sendNow(userId: string, input: { location: SosLocation | null; isTest: boolean }): Promise<SosRecord> {
      if (input.isTest) {
        return send(userId, { runId: randomUUID(), trigger: 'test', isTest: true, location: input.location });
      }
      const timer = store.startTimer({
        userId,
        status: 'sending',
        durationSeconds: store.getSettings(userId).durationSeconds,
        deadlineAt: now(),
        isTest: false,
        location: input.location,
      });
      let entry: SosRecord | undefined;
      try {
        entry = await send(userId, { runId: timer.runId, trigger: 'manual', isTest: false, location: input.location });
        return entry;
      } finally {
        if (store.transition(userId, timer.runId, 'sending', 'dispatched') && entry) planRetry(userId, entry, 0);
      }
    },

    async retryFailed(): Promise<void> {
      const outcomes = await Promise.allSettled(store.dueRetries(now()).map(retry));
      outcomes.forEach((o) => o.status === 'rejected' && console.error('[sos] Kirim ulang gagal:', o.reason));
    },

    async dispatchOverdue(): Promise<number> {
      const outcomes = await Promise.allSettled(store.overdueTimers(now()).map(dispatch));
      outcomes.forEach((o) => o.status === 'rejected' && console.error('[sos] Pengiriman gagal:', o.reason));
      return outcomes.filter((o) => o.status === 'fulfilled' && o.value).length;
    },
  };
}

export type SosService = ReturnType<typeof createSosService>;
