import { timingSafeEqual } from 'node:crypto';
import express, { Express, Request, RequestHandler, Response } from 'express';
import { Store } from './store';
import { SosService, TimerConflictError } from './sosService';
import {
  isCriterion,
  isPreferredDuration,
  isTimerDuration,
  parseQuake,
  parseBotToken,
  parseContacts,
  parseLocation,
  parsePushSubscription,
} from './validate';
import { PushService } from './pushService';
import { summarize } from '../shared/responder';
import { securityHeaders } from './securityHeaders';

interface AppOptions {
  store: Store;
  service: SosService;
  getUserId: (req: Request) => Promise<string | null>;
  authHandler?: RequestHandler;
  cronSecret?: string;
  /** When the overdue-timer scan last finished. */
  lastScanAt?: () => number;
  /** Absent when no VAPID keys are set; the push routes then report "off". */
  push?: { service: PushService; publicKey: string };
  /** SMS fallback for SOS is configured on the server. Off unless the host turns it on. */
  smsEnabled?: boolean;
  /** Send Strict-Transport-Security. Only for a deployment that is served over HTTPS. */
  hsts?: boolean;
}

const SCAN_STALE_MS = 60_000;

function secretMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createApp({ store, service, getUserId, authHandler, cronSecret, lastScanAt, push, smsEnabled, hsts = false }: AppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders({ hsts }));

  // Public for the host's monitor, so it carries no account data.
  app.get('/api/health', (_req, res) => {
    const age = lastScanAt ? Date.now() - lastScanAt() : 0;
    const ok = age <= SCAN_STALE_MS;
    res.status(ok ? 200 : 503).json({ ok, secondsSinceScan: lastScanAt ? Math.round(age / 1000) : null });
  });

  // Better Auth reads the raw body, so it has to come before express.json().
  if (authHandler) app.all('/api/auth/*', authHandler);
  app.use(express.json());

  const fail = (res: Response, status: number, error: string) => void res.status(status).json({ ok: false, error });

  /** Every account route acts on the logged-in user only, never on a client-supplied id. */
  const forUser =
    (handler: (userId: string, req: Request, res: Response) => unknown): RequestHandler =>
    async (req, res) => {
      try {
        const userId = await getUserId(req);
        if (!userId) return fail(res, 401, 'Belum login.');
        await handler(userId, req, res);
      } catch (err) {
        if (err instanceof TimerConflictError) return fail(res, 409, err.message);
        console.error('[api]', err);
        fail(res, 500, 'Server gagal memproses permintaan.');
      }
    };

  app.get('/api/settings', forUser((userId, _req, res) => res.json({ ok: true, settings: store.getSettings(userId) })));

  app.put(
    '/api/settings',
    forUser((userId, req, res) => {
      const settings = store.getSettings(userId);
      const body = req.body ?? {};
      if (body.contacts !== undefined) {
        const contacts = parseContacts(body.contacts);
        if (typeof contacts === 'string') return fail(res, 400, contacts);
        settings.contacts = contacts;
      }
      if (body.telegramBotToken !== undefined) {
        const parsed = parseBotToken(body.telegramBotToken);
        if (typeof parsed === 'string') return fail(res, 400, parsed);
        settings.telegramBotToken = parsed.token;
      }
      if (body.durationSeconds !== undefined) {
        if (!isPreferredDuration(body.durationSeconds)) return fail(res, 400, 'Durasi tidak didukung.');
        settings.durationSeconds = body.durationSeconds;
      }
      for (const name of ['radiusKm', 'minMagnitude'] as const) {
        if (body[name] === undefined) continue;
        if (!isCriterion(name, body[name])) return fail(res, 400, 'Ambang pemicu di luar rentang.');
        settings[name] = body[name];
      }
      store.saveSettings(userId, settings);
      res.json({ ok: true, settings });
    })
  );

  app.get('/api/sos/timer', forUser((userId, _req, res) => res.json({ ok: true, ...service.state(userId) })));

  app.post(
    '/api/sos/timer',
    forUser((userId, req, res) => {
      const { durationSeconds, location, isTest, quake } = req.body ?? {};
      if (!isTimerDuration(durationSeconds)) return fail(res, 400, 'Durasi timer tidak valid.');
      service.arm(userId, {
        durationSeconds,
        location: parseLocation(location),
        isTest: isTest === true,
        quake: parseQuake(quake),
      });
      res.json({ ok: true, ...service.state(userId) });
    })
  );

  app.post(
    '/api/sos/heartbeat',
    forUser((userId, req, res) => {
      const location = parseLocation(req.body?.location);
      if (location) store.updateLocation(userId, location);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/sos/safe',
    forUser((userId, _req, res) => {
      service.confirmSafe(userId);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/sos/send',
    forUser(async (userId, req, res) => {
      const { location, isTest } = req.body ?? {};
      const dispatch = await service.sendNow(userId, { location: parseLocation(location), isTest: isTest === true });
      res.json({ ok: true, dispatch });
    })
  );

  app.get('/api/sharing', forUser((userId, _req, res) => res.json({ ok: true, enabled: store.isSharing(userId) })));

  app.put(
    '/api/sharing',
    forUser((userId, req, res) => {
      if (typeof req.body?.enabled !== 'boolean') return fail(res, 400, 'Pilihan berbagi tidak valid.');
      store.setSharing(userId, req.body.enabled);
      res.json({ ok: true, enabled: req.body.enabled });
    })
  );

  app.get('/api/responder/me', forUser((userId, _req, res) => res.json({ ok: true, isResponder: store.isResponder(userId) })));

  app.get(
    '/api/responder/summary',
    forUser((userId, _req, res) => {
      if (!store.isResponder(userId)) return fail(res, 403, 'Akun ini bukan responder.');
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, generatedAt: Date.now(), summary: summarize(store.sharingRows(), Date.now()) });
    })
  );

  // Public and free of account data: only says whether the host switched the SMS fallback on.
  app.get('/api/sms/status', (_req, res) => res.json({ ok: true, enabled: !!smsEnabled }));

  // Public: the browser needs the key before anyone logs in, and it is not a secret.
  app.get('/api/push/config', (_req, res) => res.json({ ok: true, enabled: !!push, publicKey: push?.publicKey ?? null }));

  const forPush = (handler: (service: PushService, userId: string, req: Request, res: Response) => unknown): RequestHandler =>
    forUser((userId, req, res) => (push ? handler(push.service, userId, req, res) : fail(res, 503, 'Notifikasi latar belakang belum diaktifkan di server ini.')));

  app.put(
    '/api/push/subscription',
    forPush((service, userId, req, res) => {
      const target = parsePushSubscription(req.body?.subscription);
      const place = parseLocation(req.body?.location);
      if (!target) return fail(res, 400, 'Langganan notifikasi tidak dikenali.');
      if (!place) return fail(res, 400, 'Lokasi dibutuhkan agar server tahu gempa mana yang dekat.');
      service.subscribe(userId, target, place);
      res.json({ ok: true });
    })
  );

  app.delete(
    '/api/push/subscription',
    forPush((service, userId, req, res) => {
      if (typeof req.body?.endpoint === 'string') service.unsubscribe(userId, req.body.endpoint);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/push/test',
    forPush(async (service, userId, _req, res) => {
      const sent = await service.sendTest(userId);
      if (sent === 0) return fail(res, 404, 'Belum ada perangkat yang berlangganan, atau pengiriman gagal.');
      res.json({ ok: true, sent });
    })
  );

  app.get('/api/sos/history', forUser((userId, _req, res) => res.json({ ok: true, history: store.history(userId) })));

  // For an external scheduler; disabled unless CRON_SECRET is set.
  app.post('/api/sos/check', async (req, res) => {
    const given = req.get('authorization')?.replace(/^Bearer /, '') ?? '';
    if (!cronSecret) return fail(res, 404, 'Tidak aktif.');
    if (!secretMatches(given, cronSecret)) return fail(res, 401, 'Secret salah.');
    await service.retryFailed();
    res.json({ ok: true, dispatchedCount: await service.dispatchOverdue() });
  });

  return app;
}
