import path from 'node:path';
import os from 'node:os';
import { betterAuth } from 'better-auth';
import Database from 'better-sqlite3';
import { appUrl, authSecret, dataDir, google, isProduction } from './config';

/** Lets a phone on the same network log in to the dev server. Production trusts APP_URL only. */
const lanOrigins = isProduction
  ? []
  : Object.values(os.networkInterfaces())
      .flat()
      .filter((net) => net?.family === 'IPv4' && !net.internal)
      .map((net) => `http://${net!.address}:3000`);

export const auth = betterAuth({
  database: new Database(path.join(dataDir, 'auth.db')),
  secret: authSecret,
  baseURL: appUrl,
  trustedOrigins: [appUrl, ...lanOrigins],
  emailAndPassword: { enabled: true },
  socialProviders: google ? { google } : undefined,
});
