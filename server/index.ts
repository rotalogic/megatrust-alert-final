import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { getMigrations } from 'better-auth/db/migration';
import { appUrl, authSecret, cronSecret, dataDir, distDir, isProduction, port, sms, vapid } from './config';
import { createSecretBox } from './secretBox';
import { createSmsSender } from './sms';
import { createPushService } from './pushService';
import { createWebPushSender } from './webPush';
import { fetchQuakes } from './quakeFeed';
import { auth } from './auth';
import { createApp } from './app';
import { createStore } from './store';
import { createSosService } from './sosService';
import { deliverToContacts } from './notify';

const SCAN_INTERVAL_MS = 10_000;
const QUAKE_WATCH_INTERVAL_MS = 60_000;

if (isProduction && !fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('[config] Folder dist belum ada. Jalankan "npm run build" dulu.');
}

const { runMigrations } = await getMigrations(auth.options);
await runMigrations();

const store = createStore(path.join(dataDir, 'megatrust.db'), createSecretBox(authSecret));
const sealed = store.sealStoredCredentials();
if (sealed > 0) console.log(`[store] ${sealed} akun: token dan API key lama kini tersimpan terenkripsi.`);
const smsSender = sms ? createSmsSender(sms) : undefined;
const service = createSosService(store, (contacts, botToken, message) => deliverToContacts(contacts, botToken, message, fetch, smsSender));
store.requeueInterrupted();

// Starts at boot so the health check does not fail while the first scan is still sending.
let lastScan = Date.now();

const push = vapid ? { service: createPushService(store, createWebPushSender(vapid)), publicKey: vapid.publicKey } : undefined;

const app = createApp({
  store,
  service,
  push,
  smsEnabled: !!sms,
  hsts: isProduction && appUrl.startsWith('https:'),
  cronSecret,
  lastScanAt: () => lastScan,
  authHandler: toNodeHandler(auth),
  getUserId: async (req) => (await auth.api.getSession({ headers: fromNodeHeaders(req.headers) }))?.user.id ?? null,
});

if (isProduction) {
  app.use(
    express.static(distDir, {
      // Built files carry a hash in their name, so they never change. The page, the worker
      // and the manifest must be re-checked every time or updates would never arrive.
      setHeaders: (res, file) => {
        const hashed = path.relative(distDir, file).split(path.sep)[0] === 'assets';
        res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  );
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

const scan = () =>
  Promise.all([service.dispatchOverdue(), service.retryFailed()])
    .then(() => {
      lastScan = Date.now();
    })
    .catch((err) => console.error('[sos] Pemindaian gagal:', err));
scan();
// Needs an always-on process; on scale-to-zero hosting, call POST /api/sos/check on a schedule too.
setInterval(scan, SCAN_INTERVAL_MS);

console.log(sms ? '[sms] Cadangan SMS aktif.' : '[sms] Nonaktif (SMS_ENABLED belum "true").');

if (push) {
  const watchQuakes = () =>
    fetchQuakes()
      .then((quakes) => push.service.notify(quakes))
      .then((sent) => sent > 0 && console.log(`[push] ${sent} notifikasi gempa terkirim`))
      .catch((err) => console.error('[push] Pemantauan gempa gagal:', err.message));
  watchQuakes();
  setInterval(watchQuakes, QUAKE_WATCH_INTERVAL_MS);
} else {
  console.log('[push] Nonaktif: VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY belum diisi.');
}

app.listen(port, () => console.log(`MegaTrust server di port ${port}${isProduction ? ' (produksi)' : ''}`));
