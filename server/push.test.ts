import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './store';
import { createPushService, PushPayload } from './pushService';
import { parseBmkg, parseUsgs, FeedQuake } from './quakeFeed';
import { parsePushSubscription } from './validate';
import { DEFAULT_CRITERIA } from '../shared/quake';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const sub = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, p256dh: 'p', auth: 'a' });
const quake = (over: Partial<FeedQuake> = {}): FeedQuake => ({
  magnitudo: 7,
  lat: -8.5,
  lng: 116,
  sumber: 'BMKG',
  lokasi: 'Laut Bali',
  isoDate: new Date(NOW - 5 * 60_000).toISOString(),
  ...over,
});

function setup(failWith?: { statusCode: number }) {
  const store = createStore(':memory:');
  const sent: { endpoint: string; payload: PushPayload }[] = [];
  const service = createPushService(
    store,
    async (target, payload) => {
      if (failWith) throw Object.assign(new Error('push gagal'), failWith);
      sent.push({ endpoint: target.endpoint, payload });
    },
    () => NOW
  );
  return { store, service, sent };
}

test('mengirim sekali untuk gempa yang memenuhi ambang dan lokasi', async () => {
  const { service, sent } = setup();
  service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  assert.equal(await service.notify([quake()]), 1);
  assert.equal(await service.notify([quake()]), 0);
  assert.equal(sent.length, 1);
  assert.match(sent[0].payload.body, /Gempa M 7\.0/);
  assert.doesNotMatch(sent[0].payload.title + sent[0].payload.body, /tsunami/i);
});

test('laporan lembaga lain untuk gempa yang sama tidak mengirim ulang', async () => {
  const { service } = setup();
  service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  assert.equal(await service.notify([quake()]), 1);
  const usgs = quake({ sumber: 'USGS', lat: -8.55, isoDate: new Date(NOW - 4 * 60_000).toISOString() });
  assert.equal(await service.notify([usgs]), 0);
  const aftershockAnHourLater = quake({ isoDate: new Date(NOW - 1 * 60_000).toISOString(), lat: -3, lng: 120 });
  assert.equal(await service.notify([aftershockAnHourLater]), 0);
});

test('ambang tetap: M di bawah 6,5, di luar 200 km, atau lebih dari 30 menit tidak memicu', async () => {
  const { service } = setup();
  service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  assert.equal(await service.notify([quake({ magnitudo: 6.4 })]), 0);
  assert.equal(await service.notify([quake({ lat: -6, lng: 106 })]), 0);
  assert.equal(await service.notify([quake({ isoDate: new Date(NOW - 31 * 60_000).toISOString() })]), 0);
  assert.equal(await service.notify([quake({ isoDate: undefined })]), 0);
});

test('memakai ambang milik akun masing-masing', async () => {
  const { service, store } = setup();
  store.saveSettings('sensitif', { contacts: [], telegramBotToken: '', durationSeconds: 14400, radiusKm: 300, minMagnitude: 5 });
  service.subscribe('sensitif', sub(1), { lat: -8.6, lng: 116.1 });
  service.subscribe('bawaan', sub(2), { lat: -8.6, lng: 116.1 });
  assert.equal(await service.notify([quake({ magnitudo: 5.5 })]), 1);
});

test('lokasi disimpan dibulatkan sekitar 1 km', async () => {
  const { service, store } = setup();
  service.subscribe('u1', sub(1), { lat: -8.612345, lng: 116.187654 });
  const [row] = store.pushSubscriptionsOf('u1');
  assert.equal(row.lat, -8.61);
  assert.equal(row.lng, 116.19);
});

test('langganan yang sudah dicabut browser (410) dihapus, galat lain tidak', async () => {
  const gone = setup({ statusCode: 410 });
  gone.service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  assert.equal(await gone.service.notify([quake()]), 0);
  assert.equal(gone.service.count('u1'), 0);

  const flaky = setup({ statusCode: 500 });
  flaky.service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  assert.equal(await flaky.service.notify([quake()]), 0);
  assert.equal(flaky.service.count('u1'), 1);
});

test('berhenti berlangganan hanya menghapus milik akun sendiri', () => {
  const { service } = setup();
  service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  service.unsubscribe('u2', sub(1).endpoint);
  assert.equal(service.count('u1'), 1);
  service.unsubscribe('u1', sub(1).endpoint);
  assert.equal(service.count('u1'), 0);
});

test('pesan uji hanya ke perangkat milik akun itu dan memberi label uji', async () => {
  const { service, sent } = setup();
  service.subscribe('u1', sub(1), { lat: -8.6, lng: 116.1 });
  service.subscribe('u2', sub(2), { lat: -8.6, lng: 116.1 });
  assert.equal(await service.sendTest('u1'), 1);
  assert.equal(sent[0].endpoint, sub(1).endpoint);
  assert.match(sent[0].payload.body, /bukan peringatan gempa/);
});

test('hanya alamat layanan push peramban utama yang diterima (cegah SSRF)', () => {
  const keys = { p256dh: 'p', auth: 'a' };
  const ok = (endpoint: string) => parsePushSubscription({ endpoint, keys });
  assert.ok(ok('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(ok('https://updates.push.services.mozilla.com/wpush/v2/abc'));
  assert.ok(ok('https://wns2-par02p.notify.windows.com/w/?token=x'));
  assert.ok(ok('https://web.push.apple.com/abc'));
  assert.equal(ok('http://fcm.googleapis.com/x'), null);
  assert.equal(ok('https://127.0.0.1/x'), null);
  assert.equal(ok('https://localhost:8787/api'), null);
  assert.equal(ok('https://fcm.googleapis.com:8443/x'), null);
  assert.equal(ok('https://evil.example/fcm.googleapis.com'), null);
  assert.equal(ok('https://fcm.googleapis.com.evil.example/x'), null);
  assert.equal(ok('https://user:pw@fcm.googleapis.com/x'), null);
  assert.equal(parsePushSubscription({ endpoint: 'https://fcm.googleapis.com/x', keys: {} }), null);
  assert.equal(parsePushSubscription(null), null);
});

test('data BMKG dan USGS dibaca tanpa mengisi bagian yang hilang', () => {
  const bmkg = parseBmkg(
    { Infogempa: { gempa: { DateTime: '2026-12-09T11:50:00+00:00', Coordinates: '-8.50,116.00', Magnitude: '6.9', Wilayah: 'Laut Bali' } } },
    { Infogempa: { gempa: [{ Coordinates: '1,2', Magnitude: 'x', DateTime: '2026-12-09T11:00:00+00:00' }, { Coordinates: '', Magnitude: '5', DateTime: 'x' }] } }
  );
  assert.equal(bmkg.length, 1);
  assert.deepEqual([bmkg[0].lat, bmkg[0].lng, bmkg[0].magnitudo, bmkg[0].sumber], [-8.5, 116, 6.9, 'BMKG']);

  const usgs = parseUsgs({
    features: [
      { properties: { mag: 6.8, time: NOW, place: 'Lombok' }, geometry: { coordinates: [116.1, -8.4, 20] } },
      { properties: { mag: null, time: NOW }, geometry: { coordinates: [1, 2, 3] } },
    ],
  });
  assert.equal(usgs.length, 1);
  assert.deepEqual([usgs[0].lat, usgs[0].lng], [-8.4, 116.1]);
  assert.equal(DEFAULT_CRITERIA.minMagnitude, 6.5);
});
