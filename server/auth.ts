import path from 'node:path';
import { betterAuth } from 'better-auth';
import Database from 'better-sqlite3';
import { appUrl, authSecret, dataDir, google } from './config';

export const auth = betterAuth({
  database: new Database(path.join(dataDir, 'auth.db')),
  secret: authSecret,
  baseURL: appUrl,
  trustedOrigins: [appUrl],
  emailAndPassword: { enabled: true },
  socialProviders: google ? { google } : undefined,
});
