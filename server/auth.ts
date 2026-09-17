import { betterAuth } from 'better-auth';
import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const APP_URL = process.env.APP_URL || 'http://localhost:3000';

if (!process.env.BETTER_AUTH_SECRET) {
  console.warn(
    '[auth] BETTER_AUTH_SECRET tidak diset di .env. Memakai kunci sementara khusus dev; ' +
      'sesi login akan hilang tiap kali server di-restart. Jangan pakai ini di produksi.'
  );
}

const hasGoogleCredentials = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
if (!hasGoogleCredentials) {
  console.warn(
    '[auth] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET tidak diset di .env. ' +
      'Tombol "Lanjutkan dengan Google" akan gagal sampai keduanya diisi (lihat .env.example).'
  );
}

export const auth = betterAuth({
  database: new Database(path.join(DATA_DIR, 'auth.db')),
  secret: process.env.BETTER_AUTH_SECRET || 'dev-only-insecure-secret-do-not-use-in-production',
  baseURL: APP_URL,
  trustedOrigins: [APP_URL],
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: hasGoogleCredentials
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID as string,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
      }
    : undefined,
});
