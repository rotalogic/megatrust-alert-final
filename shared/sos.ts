// SOS rules shared by the server and the browser.

export type DeliveryChannel = 'telegram-otomatis' | 'callmebot-otomatis' | 'sms-cadangan' | 'wa-manual';

export interface SosDeliveryResult {
  contactId: string;
  kontak: string;
  metode: DeliveryChannel;
  berhasil: boolean;
  /** The request left the browser but the provider's answer could not be read. */
  belumTerkonfirmasi?: boolean;
  keterangan: string;
  /** Failed for a passing reason; the server will try this contact again. */
  bisaDicobaLagi?: boolean;
}

export type SosStatus =
  | 'Terkirim Otomatis'
  | 'Terkirim Sebagian'
  | 'Gagal Terkirim'
  | 'Belum Terkonfirmasi'
  | 'Tidak Ada Kontak Otomatis';

export type SosTrigger = 'timer' | 'manual' | 'test';

export interface SosContact {
  id: string;
  nama: string;
  nomor: string;
  hubungan: string;
  isPrimary?: boolean;
  telegramChatId?: string;
  callMeBotApiKey?: string;
}

export interface SosLocation {
  nama: string;
  lat: number;
  lng: number;
  elevasi?: number;
  elevationUnknown?: boolean;
  isRealGps?: boolean;
  isPlaceholder?: boolean;
  recordedAt?: string;
}

export interface SosRecord {
  id: string;
  runId: string;
  createdAt: number;
  trigger: SosTrigger;
  isTest: boolean;
  status: SosStatus;
  location: SosLocation | null;
  message: string;
  results: SosDeliveryResult[];
}

export function channelFor(contact: SosContact, botToken: string): DeliveryChannel {
  if (botToken && contact.telegramChatId) return 'telegram-otomatis';
  if (contact.callMeBotApiKey) return 'callmebot-otomatis';
  return 'wa-manual';
}

export function summarizeReach(contacts: SosContact[], botToken: string) {
  const otomatis = contacts.filter((c) => channelFor(c, botToken) !== 'wa-manual').length;
  return { total: contacts.length, otomatis, manual: contacts.length - otomatis };
}

export function deriveSosStatus(results: SosDeliveryResult[]): SosStatus {
  const confirmed = results.filter((r) => r.berhasil && !r.belumTerkonfirmasi).length;
  if (confirmed > 0) return confirmed === results.length ? 'Terkirim Otomatis' : 'Terkirim Sebagian';
  if (results.some((r) => r.belumTerkonfirmasi)) return 'Belum Terkonfirmasi';
  if (results.every((r) => r.metode === 'wa-manual')) return 'Tidak Ada Kontak Otomatis';
  return 'Gagal Terkirim';
}

export function formatDuration(seconds: number): string {
  if (seconds >= 3600) return `${Math.round(seconds / 3600)} jam`;
  if (seconds >= 60) return `${Math.round(seconds / 60)} menit`;
  return `${seconds} detik`;
}

export function formatTimeLeft(seconds: number): string {
  const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

export function formatWib(date: Date): string {
  const text = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${text} WIB`;
}

export function toInternationalNumber(raw: string): string | null {
  let digits = raw.split('/')[0].replace(/[^0-9]/g, '');
  if (digits.startsWith('08')) digits = '62' + digits.slice(1);
  return digits.length >= 9 ? digits : null;
}

export function whatsappLink(nomor: string, message: string): string | null {
  const number = toInternationalNumber(nomor);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}

interface MessageInput {
  location: SosLocation | null;
  trigger: SosTrigger;
  isTest: boolean;
  durationSeconds?: number;
  now?: Date;
}

function describeLocation(location: SosLocation | null): string[] {
  if (!location || location.isPlaceholder) {
    return ['📍 Lokasi: BELUM TERBACA. Izin GPS tidak diberikan atau sinyal tidak tersedia.'];
  }
  const coordinates = `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`;
  const lines = [
    `📍 Lokasi terakhir: ${location.nama}${location.isRealGps ? '' : ' (dipilih manual, bukan GPS)'}`,
    `🌐 Koordinat: ${coordinates}`,
  ];
  if (location.elevasi !== undefined && !location.elevationUnknown) lines.push(`⛰️ Elevasi: ${location.elevasi} mdpl`);
  if (location.recordedAt) lines.push(`🛰️ Posisi dicatat: ${formatWib(new Date(location.recordedAt))}`);
  lines.push(`🗺️ Peta: https://www.google.com/maps?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}`);
  return lines;
}

export function buildSosMessage({ location, trigger, isTest, durationSeconds, now = new Date() }: MessageInput): string {
  const reason =
    trigger === 'timer' && durationSeconds
      ? `Tombol "Saya Aman" tidak ditekan dalam ${formatDuration(durationSeconds)}.`
      : 'Pengguna menekan tombol kirim SOS.';

  return [
    isTest ? '🧪 UJI COBA MEGATRUST ALERT (bukan keadaan darurat)' : '🚨 SOS DARURAT MEGATRUST ALERT',
    reason,
    '',
    ...describeLocation(location),
    `🕒 Dikirim: ${formatWib(now)}`,
    '',
    isTest
      ? 'Tidak perlu tindakan. Ini hanya memastikan pesan SOS sampai kepada Anda.'
      : 'Segera hubungi pengguna. Jika tidak tersambung, laporkan lokasi ke SAR (115) atau 112.',
  ].join('\n');
}
