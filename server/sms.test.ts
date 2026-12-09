import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSmsSender, SmsConfig } from './sms';
import { deliverToContacts } from './notify';
import { deriveSosStatus, SosContact } from '../shared/sos';

const json: SmsConfig = { url: 'https://sms.example/send', format: 'json', toField: 'to', textField: 'message', extraFields: {} };
const manual: SosContact = { id: 'm', nama: 'Budi', nomor: '0812-9876-5432', hubungan: 'Ayah' };
const telegram: SosContact = { id: 't', nama: 'Ani', nomor: '081234567890', hubungan: 'Ibu', telegramChatId: '1' };

interface Call {
  url: string;
  init: RequestInit;
}

function recorder(status = 200) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response('{}', { status });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

test('mengirim JSON dengan nomor internasional dan otorisasi persis seperti diberikan', async () => {
  const { calls, fetchImpl } = recorder();
  const send = createSmsSender({ ...json, authorization: 'Bearer abc', extraFields: { sender: 'MEGATRUST' } }, fetchImpl);
  const result = await send('0812-9876-5432', 'SOS uji');
  assert.equal(result.berhasil, true);
  assert.equal(calls[0].url, 'https://sms.example/send');
  assert.deepEqual(JSON.parse(calls[0].init.body as string), { sender: 'MEGATRUST', to: '+6281298765432', message: 'SOS uji' });
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, 'Bearer abc');
});

test('format form dengan nama bidang sendiri (gaya Twilio)', async () => {
  const { calls, fetchImpl } = recorder();
  const send = createSmsSender({ ...json, format: 'form', toField: 'To', textField: 'Body', extraFields: { From: '+15550001' } }, fetchImpl);
  await send('081298765432', 'halo');
  const body = new URLSearchParams(calls[0].init.body as string);
  assert.equal(body.get('To'), '+6281298765432');
  assert.equal(body.get('Body'), 'halo');
  assert.equal(body.get('From'), '+15550001');
  assert.equal((calls[0].init.headers as Record<string, string>)['Content-Type'], 'application/x-www-form-urlencoded');
});

test('pesan panjang dipotong dan nomor tak valid tidak dikirim', async () => {
  const { calls, fetchImpl } = recorder();
  const send = createSmsSender(json, fetchImpl);
  await send('081298765432', 'x'.repeat(2000));
  assert.equal(JSON.parse(calls[0].init.body as string).message.length, 480);
  const bad = await send('abc', 'halo');
  assert.equal(bad.berhasil, false);
  assert.equal(calls.length, 1);
});

test('galat penyedia: 5xx dan 429 bisa dicoba lagi, 4xx tidak', async () => {
  for (const [status, retry] of [[500, true], [429, true], [401, false], [400, false]] as const) {
    const { fetchImpl } = recorder(status);
    const result = await createSmsSender(json, fetchImpl)('081298765432', 'x');
    assert.equal(result.berhasil, false);
    assert.equal(!!result.bisaDicobaLagi, retry, `HTTP ${status}`);
  }
  const down = (async () => {
    throw new Error('ECONNRESET');
  }) as unknown as typeof fetch;
  assert.equal((await createSmsSender(json, down)('081298765432', 'x')).bisaDicobaLagi, true);
});

test('tanpa SMS, kontak manual tetap tidak terjangkau (perilaku lama tidak berubah)', async () => {
  const results = await deliverToContacts([manual], '', 'SOS');
  assert.equal(results[0].metode, 'wa-manual');
  assert.equal(results[0].berhasil, false);
  assert.equal(deriveSosStatus(results), 'Tidak Ada Kontak Otomatis');
});

test('dengan SMS, kontak manual dijangkau lewat SMS', async () => {
  const { fetchImpl: smsFetch, calls } = recorder();
  const results = await deliverToContacts([manual], '', 'SOS', fetch, createSmsSender(json, smsFetch));
  assert.equal(results[0].metode, 'sms-cadangan');
  assert.equal(results[0].berhasil, true);
  assert.match(results[0].keterangan, /^SMS: /);
  assert.equal(calls.length, 1);
});

test('SMS hanya jadi cadangan: Telegram yang berhasil tidak memicu SMS, yang gagal memicunya', async () => {
  const sms = recorder();
  const telegramOk = (async () => new Response(JSON.stringify({ ok: true }))) as unknown as typeof fetch;
  const ok = await deliverToContacts([telegram], '1:token', 'SOS', telegramOk, createSmsSender(json, sms.fetchImpl));
  assert.equal(ok[0].metode, 'telegram-otomatis');
  assert.equal(sms.calls.length, 0);

  const telegramDown = (async () => new Response(JSON.stringify({ ok: false, description: 'chat not found' }), { status: 400 })) as unknown as typeof fetch;
  const fallback = await deliverToContacts([telegram], '1:token', 'SOS', telegramDown, createSmsSender(json, sms.fetchImpl));
  assert.equal(fallback[0].metode, 'sms-cadangan');
  assert.equal(fallback[0].berhasil, true);
  assert.match(fallback[0].keterangan, /chat not found.*Dicoba lewat SMS/);
  assert.equal(sms.calls.length, 1);
});

test('SMS yang juga gagal tetap tercatat gagal dengan alasannya', async () => {
  const { fetchImpl } = recorder(500);
  const results = await deliverToContacts([manual], '', 'SOS', fetch, createSmsSender(json, fetchImpl));
  assert.equal(results[0].berhasil, false);
  assert.equal(results[0].bisaDicobaLagi, true);
  assert.equal(deriveSosStatus(results), 'Gagal Terkirim');
});
