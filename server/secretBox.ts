import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const PREFIX = 'enc:v1:';

export interface SecretBox {
  /** Encrypts text; a value that is already sealed, and an empty one, come back unchanged. */
  seal(plain: string): string;
  /** Reads a sealed value. Text without the prefix is an older plaintext row and is returned as is. */
  open(stored: string): string;
}

/**
 * Keeps the Telegram bot token and CallMeBot keys unreadable in the database file and in its backups.
 * AES-256-GCM, so a changed or wrong-key value is rejected instead of decoded into garbage.
 * The key comes from the server secret; it never leaves the server.
 */
export function createSecretBox(secret: string): SecretBox {
  const key = Buffer.from(hkdfSync('sha256', secret, 'megatrust-salt-v1', 'megatrust-stored-credentials', 32));

  return {
    seal(plain) {
      if (!plain || plain.startsWith(PREFIX)) return plain;
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
      return PREFIX + [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64url')).join('.');
    },

    open(stored) {
      if (!stored.startsWith(PREFIX)) return stored;
      const [iv, tag, body] = stored.slice(PREFIX.length).split('.').map((part) => Buffer.from(part, 'base64url'));
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
    },
  };
}

/** Used when no secret is given (tests): values pass through unchanged. */
export const plainBox: SecretBox = { seal: (plain) => plain, open: (stored) => stored };
