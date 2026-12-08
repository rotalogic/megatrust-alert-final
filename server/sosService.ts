import { randomUUID } from 'node:crypto';
import { buildSosMessage, deriveSosStatus, SosContact, SosDeliveryResult, SosLocation, SosRecord, SosTrigger } from '../shared/sos';
import { Store, Timer } from './store';

export type Deliver = (contacts: SosContact[], botToken: string, message: string) => Promise<SosDeliveryResult[]>;

/** Timers this short exist only for rehearsal, so their message says so. */
const REHEARSAL_SECONDS = 60;

export class TimerConflictError extends Error {}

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

  async function dispatch(timer: Timer): Promise<boolean> {
    if (!store.transition(timer.userId, timer.runId, 'counting', 'sending')) return false;
    try {
      await send(timer.userId, {
        runId: timer.runId,
        trigger: 'timer',
        isTest: timer.isTest,
        location: timer.location,
        durationSeconds: timer.durationSeconds,
      });
      store.transition(timer.userId, timer.runId, 'sending', 'dispatched');
      return true;
    } catch (err) {
      store.transition(timer.userId, timer.runId, 'sending', 'counting');
      throw err;
    }
  }

  return {
    arm(userId: string, input: { durationSeconds: number; location: SosLocation | null; isTest: boolean }): Timer {
      const isTest = input.isTest || input.durationSeconds <= REHEARSAL_SECONDS;
      const current = store.getTimer(userId);
      if (isTest && current?.status === 'counting' && !current.isTest) {
        throw new TimerConflictError('Timer darurat sedang berjalan. Tekan "Saya Aman" dulu sebelum uji coba.');
      }
      return store.startTimer({
        userId,
        status: 'counting',
        durationSeconds: input.durationSeconds,
        deadlineAt: now() + input.durationSeconds * 1000,
        isTest,
        location: input.location,
      });
    },

    state(userId: string) {
      const timer = store.getTimer(userId);
      if (!timer) return { status: 'idle' as const };
      return {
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
      try {
        return await send(userId, { runId: timer.runId, trigger: 'manual', isTest: false, location: input.location });
      } finally {
        store.transition(userId, timer.runId, 'sending', 'dispatched');
      }
    },

    async dispatchOverdue(): Promise<number> {
      const outcomes = await Promise.allSettled(store.overdueTimers(now()).map(dispatch));
      outcomes.forEach((o) => o.status === 'rejected' && console.error('[sos] Pengiriman gagal:', o.reason));
      return outcomes.filter((o) => o.status === 'fulfilled' && o.value).length;
    },
  };
}

export type SosService = ReturnType<typeof createSosService>;
