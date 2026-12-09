import { SosContact, SosLocation } from '../shared/sos';
import { CRITERIA_LIMITS, QuakeCriteria } from '../shared/quake';
import { PushTarget } from './store';

const BOT_TOKEN = /^\d{3,20}:[A-Za-z0-9_-]{5,100}$/;
const CHAT_ID = /^(-?\d{1,20}|@\w{5,32})$/;
const PREFERRED_DURATIONS = [3600, 7200, 14400];

const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

export function parseContacts(value: unknown): SosContact[] | string {
  if (!Array.isArray(value) || value.length > 20) return 'Daftar kontak maksimal 20.';
  const contacts: SosContact[] = [];
  for (const item of value) {
    const c = (item ?? {}) as Record<string, unknown>;
    if (!text(c.id, 64) || !text(c.nama, 100) || !c.nama.trim() || !text(c.nomor, 40) || !c.nomor.trim()) {
      return 'Nama dan nomor kontak wajib diisi.';
    }
    if (c.telegramChatId && !(text(c.telegramChatId, 40) && CHAT_ID.test(c.telegramChatId))) {
      return `Chat ID Telegram milik ${c.nama} tidak valid (isi angka dari chat.id).`;
    }
    if (c.callMeBotApiKey && !text(c.callMeBotApiKey, 64)) return `API key milik ${c.nama} terlalu panjang.`;
    contacts.push({
      id: c.id,
      nama: c.nama.trim(),
      nomor: c.nomor.trim(),
      hubungan: text(c.hubungan, 60) ? c.hubungan : '',
      isPrimary: c.isPrimary === true,
      telegramChatId: (c.telegramChatId as string) || undefined,
      callMeBotApiKey: (c.callMeBotApiKey as string) || undefined,
    });
  }
  return contacts;
}

export function parseBotToken(value: unknown): { token: string } | string {
  if (value === '') return { token: '' };
  if (typeof value === 'string' && BOT_TOKEN.test(value.trim())) return { token: value.trim() };
  return 'Format Bot Token salah. Salin utuh dari BotFather (angka:huruf).';
}

export function isPreferredDuration(value: unknown): value is number {
  return PREFERRED_DURATIONS.includes(value as number);
}

export function isTimerDuration(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 10 && (value as number) <= 86400;
}

export function parseLocation(value: unknown): SosLocation | null {
  const l = (value ?? {}) as Record<string, unknown>;
  const { lat, lng } = l;
  if (l.isPlaceholder || typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return {
    nama: text(l.nama, 200) ? l.nama : 'Tanpa nama',
    lat,
    lng,
    elevasi: typeof l.elevasi === 'number' && !l.elevationUnknown ? l.elevasi : undefined,
    isRealGps: l.isRealGps === true,
    recordedAt: text(l.recordedAt, 40) && !Number.isNaN(Date.parse(l.recordedAt)) ? l.recordedAt : undefined,
  };
}

export function isCriterion(name: keyof QuakeCriteria, value: unknown): value is number {
  const [min, max] = CRITERIA_LIMITS[name];
  return typeof value === 'number' && value >= min && value <= max;
}

/**
 * The server posts to whatever address a subscription names, so only the push services of the
 * main browsers are accepted. Anything else could aim the server at an internal address.
 */
const PUSH_HOSTS = /^(?:[a-z0-9-]+\.)*(?:googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;

export function parsePushSubscription(value: unknown): PushTarget | null {
  const s = (value ?? {}) as Record<string, any>;
  const { endpoint } = s;
  const keys = s.keys ?? {};
  if (!text(endpoint, 1000) || !text(keys.p256dh, 200) || !text(keys.auth, 100) || !keys.p256dh || !keys.auth) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !PUSH_HOSTS.test(url.hostname)) return null;
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

export function parseQuake(value: unknown): { time: number; reason: string } | undefined {
  const q = (value ?? {}) as Record<string, unknown>;
  if (typeof q.time !== 'number' || !Number.isFinite(q.time) || !text(q.reason, 200)) return undefined;
  return { time: q.time, reason: q.reason };
}
