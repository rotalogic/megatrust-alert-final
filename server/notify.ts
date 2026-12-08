import { channelFor, toInternationalNumber, SosContact, SosDeliveryResult } from '../shared/sos';

type Fetch = typeof fetch;
type Outcome = Pick<SosDeliveryResult, 'berhasil' | 'keterangan' | 'bisaDicobaLagi'>;

const SEND_TIMEOUT_MS = 15_000;
const isPassing = (status: number) => status === 429 || status >= 500;

async function sendTelegram(fetchImpl: Fetch, botToken: string, chatId: string, text: string): Promise<Outcome> {
  try {
    const res = await fetchImpl(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
    if (res.ok && data?.ok) return { berhasil: true, keterangan: 'Diterima Telegram.' };
    return {
      berhasil: false,
      bisaDicobaLagi: isPassing(res.status),
      keterangan: `Telegram menolak: ${data?.description || `HTTP ${res.status}`}`,
    };
  } catch (err) {
    return { berhasil: false, bisaDicobaLagi: true, keterangan: `Tidak bisa menghubungi Telegram: ${(err as Error).message}` };
  }
}

async function sendCallMeBot(fetchImpl: Fetch, nomor: string, apiKey: string, text: string): Promise<Outcome> {
  const number = toInternationalNumber(nomor);
  if (!number) return { berhasil: false, keterangan: 'Nomor WhatsApp tidak valid.' };
  const query = new URLSearchParams({ phone: `+${number}`, text, apikey: apiKey });
  try {
    const res = await fetchImpl(`https://api.callmebot.com/whatsapp.php?${query}`, {
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const body = await res.text().catch(() => '');
    if (res.ok && /queued/i.test(body)) return { berhasil: true, keterangan: 'Masuk antrean CallMeBot.' };
    return { berhasil: false, bisaDicobaLagi: isPassing(res.status), keterangan: `CallMeBot menolak (HTTP ${res.status}).` };
  } catch (err) {
    return { berhasil: false, bisaDicobaLagi: true, keterangan: `Tidak bisa menghubungi CallMeBot: ${(err as Error).message}` };
  }
}

export function deliverToContacts(
  contacts: SosContact[],
  botToken: string,
  message: string,
  fetchImpl: Fetch = fetch
): Promise<SosDeliveryResult[]> {
  return Promise.all(
    contacts.map(async (contact): Promise<SosDeliveryResult> => {
      const metode = channelFor(contact, botToken);
      const base = { contactId: contact.id, kontak: `${contact.nama} (${contact.nomor})`, metode };
      if (metode === 'telegram-otomatis') {
        return { ...base, ...(await sendTelegram(fetchImpl, botToken, contact.telegramChatId!, message)) };
      }
      if (metode === 'callmebot-otomatis') {
        return { ...base, ...(await sendCallMeBot(fetchImpl, contact.nomor, contact.callMeBotApiKey!, message)) };
      }
      return { ...base, berhasil: false, keterangan: 'Kontak manual, server tidak bisa mengirim ke kontak ini.' };
    })
  );
}
