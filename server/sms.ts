import { SosDeliveryResult, toInternationalNumber } from '../shared/sos';

type Fetch = typeof fetch;
type Outcome = Pick<SosDeliveryResult, 'berhasil' | 'keterangan' | 'bisaDicobaLagi'>;

/**
 * Any SMS provider that accepts an HTTP POST can be used; nothing here is specific to one.
 * Twilio, for example: form format, Basic auth, TO_FIELD "To", TEXT_FIELD "Body", extra {"From":"+1..."}.
 */
export interface SmsConfig {
  url: string;
  format: 'json' | 'form';
  /** Sent as the Authorization header exactly as given, e.g. "Bearer abc" or "Basic abc". */
  authorization?: string;
  toField: string;
  textField: string;
  /** Fixed extra fields the provider wants, such as a sender id. */
  extraFields: Record<string, string>;
}

export type SmsSender = (nomor: string, message: string) => Promise<Outcome>;

const TIMEOUT_MS = 15_000;
/** One SMS segment of plain text is 160 characters; longer messages are split by the provider and cost more. */
const MAX_LENGTH = 480;

export function createSmsSender(config: SmsConfig, fetchImpl: Fetch = fetch): SmsSender {
  return async (nomor, message) => {
    const number = toInternationalNumber(nomor);
    if (!number) return { berhasil: false, keterangan: 'Nomor tidak valid untuk SMS.' };

    const fields = { ...config.extraFields, [config.toField]: `+${number}`, [config.textField]: message.slice(0, MAX_LENGTH) };
    const headers: Record<string, string> = config.authorization ? { Authorization: config.authorization } : {};
    let body: string;
    if (config.format === 'json') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(fields);
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(fields).toString();
    }

    try {
      const res = await fetchImpl(config.url, { method: 'POST', headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return { berhasil: true, keterangan: 'Diterima penyedia SMS. Penyedia belum tentu sudah mengantar.' };
      // 429 and 5xx pass; a 4xx means the request itself was refused, so asking again would not help.
      return { berhasil: false, bisaDicobaLagi: res.status === 429 || res.status >= 500, keterangan: `Penyedia SMS menolak (HTTP ${res.status}).` };
    } catch (err) {
      return { berhasil: false, bisaDicobaLagi: true, keterangan: `Tidak bisa menghubungi penyedia SMS: ${(err as Error).message}` };
    }
  };
}
