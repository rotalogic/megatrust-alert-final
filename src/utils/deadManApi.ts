import { EmergencyContact, UserLocation, SosDeliveryResult } from '../types';

export interface DeadManServerStatus {
  ok: boolean;
  status: 'idle' | 'counting' | 'safe' | 'dispatched';
  deadlineAt?: number | null;
  durationSeconds?: number;
  dispatch?: { message: string; results: SosDeliveryResult[] } | null;
  location?: UserLocation | null;
}

/**
 * Arms the server-side countdown, giving it everything it needs to send the
 * SOS entirely on its own: last known location, contacts (with whatever
 * Telegram/CallMeBot credentials are configured), and the Telegram bot token.
 * This is what lets the alert still fire if the phone dies, loses signal, or
 * the browser tab gets closed/frozen before the deadline - the countdown then
 * lives on the server, not in this tab. Identified by the logged-in user's
 * session cookie, never by an id this code hands over.
 * Returns false if the server is unreachable so the caller can fall back to
 * the pure client-side timer.
 */
export async function registerDeadManSession(
  durationSeconds: number,
  userLocation: UserLocation,
  contacts: EmergencyContact[],
  telegramBotToken: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/dead-man/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        durationSeconds,
        userLocation,
        contacts,
        telegramBotToken: telegramBotToken || null,
      }),
    });
    const data = await res.json();
    return !!data.ok;
  } catch {
    return false;
  }
}

export async function sendDeadManHeartbeat(userLocation: UserLocation): Promise<void> {
  try {
    await fetch('/api/dead-man/heartbeat', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userLocation }),
    });
  } catch {
    // Best-effort: if this fails, server-side dispatch just uses the last
    // successfully reported location instead of the most recent one.
  }
}

export async function confirmSafeOnServer(): Promise<void> {
  try {
    await fetch('/api/dead-man/confirm-safe', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore: worst case the server dispatches an SOS the user already
    // resolved locally; the "Kirim Ulang SOS" / re-arm flow still works.
  }
}

export async function fetchDeadManStatus(): Promise<DeadManServerStatus> {
  try {
    const res = await fetch('/api/dead-man/status', { credentials: 'include' });
    return await res.json();
  } catch {
    return { ok: false, status: 'idle' };
  }
}
