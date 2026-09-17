// Integrasi CallMeBot (https://www.callmebot.com/blog/free-api-whatsapp-messages/)
// Nomor & format endpoint di bawah adalah spesifikasi resmi CallMeBot per aktivasi.
// Beda dengan Telegram, tiap kontak butuh aktivasi & API key sendiri-sendiri.
export const CALLMEBOT_ACTIVATION_NUMBER = '+34 623 78 95 80';
export const CALLMEBOT_ACTIVATION_MESSAGE = 'I allow callmebot to send me messages';

function toCallMeBotPhone(rawNomor: string): string {
  let cleaned = rawNomor.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('08')) {
    cleaned = '628' + cleaned.slice(2);
  } else if (cleaned.startsWith('+62')) {
    cleaned = '62' + cleaned.slice(3);
  }
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export interface CallMeBotResult {
  berhasil: boolean;
  keterangan: string;
}

/**
 * Mengirim pesan WhatsApp yang benar-benar otomatis (tanpa sentuhan manusia)
 * lewat API publik CallMeBot. Butuh API key milik nomor penerima, didapat lewat
 * proses aktivasi satu kali (lihat CALLMEBOT_ACTIVATION_NUMBER). CallMeBot tidak
 * mengirim header CORS pada responsnya, sehingga browser tidak bisa membaca
 * hasilnya secara langsung. Mode 'no-cors' tetap benar-benar mengirim request
 * ini ke server CallMeBot (diverifikasi manual), pesan tetap terkirim walau
 * kita tak bisa membaca konfirmasinya di sini.
 */
export async function sendCallMeBotMessage(
  nomorTujuan: string,
  apiKey: string,
  message: string
): Promise<CallMeBotResult> {
  const phone = toCallMeBotPhone(nomorTujuan);
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(apiKey)}`;

  try {
    await fetch(url, { mode: 'no-cors' });
    return {
      berhasil: true,
      keterangan: 'Permintaan terkirim ke CallMeBot (respons tidak dapat diverifikasi browser, cek WhatsApp penerima).',
    };
  } catch {
    return { berhasil: false, keterangan: 'Gagal menghubungi server CallMeBot. Periksa koneksi internet.' };
  }
}
