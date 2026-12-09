import { UserLocation, AppSettings } from '../types';

export const initialUserLocation: UserLocation = {
  nama: 'Lokasi belum terbaca',
  lat: -6.2088,
  lng: 106.8456,
  elevasi: 12,
  isRisky: true,
  isRealGps: false,
  isPlaceholder: true,
};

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
