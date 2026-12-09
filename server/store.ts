import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { SosContact, SosLocation, SosRecord } from '../shared/sos';
import { DEFAULT_CRITERIA } from '../shared/quake';
import { SharingRow } from '../shared/responder';
import { SecretBox, plainBox } from './secretBox';

export type TimerStatus = 'idle' | 'counting' | 'sending' | 'safe' | 'dispatched';

export interface AccountSettings {
  contacts: SosContact[];
  telegramBotToken: string;
  durationSeconds: number;
  radiusKm: number;
  minMagnitude: number;
}

export interface QuakeCover {
  /** Quakes that started before this moment are already answered for. */
  coveredUntil: number;
  runId: string | null;
  reason: string | null;
}

export interface Timer {
  userId: string;
  runId: string;
  status: TimerStatus;
  durationSeconds: number;
  deadlineAt: number;
  isTest: boolean;
  location: SosLocation | null;
}

const DEFAULT_SETTINGS: AccountSettings = {
  contacts: [],
  telegramBotToken: '',
  durationSeconds: 14400,
  ...DEFAULT_CRITERIA,
};

type Row = Record<string, any>;

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushRow extends PushTarget {
  userId: string;
  lat: number;
  lng: number;
  /** The newest quake this browser was already told about; the same event is never sent twice. */
  lastEvent: { time: number; lat: number; lng: number } | null;
}

const toPushRow = (row: Row): PushRow => ({
  endpoint: row.endpoint,
  p256dh: row.p256dh,
  auth: row.auth,
  userId: row.user_id,
  lat: row.lat,
  lng: row.lng,
  lastEvent: row.last_event_time ? { time: row.last_event_time, lat: row.last_event_lat, lng: row.last_event_lng } : null,
});

export function createStore(filename: string, secrets: SecretBox = plainBox) {
  const db = new DatabaseSync(filename);

  /** A value that cannot be opened (the server secret changed) reads as empty, loudly, so SOS never crashes on it. */
  const openText = (stored: string): string => {
    try {
      return secrets.open(stored);
    } catch {
      console.error('[store] Kredensial tersimpan tidak bisa dibuka. Apakah BETTER_AUTH_SECRET berubah? Pengguna perlu mengisinya ulang.');
      return '';
    }
  };
  const sealContacts = (contacts: SosContact[]): string =>
    JSON.stringify(contacts.map((c) => (c.callMeBotApiKey ? { ...c, callMeBotApiKey: secrets.seal(c.callMeBotApiKey) } : c)));
  const openContacts = (json: string): SosContact[] =>
    (JSON.parse(json) as SosContact[]).map((c) => (c.callMeBotApiKey ? { ...c, callMeBotApiKey: openText(c.callMeBotApiKey) || undefined } : c));
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      contacts_json TEXT NOT NULL,
      bot_token TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sos_timers (
      user_id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      deadline_at INTEGER NOT NULL,
      is_test INTEGER NOT NULL,
      location_json TEXT
    );
    CREATE TABLE IF NOT EXISTS sos_log (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      run_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      entry_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sos_retries (
      user_id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      attempt INTEGER NOT NULL,
      next_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quake_cover (
      user_id TEXT PRIMARY KEY,
      covered_until INTEGER NOT NULL,
      run_id TEXT,
      reason TEXT
    );
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      last_event_time INTEGER NOT NULL DEFAULT 0,
      last_event_lat REAL,
      last_event_lng REAL
    );
    CREATE INDEX IF NOT EXISTS push_user ON push_subscriptions (user_id);
    CREATE TABLE IF NOT EXISTS responders (
      user_id TEXT PRIMARY KEY,
      added_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS responder_sharing (
      user_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sos_log_user ON sos_log (user_id, created_at DESC);
  `);

  const columns = new Set((db.prepare('PRAGMA table_info(user_settings)').all() as Row[]).map((c) => c.name));
  if (!columns.has('radius_km')) {
    db.exec(`ALTER TABLE user_settings ADD COLUMN radius_km INTEGER NOT NULL DEFAULT ${DEFAULT_CRITERIA.radiusKm}`);
    db.exec(`ALTER TABLE user_settings ADD COLUMN min_magnitude REAL NOT NULL DEFAULT ${DEFAULT_CRITERIA.minMagnitude}`);
  }

  const toTimer = (row: Row): Timer => ({
    userId: row.user_id,
    runId: row.run_id,
    status: row.status,
    durationSeconds: row.duration_seconds,
    deadlineAt: row.deadline_at,
    isTest: !!row.is_test,
    location: row.location_json ? JSON.parse(row.location_json) : null,
  });

  const toJson = (value: unknown) => (value ? JSON.stringify(value) : null);

  const clearRetry = (userId: string) => void db.prepare('DELETE FROM sos_retries WHERE user_id = ?').run(userId);

  return {
    close: () => db.close(),
    clearRetry,

    scheduleRetry(userId: string, runId: string, attempt: number, nextAt: number): void {
      db.prepare('INSERT OR REPLACE INTO sos_retries (user_id, run_id, attempt, next_at) VALUES (?, ?, ?, ?)').run(
        userId,
        runId,
        attempt,
        nextAt
      );
    },

    dueRetries(now: number): { userId: string; runId: string; attempt: number }[] {
      const rows = db.prepare('SELECT * FROM sos_retries WHERE next_at <= ?').all(now) as Row[];
      return rows.map((row) => ({ userId: row.user_id, runId: row.run_id, attempt: row.attempt }));
    },

    /** Pushes the retry into the future so an overlapping scan cannot send it twice. */
    claimRetry(userId: string, now: number, until: number): boolean {
      const result = db.prepare('UPDATE sos_retries SET next_at = ? WHERE user_id = ? AND next_at <= ?').run(until, userId, now);
      return Number(result.changes) === 1;
    },

    updateLog(entry: SosRecord): void {
      db.prepare('UPDATE sos_log SET entry_json = ? WHERE id = ?').run(JSON.stringify(entry), entry.id);
    },

    getSettings(userId: string): AccountSettings {
      const row = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId) as Row | undefined;
      if (!row) return { ...DEFAULT_SETTINGS };
      return {
        contacts: openContacts(row.contacts_json),
        telegramBotToken: openText(row.bot_token),
        durationSeconds: row.duration_seconds,
        radiusKm: row.radius_km,
        minMagnitude: row.min_magnitude,
      };
    },

    /** Run at start: rows saved before encryption existed are rewritten sealed. Returns how many changed. */
    sealStoredCredentials(): number {
      const rows = db.prepare('SELECT user_id, contacts_json, bot_token FROM user_settings').all() as Row[];
      const update = db.prepare('UPDATE user_settings SET contacts_json = ?, bot_token = ? WHERE user_id = ?');
      let changed = 0;
      for (const row of rows) {
        const contacts = sealContacts(JSON.parse(row.contacts_json));
        const token = secrets.seal(row.bot_token);
        if (contacts === row.contacts_json && token === row.bot_token) continue;
        update.run(contacts, token, row.user_id);
        changed++;
      }
      return changed;
    },

    saveSettings(userId: string, settings: AccountSettings): void {
      db.prepare(
        `INSERT OR REPLACE INTO user_settings
           (user_id, contacts_json, bot_token, duration_seconds, radius_km, min_magnitude)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        sealContacts(settings.contacts),
        secrets.seal(settings.telegramBotToken),
        settings.durationSeconds,
        settings.radiusKm,
        settings.minMagnitude
      );
    },

    getCover(userId: string): QuakeCover {
      const row = db.prepare('SELECT * FROM quake_cover WHERE user_id = ?').get(userId) as Row | undefined;
      return { coveredUntil: row?.covered_until ?? 0, runId: row?.run_id ?? null, reason: row?.reason ?? null };
    },

    setCover(userId: string, cover: QuakeCover): void {
      db.prepare('INSERT OR REPLACE INTO quake_cover (user_id, covered_until, run_id, reason) VALUES (?, ?, ?, ?)').run(
        userId,
        cover.coveredUntil,
        cover.runId,
        cover.reason
      );
    },

    getTimer(userId: string): Timer | null {
      const row = db.prepare('SELECT * FROM sos_timers WHERE user_id = ?').get(userId) as Row | undefined;
      return row ? toTimer(row) : null;
    },

    startTimer(timer: Omit<Timer, 'runId'>): Timer {
      const runId = randomUUID();
      clearRetry(timer.userId);
      db.prepare(
        `INSERT OR REPLACE INTO sos_timers
           (user_id, run_id, status, duration_seconds, deadline_at, is_test, location_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        timer.userId,
        runId,
        timer.status,
        timer.durationSeconds,
        timer.deadlineAt,
        timer.isTest ? 1 : 0,
        toJson(timer.location)
      );
      return { ...timer, runId };
    },

    updateLocation(userId: string, location: SosLocation): void {
      db.prepare(`UPDATE sos_timers SET location_json = ? WHERE user_id = ? AND status = 'counting'`).run(
        toJson(location),
        userId
      );
    },

    markSafe(userId: string): void {
      clearRetry(userId);
      db.prepare(`UPDATE sos_timers SET status = 'safe' WHERE user_id = ?`).run(userId);
    },

    overdueTimers(now: number): Timer[] {
      const rows = db.prepare(`SELECT * FROM sos_timers WHERE status = 'counting' AND deadline_at <= ?`).all(now);
      return (rows as Row[]).map(toTimer);
    },

    /** Moves one run between states; false means someone else changed it first. */
    transition(userId: string, runId: string, from: TimerStatus, to: TimerStatus): boolean {
      const result = db
        .prepare('UPDATE sos_timers SET status = ? WHERE user_id = ? AND run_id = ? AND status = ?')
        .run(to, userId, runId, from);
      return Number(result.changes) === 1;
    },

    /** A crash mid-send leaves 'sending'; resend, since a duplicate beats silence. */
    requeueInterrupted(): void {
      db.exec(`UPDATE sos_timers SET status = 'counting' WHERE status = 'sending'`);
    },

    addLog(userId: string, entry: Omit<SosRecord, 'id'>): SosRecord {
      const saved = { id: randomUUID(), ...entry };
      db.prepare('INSERT INTO sos_log (id, user_id, run_id, created_at, entry_json) VALUES (?, ?, ?, ?, ?)').run(
        saved.id,
        userId,
        saved.runId,
        saved.createdAt,
        JSON.stringify(saved)
      );
      return saved;
    },

    history(userId: string, limit = 10): SosRecord[] {
      const rows = db
        .prepare('SELECT entry_json FROM sos_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
        .all(userId, limit) as Row[];
      return rows.map((row) => JSON.parse(row.entry_json));
    },

    /** One row per browser. Re-subscribing moves the row to the current account and place. */
    savePushSubscription(userId: string, sub: PushTarget, place: { lat: number; lng: number }): void {
      db.prepare(
        `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, lat, lng) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh,
           auth = excluded.auth, lat = excluded.lat, lng = excluded.lng`
      ).run(sub.endpoint, userId, sub.p256dh, sub.auth, place.lat, place.lng);
    },

    deletePushSubscription(endpoint: string, userId?: string): void {
      if (userId) db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').run(endpoint, userId);
      else db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
    },

    pushSubscriptionsOf(userId: string): PushRow[] {
      return (db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId) as Row[]).map(toPushRow);
    },

    allPushSubscriptions(): PushRow[] {
      return (db.prepare('SELECT * FROM push_subscriptions').all() as Row[]).map(toPushRow);
    },

    markPushSent(endpoint: string, event: { time: number; lat: number; lng: number }): void {
      db.prepare('UPDATE push_subscriptions SET last_event_time = ?, last_event_lat = ?, last_event_lng = ? WHERE endpoint = ?').run(
        event.time,
        event.lat,
        event.lng,
        endpoint
      );
    },

    /** Roles are given only by someone with access to the server (see responderCli.ts), never through the app. */
    isResponder(userId: string): boolean {
      return !!db.prepare('SELECT 1 FROM responders WHERE user_id = ?').get(userId);
    },

    addResponder(userId: string, at: number): void {
      db.prepare('INSERT OR IGNORE INTO responders (user_id, added_at) VALUES (?, ?)').run(userId, at);
    },

    removeResponder(userId: string): boolean {
      return Number(db.prepare('DELETE FROM responders WHERE user_id = ?').run(userId).changes) === 1;
    },

    listResponderIds(): string[] {
      return (db.prepare('SELECT user_id FROM responders ORDER BY added_at').all() as Row[]).map((r) => r.user_id);
    },

    /** Off unless the account turned it on. */
    isSharing(userId: string): boolean {
      return !!(db.prepare('SELECT enabled FROM responder_sharing WHERE user_id = ?').get(userId) as Row | undefined)?.enabled;
    },

    setSharing(userId: string, enabled: boolean): void {
      db.prepare('INSERT OR REPLACE INTO responder_sharing (user_id, enabled) VALUES (?, ?)').run(userId, enabled ? 1 : 0);
    },

    /** Only accounts that opted in; user ids stay in the server and never reach the response. */
    sharingRows(): SharingRow[] {
      const rows = db
        .prepare(
          `SELECT t.status AS status, t.is_test AS is_test, t.deadline_at AS deadline_at, t.location_json AS location_json
             FROM responder_sharing s LEFT JOIN sos_timers t ON t.user_id = s.user_id
            WHERE s.enabled = 1`
        )
        .all() as Row[];
      return rows.map((row) => {
        const location = row.location_json ? JSON.parse(row.location_json) : null;
        return {
          status: row.status ?? null,
          isTest: !!row.is_test,
          deadlineAt: row.deadline_at ?? null,
          lat: typeof location?.lat === 'number' ? location.lat : null,
          lng: typeof location?.lng === 'number' ? location.lng : null,
        };
      });
    },

    logForRun(userId: string, runId: string): SosRecord | null {
      const row = db
        .prepare('SELECT entry_json FROM sos_log WHERE user_id = ? AND run_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(userId, runId) as Row | undefined;
      return row ? JSON.parse(row.entry_json) : null;
    },
  };
}

export type Store = ReturnType<typeof createStore>;
