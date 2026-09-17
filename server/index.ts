import express from 'express';
import {
  registerSession,
  recordHeartbeat,
  confirmSafe,
  getSession,
  findOverdueCounting,
  markDispatched,
} from './db';
import { buildSosMessageServer, dispatchServerSide, ServerContact, ServerLocation } from './notify';

const app = express();
app.use(express.json());

const PORT = process.env.PORT ? Number(process.env.PORT) : 8787;
const SCAN_INTERVAL_MS = 30_000;

// Arms (or re-arms) the countdown for a session. The client calls this the
// moment it starts the 4-hour dead man's switch, sending everything the
// server would need to send the SOS on its own: the duration, last known
// location, the contact list (with whatever Telegram/CallMeBot credentials
// are configured), and the Telegram bot token.
app.post('/api/dead-man/register', (req, res) => {
  const { sessionId, durationSeconds, userLocation, contacts, telegramBotToken } = req.body || {};
  if (!sessionId || !durationSeconds || !userLocation || !Array.isArray(contacts)) {
    res.status(400).json({ ok: false, error: 'Data tidak lengkap.' });
    return;
  }
  const deadlineAt = registerSession({
    id: sessionId,
    durationSeconds,
    locationJson: JSON.stringify(userLocation),
    contactsJson: JSON.stringify(contacts),
    telegramBotToken: telegramBotToken || null,
  });
  res.json({ ok: true, deadlineAt });
});

// Proves the phone is still alive and refreshes the last-known location. Does
// NOT extend the deadline - only an explicit "Saya Aman" does that.
app.post('/api/dead-man/heartbeat', (req, res) => {
  const { sessionId, userLocation } = req.body || {};
  if (!sessionId) {
    res.status(400).json({ ok: false, error: 'sessionId wajib diisi.' });
    return;
  }
  const session = recordHeartbeat(sessionId, JSON.stringify(userLocation || {}));
  if (!session) {
    res.json({ ok: false, reason: 'not-found' });
    return;
  }
  res.json({ ok: true, status: session.status, deadlineAt: session.deadline_at });
});

app.post('/api/dead-man/confirm-safe', (req, res) => {
  const { sessionId } = req.body || {};
  if (!sessionId) {
    res.status(400).json({ ok: false, error: 'sessionId wajib diisi.' });
    return;
  }
  confirmSafe(sessionId);
  res.json({ ok: true });
});

// Lets the client resync real state after a reload, phone restart, or after
// being closed the whole time the deadline passed - including the actual
// per-contact delivery results if the server already dispatched on its own.
app.get('/api/dead-man/status', (req, res) => {
  const sessionId = String(req.query.sessionId || '');
  if (!sessionId) {
    res.status(400).json({ ok: false, error: 'sessionId wajib diisi.' });
    return;
  }
  const session = getSession(sessionId);
  if (!session) {
    res.json({ ok: true, status: 'idle' });
    return;
  }
  res.json({
    ok: true,
    status: session.status,
    deadlineAt: session.deadline_at,
    durationSeconds: session.duration_seconds,
    dispatch: session.dispatch_result_json ? JSON.parse(session.dispatch_result_json) : null,
    location: session.location_json ? JSON.parse(session.location_json) : null,
  });
});

async function scanAndDispatchOverdueSessions(): Promise<number> {
  const overdue = findOverdueCounting();
  for (const row of overdue) {
    try {
      const location = JSON.parse(row.location_json || '{}') as ServerLocation;
      const contacts = JSON.parse(row.contacts_json || '[]') as ServerContact[];
      const hours = Math.round(row.duration_seconds / 3600) || 4;
      const message = buildSosMessageServer(location, hours);
      const results = await dispatchServerSide(contacts, row.telegram_bot_token, message);
      markDispatched(row.id, JSON.stringify({ message, results }));
      console.log(
        `[dead-man] Dispatched SOS for session ${row.id}:`,
        results.map((r) => `${r.kontak}=${r.berhasil ? 'ok' : 'fail'}`).join(', ')
      );
    } catch (err) {
      console.error(`[dead-man] Failed to dispatch session ${row.id}:`, err);
    }
  }
  return overdue.length;
}

// Runs the check on an in-process timer for local/dev use. In a real
// deployment on something request-driven/scale-to-zero (e.g. default Cloud
// Run), this setInterval only helps while an instance happens to be warm -
// point an external scheduler (Cloud Scheduler, cron) at POST
// /api/dead-man/check every minute instead so overdue sessions are always
// caught even if no instance is running otherwise.
setInterval(() => {
  scanAndDispatchOverdueSessions().catch((err) => console.error('[dead-man] Scan failed:', err));
}, SCAN_INTERVAL_MS);

app.post('/api/dead-man/check', async (_req, res) => {
  const dispatchedCount = await scanAndDispatchOverdueSessions();
  res.json({ ok: true, dispatchedCount });
});

app.listen(PORT, () => {
  console.log(`MegaTrust dead-man-switch API server listening on http://localhost:${PORT}`);
});
