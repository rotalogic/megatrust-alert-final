import { EmergencyContact, UserLocation, SosDispatchRecord, SosDeliveryResult } from '../types';
import { sendTelegramMessage, getStoredTelegramBotToken } from './telegramAutomation';
import { sendCallMeBotMessage } from './whatsappAutomation';

export interface DeadManTimerState {
  status: 'idle' | 'counting' | 'safe' | 'dispatched';
  durationSeconds: number; // default 14400 (4 hours)
  secondsLeft: number;
  startedAt: string | null;
  deadlineTimestamp: number | null;
  triggerReason: string;
}

const STORAGE_KEY_DEAD_MAN = 'megatrust_dead_man_state';
const STORAGE_KEY_SOS_LOGS = 'megatrust_sos_dispatch_logs';

export function formatTimeLeft(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildSosMessage(location: UserLocation, durationHours: number = 4): string {
  const gmapsUrl = `https://www.google.com/maps?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB (${now.toLocaleDateString('id-ID')})`;

  return [
    `🚨 PERINGATAN DARURAT OTOMATIS (MEGATRUST ALERT)`,
    `Sistem otomatis mendeteksi pengguna tidak menekan tombol 'Saya Aman' dalam ${durationHours} jam pasca peringatan gempa/tsunami.`,
    ``,
    `📍 Lokasi Terakhir: ${location.nama}`,
    `🌐 Koordinat GPS: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`,
    `⛰️ Elevasi Tanah: ${location.elevasi} mdpl (${location.isRisky ? 'Zona Risiko Pesisir' : 'Zona Aman'})`,
    `🗺️ Buka di Google Maps: ${gmapsUrl}`,
    `🕒 Waktu Laporan: ${timeStr}`,
    ``,
    `Tolong segera periksa keselamatan atau hubungi tim SAR / BPBD setempat untuk pengecekan lokasi!`,
  ].join('\n');
}

export function cleanPhoneNumber(raw: string): string {
  // strip spaces, dashes, parentheses
  let cleaned = raw.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('08')) {
    cleaned = '628' + cleaned.slice(2);
  } else if (cleaned.startsWith('+62')) {
    cleaned = '62' + cleaned.slice(3);
  }
  return cleaned;
}

export async function dispatchSosToContacts(
  location: UserLocation,
  contacts: EmergencyContact[],
  durationHours = 4
): Promise<SosDispatchRecord> {
  const message = buildSosMessage(location, durationHours);
  const recipientNames = contacts.map(c => `${c.nama} (${c.nomor})`);
  const hasilPengiriman: SosDeliveryResult[] = [];

  // Tiap kontak memilih salah satu jalur otomatis sendiri: Telegram diutamakan
  // jika diisi (dan bot token sudah dikonfigurasi), lalu WhatsApp (CallMeBot)
  // sebagai alternatif. Tanpa keduanya, kontak jatuh ke kelompok manual.
  const botToken = getStoredTelegramBotToken();
  const kontakManual: EmergencyContact[] = [];

  const outcomes = await Promise.all(
    contacts.map(async (c): Promise<SosDeliveryResult | null> => {
      const kontak = `${c.nama} (${c.nomor})`;

      if (botToken && c.telegramChatId && c.telegramChatId.trim().length > 0) {
        const res = await sendTelegramMessage(botToken, c.telegramChatId.trim(), message);
        return { kontak, metode: 'telegram-otomatis', berhasil: res.berhasil, keterangan: res.keterangan };
      }

      if (c.callMeBotApiKey && c.callMeBotApiKey.trim().length > 0) {
        const res = await sendCallMeBotMessage(c.nomor, c.callMeBotApiKey.trim(), message);
        return { kontak, metode: 'callmebot-otomatis', berhasil: res.berhasil, keterangan: res.keterangan };
      }

      kontakManual.push(c);
      return null;
    })
  );
  hasilPengiriman.push(...outcomes.filter((r): r is SosDeliveryResult => r !== null));

  // Kontak tanpa Telegram maupun WhatsApp otomatis: jatuh kembali ke tautan wa.me
  // (tetap perlu ditekan "Kirim" manual, ini keterbatasan WhatsApp, bukan sistem ini).
  if (kontakManual.length > 0) {
    if (navigator.share) {
      navigator.share({
        title: '🚨 SOS Otomatis - MegaTrust Alert',
        text: message,
      }).catch(() => {});
    }

    const primaryContact = kontakManual.find(c => c.isPrimary) || kontakManual[0];
    if (primaryContact) {
      const cleaned = cleanPhoneNumber(primaryContact.nomor);
      if (cleaned.startsWith('62') || cleaned.length > 8) {
        const waUrl = `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
        const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
        if (win) {
          win.blur();
          window.focus();
        }
      }
    }

    kontakManual.forEach(c => {
      hasilPengiriman.push({
        kontak: `${c.nama} (${c.nomor})`,
        metode: 'wa-manual',
        berhasil: false,
        keterangan: 'Belum tersambung Telegram/WhatsApp otomatis: jendela WhatsApp dibuka otomatis, tapi tombol "Kirim" perlu ditekan manual.',
      });
    });
  }

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

  const totalOtomatis = contacts.length - kontakManual.length;
  const berhasilOtomatis = hasilPengiriman.filter(r => r.metode !== 'wa-manual' && r.berhasil).length;

  let status: SosDispatchRecord['status'];
  if (totalOtomatis === 0) {
    status = 'Dalam Pemantauan';
  } else if (berhasilOtomatis === totalOtomatis) {
    status = 'Terkirim Otomatis';
  } else if (berhasilOtomatis > 0) {
    status = 'Terkirim Sebagian';
  } else {
    status = 'Gagal Terkirim';
  }

  const record: SosDispatchRecord = {
    id: `sos-${Date.now()}`,
    waktu: timeStr,
    lokasiNama: location.nama,
    lat: location.lat,
    lng: location.lng,
    elevasi: location.elevasi,
    penerima: recipientNames,
    status,
    isiPesan: message,
    hasilPengiriman,
  };

  // Persist record
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY_SOS_LOGS) || '[]');
    existing.unshift(record);
    localStorage.setItem(STORAGE_KEY_SOS_LOGS, JSON.stringify(existing.slice(0, 20)));
  } catch {
    // ignore
  }

  return record;
}

export function getStoredSosLogs(): SosDispatchRecord[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_SOS_LOGS) || '[]');
  } catch {
    return [];
  }
}
