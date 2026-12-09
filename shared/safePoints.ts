// Reads data/titik-evakuasi.csv. A row that cannot show an official source fails the build.

export interface SafePointRecord {
  id: string;
  nama: string;
  alamat: string;
  lat: number;
  lng: number;
  /** Metres above sea level as the source states it. Null when the source gives none. */
  elevasi: number | null;
  /** Caveats from the source, such as the survey year. Null when there are none. */
  catatan: string | null;
  sumber: {
    instansi: string;
    /** A .go.id address, or the title of the official document. */
    rujukan: string;
    /** YYYY-MM-DD */
    tanggalAkses: string;
  };
}

/** Columns the header must contain. `elevasi` may be empty in a row. */
export const SAFE_POINT_COLUMNS = [
  'nama',
  'alamat',
  'lat',
  'lng',
  'elevasi',
  'sumber_instansi',
  'sumber_rujukan',
  'tanggal_akses',
] as const;

/** Columns the header may leave out, and rows may leave empty. */
const OPTIONAL_COLUMNS: readonly Column[] = ['elevasi', 'catatan'];

type Column = (typeof SAFE_POINT_COLUMNS)[number] | 'catatan';

/** Government bodies. This catches careless entries; it cannot prove a source is genuine. */
const OFFICIAL_BODY = /\b(BPBD|BNPB|BMKG|BIG|BASARNAS|PVMBG|Badan Geologi|Pemerintah|Pemprov|Pemkab|Pemkot|Dinas|Kementerian|Kecamatan|Kelurahan)\b/i;

// Indonesia's bounding box, which also catches swapped latitude and longitude.
const LAT_RANGE = [-11.5, 6.5];
const LNG_RANGE = [94.5, 141.5];

function splitRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (line[i + 1] === '"') cell += line[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      cells.push(cell.trim());
      cell = '';
    } else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

function referenceProblem(reference: string): string | null {
  if (/^(https?:|www\.)/i.test(reference)) {
    let host = '';
    try {
      host = new URL(reference).hostname;
    } catch {
      return 'sumber_rujukan bukan alamat yang utuh';
    }
    return host.endsWith('.go.id') ? null : 'sumber_rujukan berupa tautan harus berdomain .go.id';
  }
  return reference.length >= 10 ? null : 'sumber_rujukan harus tautan .go.id atau judul dokumen resmi';
}

function isPastDate(value: string, today: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects dates such as 2026-02-31, which Date would roll over.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && date.getTime() <= today.getTime() + 86_400_000;
}

export function parseSafePoints(csv: string, today = new Date()): SafePointRecord[] {
  const lines = csv
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((text, index) => ({ text, number: index + 1 }))
    // Excel pads comment rows with delimiters, hence the quote and comma allowance.
    .filter(({ text }) => text.replace(/[;,\s]/g, '') !== '' && !/^\s*"?#/.test(text));

  if (lines.length === 0) throw new Error('data/titik-evakuasi.csv: baris judul kolom tidak ada.');

  const delimiter = lines[0].text.includes(';') ? ';' : ',';
  const header = splitRow(lines[0].text, delimiter);
  const missing = SAFE_POINT_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length) throw new Error(`data/titik-evakuasi.csv: kolom wajib tidak ada: ${missing.join(', ')}.`);

  const errors: string[] = [];
  const points: SafePointRecord[] = [];

  for (const { text, number } of lines.slice(1)) {
    const cells = splitRow(text, delimiter);
    const problems: string[] = [];
    if (cells.length !== header.length) problems.push(`jumlah kolom ${cells.length}, seharusnya ${header.length}`);

    const get = (column: Column) => cells[header.indexOf(column)] ?? '';
    for (const column of [...SAFE_POINT_COLUMNS, 'catatan'] as Column[]) {
      if (!get(column) && !OPTIONAL_COLUMNS.includes(column)) problems.push(`${column} kosong`);
      // The map popup builds HTML from these values.
      else if (/[<>]/.test(get(column))) problems.push(`${column} tidak boleh berisi < atau >`);
    }

    // Excel in an Indonesian locale writes semicolons and decimal commas.
    const toNumber = (column: Column) => {
      const raw = delimiter === ';' ? get(column).replace(',', '.') : get(column);
      return /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : NaN;
    };
    const lat = toNumber('lat');
    const lng = toNumber('lng');
    const elevasi = toNumber('elevasi');

    if (get('lat') && !(lat >= LAT_RANGE[0] && lat <= LAT_RANGE[1])) problems.push('lat di luar wilayah Indonesia');
    if (get('lng') && !(lng >= LNG_RANGE[0] && lng <= LNG_RANGE[1])) problems.push('lng di luar wilayah Indonesia');
    if (get('elevasi') && !(elevasi >= 0 && elevasi <= 5000)) problems.push('elevasi harus angka 0 sampai 5000 meter');
    if (get('sumber_instansi') && !OFFICIAL_BODY.test(get('sumber_instansi'))) {
      problems.push('sumber_instansi bukan nama instansi pemerintah');
    }
    const reference = get('sumber_rujukan') && referenceProblem(get('sumber_rujukan'));
    if (reference) problems.push(reference);
    if (get('tanggal_akses') && !isPastDate(get('tanggal_akses'), today)) {
      problems.push('tanggal_akses harus format YYYY-MM-DD dan tidak di masa depan');
    }

    const id = `titik-${lat},${lng}`;
    if (!problems.length && points.some((point) => point.id === id)) problems.push('koordinat sama dengan baris lain');

    if (problems.length) {
      errors.push(`  baris ${number}: ${problems.join('; ')}`);
      continue;
    }
    points.push({
      id,
      nama: get('nama'),
      alamat: get('alamat'),
      lat,
      lng,
      elevasi: get('elevasi') ? elevasi : null,
      catatan: get('catatan') || null,
      sumber: { instansi: get('sumber_instansi'), rujukan: get('sumber_rujukan'), tanggalAkses: get('tanggal_akses') },
    });
  }

  if (errors.length) throw new Error(`data/titik-evakuasi.csv ditolak:\n${errors.join('\n')}`);
  return points;
}
