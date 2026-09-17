// Server-side senders. Unlike the browser (blocked by CORS on both Telegram and
// CallMeBot, worked around there with a blind no-cors fetch), a server-to-server
// call has no CORS restriction at all: we get the real response back and can
// genuinely confirm success or failure instead of guessing.

export interface ServerLocation {
  nama: string;
  lat: number;
  lng: number;
  elevasi: number;
  isRisky?: boolean;
}

export interface ServerContact {
  nama: string;
  nomor: string;
  telegramChatId?: string;
  callMeBotApiKey?: string;
}

export interface ServerSosDeliveryResult {
  kontak: string;
  metode: 'telegram-otomatis' | 'callmebot-otomatis' | 'wa-manual';
  berhasil: boolean;
  keterangan: string;
}

export function buildSosMessageServer(location: ServerLocation, durationHours: number): string {
  const gmapsUrl = `https://www.google.com/maps?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB (${now.toLocaleDateString('id-ID')})`;

  return [
    `🚨 PERINGATAN DARURAT OTOMATIS (MEGATRUST ALERT)`,
    `Server memantau dan tidak menerima konfirmasi 'Saya Aman' dalam ${durationHours} jam pasca peringatan gempa/tsunami. Pesan ini dikirim otomatis oleh server, tidak bergantung HP korban tetap menyala.`,
    ``,
    `📍 Lokasi Terakhir Tercatat: ${location.nama}`,
    `🌐 Koordinat GPS: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`,
    `⛰️ Elevasi Tanah: ${location.elevasi} mdpl`,
    `🗺️ Buka di Google Maps: ${gmapsUrl}`,
    `🕒 Waktu Laporan: ${timeStr}`,
    ``,
    `Tolong segera periksa keselamatan atau hubungi tim SAR / BPBD setempat untuk pengecekan lokasi!`,
  ].join('\n');
}

function toCallMeBotPhone(rawNomor: string): string {
  let cleaned = rawNomor.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('08')) {
    cleaned = '628' + cleaned.slice(2);
  } else if (cleaned.startsWith('+62')) {
    cleaned = '62' + cleaned.slice(3);
  }
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

async function sendTelegramServer(botToken: string, chatId: string, text: string) {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
    if (res.ok && data?.ok) {
      return { berhasil: true, keterangan: 'Terkirim otomatis oleh server lewat Telegram Bot API (dikonfirmasi).' };
    }
    return { berhasil: false, keterangan: data?.description || `Telegram menolak permintaan (HTTP ${res.status}).` };
  } catch (err) {
    return { berhasil: false, keterangan: `Server gagal menghubungi Telegram: ${(err as Error).message}` };
  }
}

async function sendCallMeBotServer(nomor: string, apiKey: string, text: string) {
  try {
    const phone = toCallMeBotPhone(nomor);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const body = await res.text().catch(() => '');
    if (res.ok && /queued|success/i.test(body)) {
      return { berhasil: true, keterangan: 'Terkirim otomatis oleh server lewat CallMeBot (dikonfirmasi).' };
    }
    return { berhasil: false, keterangan: body.slice(0, 160) || `CallMeBot menolak permintaan (HTTP ${res.status}).` };
  } catch (err) {
    return { berhasil: false, keterangan: `Server gagal menghubungi CallMeBot: ${(err as Error).message}` };
  }
}

export async function dispatchServerSide(
  contacts: ServerContact[],
  telegramBotToken: string | null,
  message: string
): Promise<ServerSosDeliveryResult[]> {
  return Promise.all(
    contacts.map(async (c): Promise<ServerSosDeliveryResult> => {
      const kontak = `${c.nama} (${c.nomor})`;

      if (telegramBotToken && c.telegramChatId) {
        const res = await sendTelegramServer(telegramBotToken, c.telegramChatId, message);
        return { kontak, metode: 'telegram-otomatis', ...res };
      }

      if (c.callMeBotApiKey) {
        const res = await sendCallMeBotServer(c.nomor, c.callMeBotApiKey, message);
        return { kontak, metode: 'callmebot-otomatis', ...res };
      }

      return {
        kontak,
        metode: 'wa-manual',
        berhasil: false,
        keterangan: 'Server tidak memiliki kredensial otomatis untuk kontak ini; tidak bisa dikirim tanpa HP korban menyala.',
      };
    })
  );
}
