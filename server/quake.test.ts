import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from './store';
import { createSosService } from './sosService';
import { DEFAULT_CRITERIA, findTriggerQuakes, isSameEvent, pickHeadline, tsunamiStatement, Quake } from '../shared/quake';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const home = { lat: -8.5, lng: 116.1 };
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();
const quake = (over: Partial<Quake> = {}): Quake => ({
  magnitudo: 6.8,
  lat: -9.0,
  lng: 116.1,
  sumber: 'BMKG',
  isoDate: minutesAgo(5),
  ...over,
});
const find = (q: Quake, covered = 0, location: typeof home & { isPlaceholder?: boolean } = home) =>
  findTriggerQuakes([q], location, DEFAULT_CRITERIA, covered, NOW);

test('tanpa data tidak ada gempa utama, dengan data BMKG didahulukan', () => {
  const report = (sumber: string, potensiTsunami: boolean, minutes: number) => ({
    sumber,
    potensiTsunami,
    isoDate: minutesAgo(minutes),
  });
  const usgs = report('USGS', true, 1);
  const calm = report('BMKG', false, 10);
  const warning = report('BMKG', true, 60);

  assert.equal(pickHeadline([], NOW), null);
  assert.equal(pickHeadline([usgs, calm], NOW), calm);
  assert.equal(pickHeadline([calm, warning], NOW), warning);
  assert.equal(pickHeadline([calm, report('BMKG', true, 25 * 60)], NOW), calm);
  assert.equal(pickHeadline([usgs], NOW), usgs);
});

test('perkiraan aplikasi dan simulasi tidak disebut peringatan resmi', () => {
  const official = tsunamiStatement({ sumber: 'BMKG', potensiTsunami: false, keterangan: 'Tidak berpotensi tsunami' });
  assert.match(official.detail, /Keterangan BMKG/);

  const estimate = tsunamiStatement({ sumber: 'USGS', potensiTsunami: true });
  assert.match(estimate.detail, /bukan peringatan resmi/);

  const silent = tsunamiStatement({ sumber: 'EMSC', potensiTsunami: false });
  assert.equal(silent.title, 'Belum ada keterangan tsunami');

  const drill = tsunamiStatement({ sumber: 'BMKG', potensiTsunami: true, isDrill: true });
  assert.equal(drill.title, 'Skenario latihan');
});

test('hanya gempa baru, cukup kuat, dan dekat yang memicu', () => {
  assert.equal(find(quake()).length, 1);
  assert.equal(find(quake({ magnitudo: 6.4 })).length, 0);
  assert.equal(find(quake({ lat: -11 })).length, 0);
  assert.equal(find(quake({ isoDate: minutesAgo(31) })).length, 0);
  assert.equal(find(quake({ isoDate: undefined })).length, 0);
});

test('tanpa lokasi nyata atau untuk gempa yang sudah dijawab, tidak memicu', () => {
  assert.equal(find(quake(), 0, { ...home, isPlaceholder: true }).length, 0);
  assert.equal(find(quake(), NOW - 60_000).length, 0);
});

test('laporan gempa yang sama dari lembaga lain dikenali', () => {
  const [a] = find(quake());
  const [b] = find(quake({ sumber: 'USGS', lat: -9.2, isoDate: minutesAgo(4) }));
  const [c] = find(quake({ isoDate: minutesAgo(20) }));
  assert.equal(isSameEvent(a, b), true);
  assert.equal(isSameEvent(a, c), false);
});

function setup() {
  const store = createStore(':memory:');
  const clock = { now: NOW };
  const service = createSosService(store, async () => [], () => clock.now);
  const trigger = (time: number) =>
    service.arm('u1', { durationSeconds: 3600, location: null, isTest: false, quake: { time, reason: 'Gempa uji' } });
  return { store, service, clock, trigger };
}

test('gempa susulan tidak memundurkan tenggat', () => {
  const { service, clock, trigger } = setup();
  const first = trigger(NOW - 60_000);
  clock.now += 600_000;
  const second = trigger(clock.now - 1000);

  assert.equal(second.runId, first.runId);
  assert.equal(service.state('u1').reason, 'Gempa uji');
});

test('setelah "Saya Aman", gempa lama diabaikan tetapi gempa baru memicu lagi', () => {
  const { service, clock, trigger } = setup();
  const first = trigger(NOW - 60_000);
  service.confirmSafe('u1');

  trigger(NOW - 30_000);
  assert.equal(service.state('u1').status, 'safe');

  clock.now += 600_000;
  assert.notEqual(trigger(clock.now - 1000).runId, first.runId);
  assert.equal(service.state('u1').status, 'counting');
});

test('gempa sungguhan menggantikan timer uji coba', () => {
  const { service, trigger } = setup();
  service.arm('u1', { durationSeconds: 30, location: null, isTest: true });
  assert.equal(trigger(NOW - 1000).isTest, false);
});

test('database lama mendapat kolom ambang tanpa kehilangan kontak', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'megat-')), 'lama.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE user_settings (user_id TEXT PRIMARY KEY, contacts_json TEXT NOT NULL,
    bot_token TEXT NOT NULL, duration_seconds INTEGER NOT NULL);
    INSERT INTO user_settings VALUES ('u1', '[{"id":"a"}]', '', 7200);`);
  old.close();

  const store = createStore(file);
  const settings = store.getSettings('u1');
  assert.equal(settings.contacts.length, 1);
  assert.equal(settings.radiusKm, 200);
  assert.equal(settings.minMagnitude, 6.5);
  store.close();
});
