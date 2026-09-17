import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Persistent store for the Dead Man's Switch: this is the whole point of having
// a server at all. As long as this process keeps running, a session's deadline
// gets checked and dispatched independently of whether the victim's phone is
// still powered on, connected, or has its browser tab open.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'megatrust.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS dead_man_sessions (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'idle',
    duration_seconds INTEGER NOT NULL,
    deadline_at INTEGER,
    last_heartbeat_at INTEGER,
    location_json TEXT,
    contacts_json TEXT,
    telegram_bot_token TEXT,
    dispatch_result_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

export type DeadManStatus = 'idle' | 'counting' | 'safe' | 'dispatched';

export interface DeadManSessionRow {
  id: string;
  status: DeadManStatus;
  duration_seconds: number;
  deadline_at: number | null;
  last_heartbeat_at: number | null;
  location_json: string | null;
  contacts_json: string | null;
  telegram_bot_token: string | null;
  dispatch_result_json: string | null;
  created_at: number;
  updated_at: number;
}

export function getSession(id: string): DeadManSessionRow | undefined {
  return db.prepare('SELECT * FROM dead_man_sessions WHERE id = ?').get(id) as unknown as DeadManSessionRow | undefined;
}

/** (Re)starts the countdown for a session. Called when the client arms the
 * dead man's switch (earthquake auto-trigger or manual "Aktifkan Timer"). The
 * deadline is fixed at this moment and never extended by later heartbeats -
 * heartbeats only refresh the last-known location, they don't prove the human
 * confirmed safety. */
export function registerSession(params: {
  id: string;
  durationSeconds: number;
  locationJson: string;
  contactsJson: string;
  telegramBotToken: string | null;
}): number {
  const now = Date.now();
  const deadlineAt = now + params.durationSeconds * 1000;
  db.prepare(`
    INSERT INTO dead_man_sessions
      (id, status, duration_seconds, deadline_at, last_heartbeat_at, location_json, contacts_json, telegram_bot_token, dispatch_result_json, created_at, updated_at)
    VALUES (?, 'counting', ?, ?, ?, ?, ?, ?, NULL, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      status = 'counting',
      duration_seconds = excluded.duration_seconds,
      deadline_at = excluded.deadline_at,
      last_heartbeat_at = excluded.last_heartbeat_at,
      location_json = excluded.location_json,
      contacts_json = excluded.contacts_json,
      telegram_bot_token = excluded.telegram_bot_token,
      dispatch_result_json = NULL,
      updated_at = excluded.updated_at
  `).run(
    params.id,
    params.durationSeconds,
    deadlineAt,
    now,
    params.locationJson,
    params.contactsJson,
    params.telegramBotToken,
    now,
    now
  );
  return deadlineAt;
}

/** Proves the phone is still alive and updates the last-known location. Does
 * NOT touch the deadline or status - only "Saya Aman" can stop the countdown. */
export function recordHeartbeat(id: string, locationJson: string): DeadManSessionRow | undefined {
  const session = getSession(id);
  if (!session || session.status !== 'counting') return session;
  const now = Date.now();
  db.prepare('UPDATE dead_man_sessions SET last_heartbeat_at = ?, location_json = ?, updated_at = ? WHERE id = ?')
    .run(now, locationJson, now, id);
  return getSession(id);
}

export function confirmSafe(id: string): void {
  db.prepare(`UPDATE dead_man_sessions SET status = 'safe', updated_at = ? WHERE id = ?`).run(Date.now(), id);
}

export function findOverdueCounting(): DeadManSessionRow[] {
  return db
    .prepare(`SELECT * FROM dead_man_sessions WHERE status = 'counting' AND deadline_at IS NOT NULL AND deadline_at <= ?`)
    .all(Date.now()) as unknown as DeadManSessionRow[];
}

export function markDispatched(id: string, resultJson: string): void {
  db.prepare(`UPDATE dead_man_sessions SET status = 'dispatched', dispatch_result_json = ?, updated_at = ? WHERE id = ?`)
    .run(resultJson, Date.now(), id);
}
