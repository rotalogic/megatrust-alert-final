export type NavTab = 
  | 'beranda' 
  | 'peta' 
  | 'riwayat' 
  | 'panduan' 
  | 'latihan' 
  | 'pengaturan' 
  | 'status';

export type MapSubTab = 'peta-evakuasi' | 'elevasi-saya' | 'rute-aman';

export interface Earthquake {
  id: string;
  waktu: string;
  waktuRelatif: string;
  magnitudo: number;
  lokasi: string;
  koordinat: string;
  kedalaman: string;
  jarak: string;
  sumber: 'BMKG' | 'USGS' | 'EMSC';
  potensiTsunami: boolean;
  wilayahTerdampak?: string[];
  lat: number;
  lng: number;
  shakemapUrl?: string;
  dirasakan?: string;
  eventUrl?: string;
  isoDate?: string;
}

export interface SeismicNetworkStatus {
  source: 'BMKG' | 'USGS' | 'EMSC';
  nama: string;
  online: boolean;
  latencyMs: number;
  lastSynced: string;
  eventCount: number;
  error?: string;
}

export interface SafePoint {
  id: string;
  nama: string;
  elevasi: number;
  jarakKm: number;
  waktuMenit: number;
  tipe: 'bukit' | 'masjid' | 'sekolah' | 'gedung';
  alamat: string;
  lat: number;
  lng: number;
}

export interface TurnInstruction {
  step: number;
  judul: string;
  jarak: string;
  deskripsi: string;
  iconType: 'start' | 'straight' | 'right' | 'left' | 'climb' | 'destination';
}

export interface SystemLog {
  id: string;
  waktu: string;
  kategori: 'Data' | 'Notifikasi' | 'Sistem' | 'Cache';
  pesan: string;
  status: 'Berhasil' | 'Gagal' | 'Proses';
}

export interface EmergencyContact {
  id: string;
  nama: string;
  nomor: string;
  hubungan: string;
  isPrimary?: boolean;
  /** Chat ID Telegram milik kontak ini (didapat setelah kontak menekan Start pada
   * bot aplikasi). Jika diisi (dan bot token sudah dikonfigurasi), pesan SOS
   * dikirim otomatis lewat Telegram Bot API tanpa perlu interaksi manusia. */
  telegramChatId?: string;
  /** API key CallMeBot milik kontak ini (alternatif WhatsApp otomatis, dipakai
   * hanya jika telegramChatId kosong). Didapat lewat aktivasi satu kali per
   * nomor lewat CallMeBot. */
  callMeBotApiKey?: string;
  // Jika baik telegramChatId maupun callMeBotApiKey kosong, sistem jatuh kembali
  // ke tautan wa.me yang masih perlu ditekan "Kirim" secara manual.
}

export interface DrillRecord {
  id: string;
  tanggal: string;
  skenario: string;
  durasi: string;
  hasil: 'Berhasil' | 'Dibatalkan';
}

export interface UserLocation {
  nama: string;
  lat: number;
  lng: number;
  elevasi: number;
  isRisky: boolean;
  isRealGps?: boolean;
  accuracyMeters?: number;
  updatedAt?: string;
}

export type DeadManStatus = 'idle' | 'counting' | 'safe' | 'dispatched';

export interface DeadManSwitchConfig {
  enabled: boolean;
  durationSeconds: number; // default 14400 (4 jam)
  autoTriggerOnEarthquake: boolean;
}

export interface SosDeliveryResult {
  kontak: string;
  metode: 'telegram-otomatis' | 'callmebot-otomatis' | 'wa-manual';
  berhasil: boolean;
  keterangan: string;
}

export interface SosDispatchRecord {
  id: string;
  waktu: string;
  lokasiNama: string;
  lat: number;
  lng: number;
  elevasi: number;
  penerima: string[];
  status: 'Terkirim Otomatis' | 'Terkirim Sebagian' | 'Gagal Terkirim' | 'Aman (Dibatalkan)' | 'Dalam Pemantauan';
  isiPesan: string;
  /** Hasil pengiriman nyata per kontak (sukses/gagal dari Telegram Bot API, atau status manual wa.me). */
  hasilPengiriman?: SosDeliveryResult[];
}

export interface AppSettings {
  radiusKm: number;
  minMagnitude: number;
  sumberBmkg: boolean;
  sumberUsgs: boolean;
  sumberEmsc: boolean;
  notifPush: boolean;
  suaraAlarm: boolean;
  nadaAlarm?: 'uploaded-siren' | 'bmkg-inatews' | 'eas-warning' | 'custom-file';
  volumeAlarm?: number;
  customAlarmName?: string;
  getar: boolean;
  notifEmail: boolean;
  notifNtfy: boolean;
  modeGelap: 'terang' | 'gelap' | 'otomatis';
  bahasa: string;
  alarmOtomatisSeismik: boolean;
  deadManSwitchEnabled: boolean;
  deadManSwitchDurationSeconds: number;
  autoGpsTracking: boolean;
}
