// Integrasi Telegram Bot API (https://core.telegram.org/bots/api#sendmessage)
// Satu bot token berlaku untuk seluruh aplikasi; setiap kontak cukup punya chat ID
// masing-masing (didapat setelah mereka menekan Start pada bot).
export const TELEGRAM_BOTFATHER_USERNAME = '@BotFather';
export const TELEGRAM_NEWBOT_COMMAND = '/newbot';

const STORAGE_KEY_BOT_TOKEN = 'megatrust_telegram_bot_token';

export function getStoredTelegramBotToken(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_BOT_TOKEN) || '';
  } catch {
    return '';
  }
}

export function setStoredTelegramBotToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY_BOT_TOKEN, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY_BOT_TOKEN);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

/** URL untuk melihat chat yang sudah pernah mengirim pesan ke bot (dipakai manual di tab baru untuk membaca chat ID, karena Telegram tidak mengizinkan browser membaca respons lintas-origin). */
export function buildTelegramGetUpdatesUrl(botToken: string): string {
  return `https://api.telegram.org/bot${botToken}/getUpdates`;
}

export interface TelegramSendResult {
  berhasil: boolean;
  keterangan: string;
}

/**
 * Mengirim pesan Telegram yang benar-benar otomatis (tanpa sentuhan manusia)
 * lewat Bot API resmi Telegram. Telegram tidak mengirim header CORS pada
 * responsnya, sehingga browser tidak bisa membaca hasilnya secara langsung.
 * Mode 'no-cors' tetap benar-benar mengirim request ini ke server Telegram
 * (diverifikasi manual), pesan tetap terkirim walau kita tak bisa membaca
 * konfirmasinya di sini.
 */
export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  message: string
): Promise<TelegramSendResult> {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage?chat_id=${encodeURIComponent(chatId)}&text=${encodeURIComponent(message)}`;

  try {
    await fetch(url, { mode: 'no-cors' });
    return {
      berhasil: true,
      keterangan: 'Permintaan terkirim ke Telegram (respons tidak dapat diverifikasi browser, cek chat Telegram penerima).',
    };
  } catch {
    return { berhasil: false, keterangan: 'Gagal menghubungi server Telegram. Periksa koneksi internet.' };
  }
}
