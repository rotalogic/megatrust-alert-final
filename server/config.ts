import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { SmsConfig } from './sms';

const serverDir = path.dirname(fileURLToPath(import.meta.url));

/** Unfilled .env.example placeholders count as unset. */
const env = (name: string) => {
  const value = process.env[name]?.trim();
  return value && !value.startsWith('MY_') ? value : undefined;
};

function required(name: string): string {
  const value = env(name);
  if (!value) throw new Error(`[config] ${name} wajib diisi untuk mode produksi.`);
  return value;
}

export const isProduction = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
// Required in production: the default sits inside the app folder, which most hosts wipe on redeploy.
export const dataDir = isProduction ? required('DATA_DIR') : env('DATA_DIR') ?? path.join(serverDir, 'data');
export const distDir = path.join(serverDir, '..', 'dist');
fs.mkdirSync(dataDir, { recursive: true });

function devSecret(): string {
  const file = path.join(dataDir, 'dev-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8');
}

const configuredUrl = new URL(isProduction ? required('APP_URL') : env('APP_URL') ?? 'http://localhost:3000');
export const appUrl = configuredUrl.origin;
export const authSecret = isProduction ? required('BETTER_AUTH_SECRET') : env('BETTER_AUTH_SECRET') ?? devSecret();

if (isProduction && authSecret.length < 32) throw new Error('[config] BETTER_AUTH_SECRET minimal 32 karakter.');
// Plain HTTP is accepted on this machine only, to try a production build before deploying.
if (isProduction && configuredUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(configuredUrl.hostname)) {
  throw new Error('[config] APP_URL harus HTTPS. Cookie login dan GPS browser butuh HTTPS.');
}

const googleId = env('GOOGLE_CLIENT_ID');
const googleSecret = env('GOOGLE_CLIENT_SECRET');
export const google = googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : undefined;

/** SMS stays off unless SMS_ENABLED is exactly "true"; the address then has to be a valid HTTPS URL. */
function smsConfig(): SmsConfig | undefined {
  if (env('SMS_ENABLED')?.toLowerCase() !== 'true') return undefined;
  const url = env('SMS_WEBHOOK_URL');
  if (!url || !url.startsWith('https://') || !URL.canParse(url)) {
    throw new Error('[config] SMS_ENABLED=true butuh SMS_WEBHOOK_URL berupa alamat HTTPS.');
  }
  const format = (env('SMS_FORMAT') ?? 'json').toLowerCase();
  if (format !== 'json' && format !== 'form') throw new Error('[config] SMS_FORMAT harus "json" atau "form".');
  let extraFields: Record<string, string> = {};
  const extra = env('SMS_EXTRA_FIELDS');
  if (extra) {
    try {
      const parsed = JSON.parse(extra);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.values(parsed).some((v) => typeof v !== 'string')) {
        throw new Error('bentuk salah');
      }
      extraFields = parsed;
    } catch {
      throw new Error('[config] SMS_EXTRA_FIELDS harus objek JSON berisi teks, misalnya {"From":"MEGATRUST"}.');
    }
  }
  return {
    url,
    format,
    authorization: env('SMS_AUTHORIZATION'),
    toField: env('SMS_TO_FIELD') ?? 'to',
    textField: env('SMS_TEXT_FIELD') ?? 'message',
    extraFields,
  };
}
export const sms = smsConfig();

const vapidPublic = env('VAPID_PUBLIC_KEY');
const vapidPrivate = env('VAPID_PRIVATE_KEY');
if (!!vapidPublic !== !!vapidPrivate) throw new Error('[config] VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY harus diisi berpasangan.');
/** Web Push stays off until both keys exist; make them with "npm run vapid". */
const vapidSubject = env('VAPID_SUBJECT') ?? (appUrl.startsWith('https:') ? appUrl : undefined);
if (vapidPublic && !vapidSubject) {
  throw new Error('[config] VAPID_SUBJECT (alamat mailto: atau https:) wajib diisi bila APP_URL bukan HTTPS.');
}
export const vapid = vapidPublic && vapidPrivate && vapidSubject ? { publicKey: vapidPublic, privateKey: vapidPrivate, subject: vapidSubject } : undefined;

export const cronSecret = env('CRON_SECRET');
export const port = Number(process.env.PORT) || 8787;
