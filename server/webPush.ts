import { sendNotification, setVapidDetails } from 'web-push';
import { SendPush } from './pushService';

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** A push older than this is stale: the app only alarms on quakes under 30 minutes old. */
const TTL_SECONDS = 30 * 60;

export function createWebPushSender({ publicKey, privateKey, subject }: VapidKeys): SendPush {
  setVapidDetails(subject, publicKey, privateKey);
  return async (target, payload) => {
    await sendNotification({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, JSON.stringify(payload), {
      TTL: TTL_SECONDS,
      urgency: 'high',
      timeout: 10_000,
    });
  };
}
