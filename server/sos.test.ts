import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { createStore } from './store';
import { createSosService, Deliver, TimerConflictError } from './sosService';
import { createApp } from './app';
import { deliverToContacts } from './notify';
import { buildSosMessage, SosContact, SosLocation } from '../shared/sos';
import { DEFAULT_CRITERIA } from '../shared/quake';

const telegramContact: SosContact = { id: 'a', nama: 'Ani', nomor: '081234567890', hubungan: 'Ibu', telegramChatId: '1' };
const manualContact: SosContact = { id: 'b', nama: 'Budi', nomor: '081298765432', hubungan: 'Ayah' };
const location: SosLocation = { nama: 'Pantai', lat: -8.5, lng: 116, elevasi: 4, isRealGps: true };

const okFetch = (async () => new Response(JSON.stringify({ ok: true }))) as typeof fetch;

function setup(deliver?: Deliver) {
  const store = createStore(':memory:');
  const sent: string[] = [];
  const clock = { now: 1_000_000 };
  const service = createSosService(
    store,
    deliver ??
      ((contacts, token, message) => {
        sent.push(message);
        return deliverToContacts(contacts, token, message, okFetch);
      }),
    () => clock.now
  );
  store.saveSettings('u1', { contacts: [telegramContact], telegramBotToken: '1:token', durationSeconds: 14400, ...DEFAULT_CRITERIA });
  return { store, service, sent, clock };
}

test('SOS terkirim sekali setelah tenggat, tidak sebelumnya', async () => {
  const { service, sent, clock } = setup();
  service.arm('u1', { durationSeconds: 3600, location, isTest: false });

  assert.equal(await service.dispatchOverdue(), 0);
  clock.now += 3600_000;
  const [first, second] = await Promise.all([service.dispatchOverdue(), service.dispatchOverdue()]);

  assert.equal(first + second, 1);
  assert.equal(sent.length, 1);
  assert.equal(service.state('u1').status, 'dispatched');
});

test('"Saya Aman" membatalkan pengiriman', async () => {
  const { store, service, sent, clock } = setup();
  service.arm('u1', { durationSeconds: 3600, location, isTest: false });
  store.markSafe('u1');
  clock.now += 3600_000;

  await service.dispatchOverdue();
  assert.equal(sent.length, 0);
});

test('"Saya Aman" saat pesan sedang dikirim tidak tertimpa status terkirim', async () => {
  let release = () => {};
  const { store, service, clock } = setup(() => new Promise((resolve) => (release = () => resolve([]))));
  service.arm('u1', { durationSeconds: 3600, location, isTest: false });
  clock.now += 3600_000;

  const running = service.dispatchOverdue();
  store.markSafe('u1');
  release();
  await running;

  assert.equal(service.state('u1').status, 'safe');
});

test('kontak yang diubah di tengah hitung mundur ikut dipakai', async () => {
  const { store, service, clock } = setup();
  service.arm('u1', { durationSeconds: 3600, location, isTest: false });
  store.saveSettings('u1', { contacts: [manualContact], telegramBotToken: '', durationSeconds: 14400, ...DEFAULT_CRITERIA });
  clock.now += 3600_000;
  await service.dispatchOverdue();

  const [entry] = store.history('u1');
  assert.deepEqual(entry.results.map((r) => r.contactId), ['b']);
  assert.equal(entry.status, 'Tidak Ada Kontak Otomatis');
});

test('status mengikuti jawaban asli penyedia', async () => {
  const rejected = (async () => new Response('{"ok":false,"description":"Unauthorized"}', { status: 401 })) as typeof fetch;
  const { store, service } = setup((c, t, m) => deliverToContacts(c, t, m, rejected));

  const entry = await service.sendNow('u1', { location, isTest: false });
  assert.equal(entry.status, 'Gagal Terkirim');

  store.saveSettings('u1', { contacts: [telegramContact, manualContact], telegramBotToken: '1:token', durationSeconds: 14400, ...DEFAULT_CRITERIA });
  const partial = await createSosService(store, (c, t, m) => deliverToContacts(c, t, m, okFetch)).sendNow('u1', {
    location,
    isTest: false,
  });
  assert.equal(partial.status, 'Terkirim Sebagian');
});

test('uji coba diberi label dan tidak menggantikan timer asli', async () => {
  const { service, sent } = setup();
  service.arm('u1', { durationSeconds: 3600, location, isTest: false });

  assert.throws(() => service.arm('u1', { durationSeconds: 30, location, isTest: false }), TimerConflictError);
  await service.sendNow('u1', { location, isTest: true });

  assert.match(sent[0], /UJI COBA/);
  assert.equal(service.state('u1').status, 'counting');
});

test('lokasi yang belum terbaca tidak dikirim sebagai koordinat', async () => {
  const { service, sent } = setup();
  await service.sendNow('u1', { location: null, isTest: false });

  assert.match(sent[0], /BELUM TERBACA/);
  assert.doesNotMatch(sent[0], /google\.com\/maps/);
});

test('API memisahkan data antar akun dan menolak tanpa login', async () => {
  const { store, service } = setup();
  const app = createApp({
    store,
    service,
    cronSecret: 'rahasia',
    getUserId: async (req) => req.get('x-user') ?? null,
  });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = (path: string, user?: string) => fetch(base + path, { headers: user ? { 'x-user': user } : {} });

  try {
    assert.equal((await get('/api/settings')).status, 401);
    assert.equal((await get('/api/sos/history')).status, 401);
    const other = await (await get('/api/settings', 'u2')).json();
    assert.deepEqual(other.settings.contacts, []);

    const check = (auth: string) => fetch(`${base}/api/sos/check`, { method: 'POST', headers: { authorization: auth } });
    assert.equal((await check('Bearer salah')).status, 401);
    assert.equal((await check('Bearer rahasia')).status, 200);

    const badToken = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'x-user': 'u1', 'content-type': 'application/json' },
      body: JSON.stringify({ telegramBotToken: '../evil' }),
    });
    assert.equal(badToken.status, 400);
  } finally {
    server.close();
  }
});

test('health check gagal bila pemindaian SOS macet', async () => {
  const { store, service } = setup();
  let lastScan = Date.now();
  const app = createApp({ store, service, getUserId: async () => null, lastScanAt: () => lastScan });
  const server = app.listen(0);
  const health = () => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/health`);

  try {
    assert.equal((await health()).status, 200);
    lastScan = Date.now() - 5 * 60_000;
    assert.equal((await health()).status, 503);
  } finally {
    server.close();
  }
});

function flakyProvider(statuses: number[]) {
  let calls = 0;
  const impl = (async () => {
    const status = statuses[Math.min(calls++, statuses.length - 1)];
    return new Response(JSON.stringify({ ok: status === 200 }), { status });
  }) as typeof fetch;
  return { deliver: ((c, t, m) => deliverToContacts(c, t, m, impl)) as Deliver, calls: () => calls };
}

test('gangguan sementara dicoba ulang sampai terkirim', async () => {
  const provider = flakyProvider([503, 200]);
  const { store, service, clock } = setup(provider.deliver);
  await service.sendNow('u1', { location, isTest: false });
  assert.equal(store.history('u1')[0].status, 'Gagal Terkirim');

  await service.retryFailed();
  assert.equal(provider.calls(), 1);
  clock.now += 30_000;
  await Promise.all([service.retryFailed(), service.retryFailed()]);

  assert.equal(provider.calls(), 2);
  assert.equal(store.history('u1')[0].status, 'Terkirim Otomatis');
});

test('"Saya Aman" menghentikan pengiriman ulang', async () => {
  const provider = flakyProvider([503]);
  const { store, service, clock } = setup(provider.deliver);
  await service.sendNow('u1', { location, isTest: false });
  store.markSafe('u1');
  clock.now += 3600_000;
  await service.retryFailed();

  assert.equal(provider.calls(), 1);
});

test('penolakan tetap tidak diulang, dan pengulangan ada batasnya', async () => {
  const rejected = flakyProvider([401]);
  const first = setup(rejected.deliver);
  await first.service.sendNow('u1', { location, isTest: false });
  first.clock.now += 3600_000;
  await first.service.retryFailed();
  assert.equal(rejected.calls(), 1);

  const down = flakyProvider([503]);
  const second = setup(down.deliver);
  await second.service.sendNow('u1', { location, isTest: false });
  for (let i = 0; i < 12; i++) {
    second.clock.now += 3600_000;
    await second.service.retryFailed();
  }
  assert.equal(down.calls(), 9);
  assert.equal(second.store.history('u1')[0].results[0].bisaDicobaLagi, false);
});

test('pesan SOS tidak menulis elevasi yang belum diketahui', () => {
  const input = { trigger: 'manual', isTest: false } as const;
  assert.match(buildSosMessage({ ...input, location }), /Elevasi: 4 mdpl/);
  assert.doesNotMatch(buildSosMessage({ ...input, location: { ...location, elevasi: 0, elevationUnknown: true } }), /Elevasi/);
});
