import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));

/** Unfilled .env.example placeholders count as unset. */
const env = (name: string) => {
  const value = process.env[name]?.trim();
  return value && !value.startsWith('MY_') ? value : undefined;
};

export const isProduction = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
export const dataDir = env('DATA_DIR') ?? path.join(serverDir, 'data');
export const distDir = path.join(serverDir, '..', 'dist');
fs.mkdirSync(dataDir, { recursive: true });

function devSecret(): string {
  const file = path.join(dataDir, 'dev-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8');
}

function required(name: string): string {
  const value = env(name);
  if (!value) throw new Error(`[config] ${name} wajib diisi untuk mode produksi.`);
  return value;
}

export const appUrl = isProduction ? required('APP_URL') : env('APP_URL') ?? 'http://localhost:3000';
export const authSecret = isProduction ? required('BETTER_AUTH_SECRET') : env('BETTER_AUTH_SECRET') ?? devSecret();

if (isProduction && authSecret.length < 32) throw new Error('[config] BETTER_AUTH_SECRET minimal 32 karakter.');
if (isProduction && !appUrl.startsWith('https://')) {
  console.warn('[config] APP_URL bukan HTTPS. Cookie login dan GPS browser butuh HTTPS.');
}

const googleId = env('GOOGLE_CLIENT_ID');
const googleSecret = env('GOOGLE_CLIENT_SECRET');
export const google = googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : undefined;

export const cronSecret = env('CRON_SECRET');
export const port = Number(process.env.PORT) || 8787;
