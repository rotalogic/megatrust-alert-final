import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from './store';
import { createSosService } from './sosService';
import { createApp } from './app';
import { createSecretBox } from './secretBox';
import { escapeHtml } from '../src/utils/escapeHtml';

const SECRET = 'rahasia-uji-yang-cukup-panjang-untuk-tes-123456';
const TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';

test('secretBox: bolak-balik, nonce berbeda, ubahan ditolak, kunci lain ditolak', () => {
  const box = createSecretBox(SECRET);
  const a = box.seal(TOKEN);
  assert.ok(a.startsWith('enc:v1:'));
  assert.ok(!a.includes(TOKEN));
  assert.notEqual(a, box.seal(TOKEN));
  assert.equal(box.open(a), TOKEN);
  assert.equal(box.seal(a), a, 'nilai yang sudah terenkripsi tidak dibungkus dua kali');
  assert.equal(box.seal(''), '');
  assert.equal(box.open('teks-lama-tanpa-awalan'), 'teks-lama-tanpa-awalan');

  const tampered = a.slice(0, -2) + (a.endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => box.open(tampered));
  assert.throws(() => createSecretBox('kunci-lain-yang-juga-panjang-sekali-0000').open(a));
});

test('store: token dan API key terenkripsi di berkas, terbaca utuh lewat getSettings, baris lama dienkripsi saat mulai', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'megat-sec-'));
  const file = path.join(dir, 'x.db');
  const contact = { id: 'k1', nama: 'Ibu', nomor: '081234567890', hubungan: '', isPrimary: true, callMeBotApiKey: '7654321' };
  const opened: ReturnType<typeof createStore>[] = [];
  const open = (...args: Parameters<typeof createStore>) => opened.push(createStore(...args)) && opened[opened.length - 1];
  try {
    // A row written the old way, as plaintext.
    const old = open(file);
    old.saveSettings('u1', { contacts: [contact], telegramBotToken: TOKEN, durationSeconds: 14400, radiusKm: 200, minMagnitude: 6.5 });
    assert.equal(old.getSettings('u1').telegramBotToken, TOKEN);

    const store = open(file, createSecretBox(SECRET));
    assert.equal(store.sealStoredCredentials(), 1);
    assert.equal(store.sealStoredCredentials(), 0, 'dijalankan dua kali tidak mengubah apa-apa');

    const rawDb = new DatabaseSync(file);
    const raw = rawDb.prepare('SELECT contacts_json, bot_token FROM user_settings').get() as Record<string, string>;
    rawDb.close();
    assert.ok(!raw.bot_token.includes(TOKEN) && raw.bot_token.startsWith('enc:v1:'));
    assert.ok(!raw.contacts_json.includes('7654321'));

    const settings = store.getSettings('u1');
    assert.equal(settings.telegramBotToken, TOKEN);
    assert.equal(settings.contacts[0].callMeBotApiKey, '7654321');
    assert.equal(settings.contacts[0].nama, 'Ibu');

    store.saveSettings('u1', { ...settings, telegramBotToken: '' });
    assert.equal(store.getSettings('u1').telegramBotToken, '', 'token kosong tetap kosong');

    // The server secret changed: the stored values cannot be opened, and that must not crash SOS.
    store.saveSettings('u1', settings);
    const wrong = open(file, createSecretBox('rahasia-yang-sudah-diganti-dan-panjang-sekali-999'));
    const lost = wrong.getSettings('u1');
    assert.equal(lost.telegramBotToken, '');
    assert.equal(lost.contacts[0].callMeBotApiKey, undefined);
    assert.equal(lost.contacts[0].nama, 'Ibu');
  } finally {
    opened.forEach((s) => s.close());
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('header keamanan: CSP ketat, tanpa X-Powered-By, HSTS hanya bila diminta', async () => {
  const store = createStore(':memory:');
  const service = createSosService(store, async () => []);
  const run = async (hsts: boolean) => {
    const server = createApp({ store, service, getUserId: async () => null, hsts }).listen(0);
    try {
      return await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sms/status`);
    } finally {
      server.close();
    }
  };

  const plain = await run(false);
  assert.equal(plain.headers.get('x-powered-by'), null);
  assert.equal(plain.headers.get('x-frame-options'), 'DENY');
  assert.equal(plain.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(plain.headers.get('strict-transport-security'), null);
  const csp = plain.headers.get('content-security-policy')!;
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /script-src 'self'(;|$)/, 'skrip hanya dari berkas sendiri');
  assert.ok(!/script-src[^;]*unsafe/.test(csp));

  assert.match((await run(true)).headers.get('strict-transport-security')!, /max-age=\d+/);
});

test('escapeHtml: tanda HTML tidak lolos ke popup peta', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml(`"a" & 'b'`), '&quot;a&quot; &amp; &#39;b&#39;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(6.5), '6.5');
});
