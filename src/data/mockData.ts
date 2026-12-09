import { SafePoint, TurnInstruction, DrillRecord, UserLocation, AppSettings } from '../types';

export const initialUserLocation: UserLocation = {
  nama: 'Lokasi belum terbaca',
  lat: -6.2088,
  lng: 106.8456,
  elevasi: 12,
  isRisky: true,
  isRealGps: false,
  isPlaceholder: true,
};

export const safePointsList: SafePoint[] = [
  {
    id: 'sp-1',
    nama: 'Bukit Malimbu',
    elevasi: 52,
    jarakKm: 2.4,
    waktuMenit: 12,
    tipe: 'bukit',
    alamat: 'Jl. Raya Malimbu, Senggigi Barat, Lombok',
    lat: -8.475,
    lng: 116.031,
  },
  {
    id: 'sp-2',
    nama: 'SDN 1 Senggigi',
    elevasi: 45,
    jarakKm: 1.8,
    waktuMenit: 9,
    tipe: 'sekolah',
    alamat: 'Jl. Pariwisata No. 14, Senggigi',
    lat: -8.489,
    lng: 116.042,
  },
  {
    id: 'sp-3',
    nama: 'Masjid Batu Layar',
    elevasi: 48,
    jarakKm: 3.1,
    waktuMenit: 15,
    tipe: 'masjid',
    alamat: 'Jl. Raya Batu Layar, Lombok Barat',
    lat: -8.512,
    lng: 116.055,
  },
  {
    id: 'sp-4',
    nama: 'Puncak Bukit Loco',
    elevasi: 65,
    jarakKm: 1.2,
    waktuMenit: 8,
    tipe: 'bukit',
    alamat: 'Jl. Bukit Loco Highland, Senggigi',
    lat: -8.491,
    lng: 116.044,
  }
];

export const turnInstructions: TurnInstruction[] = [
  {
    step: 1,
    judul: 'Mulai dari lokasi Anda',
    jarak: '0 m',
    deskripsi: 'Menghadap ke arah timur laut di Pantai Senggigi.',
    iconType: 'start',
  },
  {
    step: 2,
    judul: 'Ikuti Jl. Raya Senggigi',
    jarak: '600 m',
    deskripsi: 'Berjalan cepat ke arah utara mengikuti jalur evakuasi bertanda hijau.',
    iconType: 'straight',
  },
  {
    step: 3,
    judul: 'Belok kanan ke Jl. Bukit Loco',
    jarak: '1,2 km',
    deskripsi: 'Belok ke arah jalan perbukitan menanjak, hindari jembatan sempit.',
    iconType: 'right',
  },
  {
    step: 4,
    judul: 'Terus menanjak mengikuti rambu',
    jarak: '1,8 km',
    deskripsi: 'Ketinggian mulai melewati 40 mdpl. Tetap bergerak stabil ke titik tertinggi.',
    iconType: 'climb',
  },
  {
    step: 5,
    judul: 'Tiba di titik aman (Bukit Malimbu)',
    jarak: '2,4 km',
    deskripsi: 'Ketinggian mencapai 52 mdpl. Lapangan terbuka aman dari terjangan tsunami.',
    iconType: 'destination',
  },
];

export const initialDrillHistory: DrillRecord[] = [
  { id: 'drill-1', tanggal: '05 Jan 2025 - 10:15 WIB', skenario: 'Gempa + Potensi Tsunami (M 7.4)', durasi: '45 detik', hasil: 'Berhasil' },
  { id: 'drill-2', tanggal: '28 Des 2024 - 15:30 WIB', skenario: 'Latihan Komunitas Sekolah Mandiri', durasi: '1 menit 20 detik', hasil: 'Berhasil' },
  { id: 'drill-3', tanggal: '14 Des 2024 - 09:00 WIB', skenario: 'Gempa Dangkal Daratan (M 6.2)', durasi: '30 detik', hasil: 'Berhasil' },
];

export const defaultSettings: AppSettings = {
  radiusKm: 200,
  minMagnitude: 6.5,
  sumberBmkg: true,
  sumberUsgs: true,
  sumberEmsc: true,
  notifPush: true,
  suaraAlarm: true,
  nadaAlarm: 'uploaded-siren',
  volumeAlarm: 90,
  customAlarmName: 'Sirine Evakuasi Tsunami (Audio Pengguna)',
  getar: true,
  notifEmail: false,
  notifNtfy: true,
  modeGelap: 'terang',
  bahasa: 'Bahasa Indonesia',
  alarmOtomatisSeismik: true,
  deadManSwitchEnabled: true,
  deadManSwitchDurationSeconds: 14400, // 4 jam
  autoGpsTracking: false,
};
