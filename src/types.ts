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
  /** The source's own tsunami statement (BMKG "Potensi"). */
  keterangan?: string;
  isDrill?: boolean;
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
  /** Placed by offset from the user, not a surveyed evacuation site. */
  isGenerated?: boolean;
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

export type { SosContact as EmergencyContact, SosDeliveryResult, SosRecord } from '../shared/sos';

export interface DrillRecord {
  id: string;
  tanggal: string;
  skenario: string;
  durasi: string;
  hasil: 'Selesai' | 'Dibatalkan';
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
  recordedAt?: string;
  /** Stand-in shown before any real position is known; never sent in an SOS. */
  isPlaceholder?: boolean;
  /** `elevasi` is then a low stand-in that must not be shown or sent. */
  elevationUnknown?: boolean;
}

export type DeadManStatus = 'idle' | 'counting' | 'safe' | 'dispatched';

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
