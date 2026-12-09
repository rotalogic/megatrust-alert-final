import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { createStore } from './store';
import { createSosService } from './sosService';
import { createApp } from './app';
import { MIN_GROUP, SharingRow, areaLabel, categorize, summarize } from '../shared/responder';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const row = (over: Partial<SharingRow> = {}): SharingRow => ({
  status: 'counting',
  isTest: false,
  deadlineAt: NOW + 3600_000,
  lat: -0.9,
  lng: 100.4,
  ...over,
});

test('kategori: aman, menunggu, SOS terkirim, belum ada status', () => {
  assert.equal(categorize(row({ status: 'safe' }), NOW), 'aman');
  assert.equal(categorize(row({ status: 'counting' }), NOW), 'menunggu');
  assert.equal(categorize(row({ status: 'sending' }), NOW), 'menunggu');
  assert.equal(categorize(row({ status: 'dispatched' }), NOW), 'sos');
  assert.equal(categorize(row({ status: null, deadlineAt: null }), NOW), 'belum');
});

test('timer uji dan timer lama dari kemarin tidak dihitung sebagai keadaan sekarang', () => {
  assert.equal(categorize(row({ status: 'dispatched', isTest: true }), NOW), 'belum');
  assert.equal(categorize(row({ status: 'safe', deadlineAt: NOW - 25 * 3600_000 }), NOW), 'belum');
  assert.equal(categorize(row({ status: 'safe', deadlineAt: NOW - 23 * 3600_000 }), NOW), 'aman');
});

test('wilayah dibulatkan ke sel besar, bukan koordinat asli', () => {
  const a = areaLabel(-0.9492, 100.3543);
  assert.equal(a, areaLabel(-0.8, 100.3));
  assert.match(a, /^Sekitar 0,\d{2}° LS, 100,\d{2}° BT$/);
  assert.doesNotMatch(a, /9492|3543/);
  assert.equal(areaLabel(null, null), 'Lokasi tidak diketahui');
});

test('wilayah dengan kurang dari 3 akun tidak dirinci, tetapi tetap masuk total', () => {
  const rows = [
    ...Array.from({ length: MIN_GROUP }, () => row({ status: 'safe' })),
    row({ status: 'dispatched', lat: 3.6, lng: 98.7 }),
    row({ status: 'dispatched', lat: 3.6, lng: 98.7 }),
  ];
  const summary = summarize(rows, NOW);
  assert.equal(summary.total, 5);
  assert.deepEqual(summary.counts, { aman: 3, menunggu: 0, sos: 2, belum: 0 });
  assert.equal(summary.areas.length, 1);
  assert.equal(summary.areas[0].total, 3);
  assert.equal(summary.inSmallAreas, 2);
});

test('API: hanya responder yang boleh melihat, hanya akun yang setuju yang dihitung, tanpa identitas', async () => {
  const store = createStore(':memory:');
  const service = createSosService(store, async () => [], () => NOW);
  const app = createApp({ store, service, getUserId: async (req) => req.get('x-user') ?? null });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = (path: string, user?: string, init: RequestInit = {}) =>
    fetch(base + path, { ...init, headers: { ...(user ? { 'x-user': user } : {}), 'content-type': 'application/json' } });

  try {
    for (const id of ['a', 'b', 'c', 'd']) {
      const timer = store.startTimer({
        userId: id,
        status: 'counting',
        durationSeconds: 3600,
        deadlineAt: NOW + 3600_000,
        isTest: false,
        location: { nama: `Rumah ${id}`, lat: -0.9492, lng: 100.3543, isRealGps: true },
      });
      if (id === 'a') store.markSafe('a');
      assert.ok(timer.runId);
    }
    store.addResponder('resp', NOW);

    assert.equal((await call('/api/responder/summary')).status, 401);
    assert.equal((await call('/api/responder/summary', 'a')).status, 403);
    assert.equal((await (await call('/api/responder/me', 'a')).json()).isResponder, false);
    assert.equal((await (await call('/api/responder/me', 'resp')).json()).isResponder, true);

    // Nobody shares by default, so nothing is counted.
    assert.equal((await (await call('/api/responder/summary', 'resp')).json()).summary.total, 0);
    assert.equal((await (await call('/api/sharing', 'a')).json()).enabled, false);

    for (const id of ['a', 'b', 'c']) {
      const res = await call('/api/sharing', id, { method: 'PUT', body: JSON.stringify({ enabled: true }) });
      assert.equal(res.status, 200);
    }
    assert.equal((await call('/api/sharing', 'a', { method: 'PUT', body: JSON.stringify({ enabled: 'ya' }) })).status, 400);

    const res = await call('/api/responder/summary', 'resp');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const text = await res.text();
    const { summary } = JSON.parse(text);
    assert.equal(summary.total, 3);
    assert.deepEqual(summary.counts, { aman: 1, menunggu: 2, sos: 0, belum: 0 });
    assert.equal(summary.areas.length, 1);
    // Account d never opted in, and no name, id, place name or exact coordinate may appear.
    for (const forbidden of ['Rumah', '"a"', '"b"', '"c"', '"d"', '9492', '3543', 'x-user', 'userId']) {
      assert.ok(!text.includes(forbidden), `bocor: ${forbidden}`);
    }

    // Turning sharing off removes the account from the counts at once.
    await call('/api/sharing', 'b', { method: 'PUT', body: JSON.stringify({ enabled: false }) });
    assert.equal((await (await call('/api/responder/summary', 'resp')).json()).summary.total, 2);
  } finally {
    server.close();
  }
});

test('peran responder hanya bisa diberi lewat penyimpanan server, dan bisa dicabut', () => {
  const store = createStore(':memory:');
  assert.equal(store.isResponder('x'), false);
  store.addResponder('x', NOW);
  assert.equal(store.isResponder('x'), true);
  assert.equal(store.removeResponder('x'), true);
  assert.equal(store.isResponder('x'), false);
  assert.equal(store.removeResponder('x'), false);
});
