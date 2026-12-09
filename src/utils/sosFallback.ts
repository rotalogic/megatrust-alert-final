import { channelFor, deriveSosStatus, buildSosMessage, toInternationalNumber } from '../../shared/sos';
import type { SosContact, SosDeliveryResult, SosLocation, SosRecord, SosTrigger } from '../../shared/sos';
import { t } from '../i18n';

// Used only when our own server is unreachable. Telegram and CallMeBot send no CORS
// headers, so the browser can fire the request but never learn whether it worked.
async function fire(url: string): Promise<Pick<SosDeliveryResult, 'berhasil' | 'belumTerkonfirmasi' | 'keterangan'>> {
  try {
    await fetch(url, { mode: 'no-cors', signal: AbortSignal.timeout(15_000) });
    return { berhasil: false, belumTerkonfirmasi: true, keterangan: t('Dikirim dari HP ini, belum bisa dipastikan sampai.') };
  } catch {
    return { berhasil: false, keterangan: t('Gagal, tidak ada koneksi internet.') };
  }
}

export async function sendFromBrowser(input: {
  contacts: SosContact[];
  botToken: string;
  location: SosLocation | null;
  trigger: SosTrigger;
  isTest: boolean;
  durationSeconds?: number;
}): Promise<SosRecord> {
  const message = buildSosMessage(input);
  const results = await Promise.all(
    input.contacts.map(async (contact): Promise<SosDeliveryResult> => {
      const metode = channelFor(contact, input.botToken);
      const base = { contactId: contact.id, kontak: `${contact.nama} (${contact.nomor})`, metode };
      if (metode === 'telegram-otomatis') {
        const query = new URLSearchParams({ chat_id: contact.telegramChatId!, text: message });
        return { ...base, ...(await fire(`https://api.telegram.org/bot${input.botToken}/sendMessage?${query}`)) };
      }
      const number = toInternationalNumber(contact.nomor);
      if (metode === 'callmebot-otomatis' && number) {
        const query = new URLSearchParams({ phone: `+${number}`, text: message, apikey: contact.callMeBotApiKey! });
        return { ...base, ...(await fire(`https://api.callmebot.com/whatsapp.php?${query}`)) };
      }
      return { ...base, berhasil: false, keterangan: t('Kontak manual, perlu dikirim sendiri.') };
    })
  );
  const createdAt = Date.now();
  return {
    id: `hp-${createdAt}`,
    runId: `hp-${createdAt}`,
    createdAt,
    trigger: input.trigger,
    isTest: input.isTest,
    status: deriveSosStatus(results),
    location: input.location,
    message,
    results,
  };
}
