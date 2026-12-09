import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSafePoints, SAFE_POINT_COLUMNS } from '../shared/safePoints';

// Made-up rows for the parser only. They never reach the app.
const header = SAFE_POINT_COLUMNS.join(',');
const today = new Date('2026-12-09T00:00:00Z');
const valid = {
  nama: 'Titik Uji',
  alamat: '"Jalan Uji, RT 1"',
  lat: '-1.5',
  lng: '101.5',
  elevasi: '12',
  sumber_instansi: 'BPBD Kabupaten Uji',
  sumber_rujukan: 'https://bpbd.uji.go.id/peta',
  tanggal_akses: '2026-12-01',
};
const row = (changes: Partial<typeof valid> = {}) => Object.values({ ...valid, ...changes }).join(',');
const parse = (...rows: string[]) => parseSafePoints([header, ...rows].join('\n'), today);

test('berkas data di repo lolos validasi', () => {
  const csv = readFileSync(new URL('../data/titik-evakuasi.csv', import.meta.url), 'utf8');
  assert.doesNotThrow(() => parseSafePoints(csv));
});

test('baris lengkap dari instansi resmi diterima beserta sumbernya', () => {
  const [point] = parse('# komentar', row());
  assert.equal(point.alamat, 'Jalan Uji, RT 1');
  assert.equal(point.elevasi, 12);
  assert.deepEqual(point.sumber, {
    instansi: 'BPBD Kabupaten Uji',
    rujukan: 'https://bpbd.uji.go.id/peta',
    tanggalAkses: '2026-12-01',
  });
});

test('titik tanpa sumber resmi ditolak', () => {
  assert.throws(() => parse(row({ sumber_instansi: '' })), /sumber_instansi kosong/);
  assert.throws(() => parse(row({ sumber_rujukan: '' })), /sumber_rujukan kosong/);
  assert.throws(() => parse(row({ tanggal_akses: '' })), /tanggal_akses kosong/);
  assert.throws(() => parse(row({ sumber_instansi: 'Blog Wisata' })), /bukan nama instansi/);
  assert.throws(() => parse(row({ sumber_rujukan: 'https://maps.google.com/x' })), /\.go\.id/);
  assert.throws(() => parse(row({ sumber_rujukan: 'https://go.id.contoh.com' })), /\.go\.id/);
});

test('angka dan tanggal yang tidak masuk akal ditolak', () => {
  assert.throws(() => parse(row({ lat: '101.5', lng: '-1.5' })), /di luar wilayah Indonesia/);
  assert.throws(() => parse(row({ elevasi: 'tinggi' })), /elevasi harus angka/);
  assert.throws(() => parse(row({ tanggal_akses: '2026-02-31' })), /tanggal_akses/);
  assert.throws(() => parse(row({ tanggal_akses: '2027-01-01' })), /masa depan/);
  assert.throws(() => parse(row({ nama: '<b>x</b>' })), /tidak boleh berisi/);
  assert.throws(() => parse(row(), row()), /koordinat sama/);
});

test('satu baris buruk menolak seluruh berkas', () => {
  assert.throws(() => parse(row(), row({ lat: '-2', sumber_instansi: '' })), /baris 3/);
});

test('CSV Excel berpemisah titik koma dan desimal koma terbaca', () => {
  const csv = [
    SAFE_POINT_COLUMNS.join(';'),
    'Titik Uji;Jalan Uji;-1,5;101,5;12;BPBD Kota Uji;Peta Evakuasi Kota Uji 2026;2026-12-01',
  ].join('\r\n');
  assert.equal(parseSafePoints(csv, today)[0].lat, -1.5);
});

test('elevasi boleh kosong dan tersimpan sebagai null, catatan opsional', () => {
  const [point] = parse(row({ elevasi: '' }));
  assert.equal(point.elevasi, null);
  assert.equal(point.catatan, null);
});

test('kolom catatan dibaca bila ada, dan tetap diperiksa dari tanda < >', () => {
  const withNote = [`${header},catatan`, `${row()},"Survei 2018, nama bisa berubah"`].join('\n');
  assert.equal(parseSafePoints(withNote, today)[0].catatan, 'Survei 2018, nama bisa berubah');
  const badNote = [`${header},catatan`, `${row()},<script>`].join('\n');
  assert.throws(() => parseSafePoints(badNote, today), /catatan tidak boleh berisi/);
});

test('elevasi yang diisi tetap harus angka masuk akal', () => {
  assert.throws(() => parse(row({ elevasi: '9000' })), /elevasi harus angka/);
});

test('setiap titik di berkas repo punya sumber resmi dan koordinat yang tidak kembar', () => {
  const csv = readFileSync(new URL('../data/titik-evakuasi.csv', import.meta.url), 'utf8');
  const points = parseSafePoints(csv);
  assert.ok(points.length > 0);
  for (const point of points) {
    assert.ok(point.sumber.instansi, `${point.nama}: instansi kosong`);
    assert.ok(point.sumber.rujukan, `${point.nama}: rujukan kosong`);
    assert.ok(point.elevasi === null || Number.isFinite(point.elevasi), `${point.nama}: elevasi bukan angka`);
  }
  assert.equal(new Set(points.map((point) => point.id)).size, points.length);
});
