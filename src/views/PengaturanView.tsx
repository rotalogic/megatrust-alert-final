import React, { useState } from 'react';
import { 
  Settings, 
  MapPin, 
  Bell, 
  Volume2, 
  Smartphone, 
  Users, 
  Shield, 
  Save, 
  RotateCcw, 
  Check, 
  Plus, 
  Trash2, 
  Sliders,
  Send,
  Crosshair,
  Clock,
  Radio,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  History,
  Play,
  Square,
  Upload,
  Music,
  Volume1,
  VolumeX,
  KeyRound,
  HelpCircle,
  CheckCircle2,
  Bot
} from 'lucide-react';
import { PushNotificationCard } from '../components/PushNotificationCard';
import { SmsFallbackCard } from '../components/SmsFallbackCard';
import { ResponderSharingCard } from '../components/ResponderSharingCard';
import { AppSettings, EmergencyContact, UserLocation, SosRecord, SeismicNetworkStatus } from '../types';
import { defaultSettings } from '../data/mockData';
import { DEFAULT_CRITERIA, QuakeCriteria } from '../../shared/quake';
import { buildSosMessage, channelFor, formatDuration, formatTimeLeft, formatWib } from '../../shared/sos';
import {
  TELEGRAM_BOTFATHER_USERNAME,
  TELEGRAM_NEWBOT_COMMAND,
  buildTelegramGetUpdatesUrl,
} from '../utils/telegramAutomation';
import { CALLMEBOT_ACTIVATION_NUMBER, CALLMEBOT_ACTIVATION_MESSAGE } from '../utils/whatsappAutomation';
import { sirenPlayer, AlarmToneType } from '../utils/audio';
import { elevationZone, knownElevation } from '../utils/elevation';
import { t } from '../i18n';

interface PengaturanViewProps {
  userLocation: UserLocation;
  onOpenLocationModal: () => void;
  onUseRealGps: () => void;
  contacts: EmergencyContact[];
  contactsState: 'loading' | 'ready' | 'error';
  onUpdateContacts: (contacts: EmergencyContact[]) => Promise<void>;
  telegramBotToken: string;
  onSaveBotToken: (token: string) => Promise<void>;
  criteria: QuakeCriteria;
  onChangeCriteria: (patch: Partial<QuakeCriteria>) => void;
  deadManStatus: 'idle' | 'counting' | 'safe' | 'dispatched';
  deadManSecondsLeft: number;
  deadManDuration: number;
  onChangeDeadManDuration: (seconds: number) => void;
  onStartDeadManCountdown: (seconds?: number) => void;
  onConfirmSafe: () => void;
  onTestDispatchSos: () => void;
  isTestSending: boolean;
  lastDispatch: SosRecord | null;
  sosHistory: SosRecord[];
  autoAlarmEnabled: boolean;
  onToggleAutoAlarm: (enabled: boolean) => void;
  onSimulateIncomingAlert: (source: 'BMKG' | 'USGS') => void;
  networkStatuses?: Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>;
  onSyncRealFeeds?: (sources?: { bmkg: boolean; usgs: boolean; emsc: boolean }) => void;
  isSyncingFeeds?: boolean;
}

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  userLocation,
  onOpenLocationModal,
  onUseRealGps,
  contacts,
  contactsState,
  onUpdateContacts,
  telegramBotToken,
  onSaveBotToken,
  criteria,
  onChangeCriteria,
  deadManStatus,
  deadManSecondsLeft,
  deadManDuration,
  onChangeDeadManDuration,
  onStartDeadManCountdown,
  onConfirmSafe,
  onTestDispatchSos,
  isTestSending,
  lastDispatch,
  sosHistory,
  autoAlarmEnabled,
  onToggleAutoAlarm,
  onSimulateIncomingAlert,
  networkStatuses,
  onSyncRealFeeds,
  isSyncingFeeds = false,
}) => {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRelation, setNewContactRelation] = useState('');
  const [newContactMethod, setNewContactMethod] = useState<'manual' | 'telegram' | 'callmebot'>('telegram');
  const [newContactChatId, setNewContactChatId] = useState('');
  const [newContactApiKey, setNewContactApiKey] = useState('');
  const [showTelegramHelp, setShowTelegramHelp] = useState(false);
  const [tokenDraft, setTokenDraft] = useState(telegramBotToken);
  const [contactError, setContactError] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  React.useEffect(() => setTokenDraft(telegramBotToken), [telegramBotToken]);
  const [draft, setDraft] = useState(criteria);
  React.useEffect(() => setDraft(criteria), [criteria.radiusKm, criteria.minMagnitude]);
  // Saved when the slider is released, not on every step of the drag.
  const commit = (name: keyof QuakeCriteria) => () => {
    if (draft[name] !== criteria[name]) onChangeCriteria({ [name]: draft[name] });
  };
  const [botTokenSaved, setBotTokenSaved] = useState(false);
  const [saveSuccessToast, setSaveSuccessToast] = useState(false);
  const [testNotificationSent, setTestNotificationSent] = useState(false);
  // Alarm Sound & Siren Settings State
  const [activeTone, setActiveTone] = useState<AlarmToneType>(() => sirenPlayer.getTone());
  const [alarmVolume, setAlarmVolume] = useState<number>(() => Math.round(sirenPlayer.getVolume() * 100));
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [customAudioInfo, setCustomAudioInfo] = useState(() => sirenPlayer.getCustomAudioInfo());
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      sirenPlayer.stop();
    };
  }, []);

  const handleToggleTestAudio = (toneToTest?: AlarmToneType) => {
    if (isTestingAudio) {
      sirenPlayer.stop();
      setIsTestingAudio(false);
    } else {
      if (toneToTest) {
        sirenPlayer.setTone(toneToTest);
        setActiveTone(toneToTest);
      }
      setIsTestingAudio(true);
      sirenPlayer.start(12, () => {
        setIsTestingAudio(false);
      });
    }
  };

  const handleSelectTone = (tone: AlarmToneType) => {
    sirenPlayer.setTone(tone);
    setActiveTone(tone);
    if (isTestingAudio) {
      sirenPlayer.stop();
      setIsTestingAudio(false);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setAlarmVolume(newVol);
    sirenPlayer.setVolume(newVol / 100);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|ogg|m4a|aac)$/i)) {
      setUploadError(t('Harap pilih file format audio valid (.mp3, .wav, .ogg, .m4a).'));
      return;
    }

    // Max 10MB to avoid localStorage crash
    if (file.size > 10 * 1024 * 1024) {
      setUploadError(t('Ukuran file audio maksimal 10 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dataUrl = reader.result as string;
        sirenPlayer.setCustomAudio(dataUrl, file.name);
        setActiveTone('custom-file');
        setCustomAudioInfo(sirenPlayer.getCustomAudioInfo());
        setUploadError(null);
        // Play quick 3s confirmation preview
        sirenPlayer.stop();
        setIsTestingAudio(true);
        sirenPlayer.start(4, () => setIsTestingAudio(false));
      } catch (err) {
        setUploadError(t('Gagal memuat file ke penyimpanan lokal.'));
      }
    };
    reader.onerror = () => {
      setUploadError(t('Terjadi kesalahan saat membaca file audio.'));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomAudio = () => {
    sirenPlayer.clearCustomAudio();
    setActiveTone('uploaded-siren');
    setCustomAudioInfo(sirenPlayer.getCustomAudioInfo());
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = () => {
    setSaveSuccessToast(true);
    setTimeout(() => setSaveSuccessToast(false), 3000);
  };

  const handleReset = () => {
    setSettings(defaultSettings);
    onToggleAutoAlarm(true);
    onChangeDeadManDuration(14400);
    onChangeCriteria(DEFAULT_CRITERIA);
    setSaveSuccessToast(true);
    setTimeout(() => setSaveSuccessToast(false), 3000);
  };

  const updateContacts = async (next: EmergencyContact[]) => {
    setContactError(null);
    try {
      await onUpdateContacts(next);
      return true;
    } catch (err) {
      setContactError((err as Error).message);
      return false;
    }
  };

  const handleAddContact = async () => {
    if (!newContactName.trim() || !newContactPhone.trim()) {
      setContactError(t('Isi nama dan nomor telepon kontak.'));
      return;
    }
    const saved = await updateContacts([
      ...contacts,
      {
        id: `c-${Date.now()}`,
        nama: newContactName,
        nomor: newContactPhone,
        hubungan: newContactRelation || 'Keluarga',
        telegramChatId: newContactMethod === 'telegram' ? newContactChatId.trim() || undefined : undefined,
        callMeBotApiKey: newContactMethod === 'callmebot' ? newContactApiKey.trim() || undefined : undefined,
      },
    ]);
    if (!saved) return;
    setNewContactName('');
    setNewContactPhone('');
    setNewContactRelation('');
    setNewContactChatId('');
    setNewContactApiKey('');
    setNewContactMethod('telegram');
    setShowAddContact(false);
  };

  const handleDeleteContact = (id: string) => updateContacts(contacts.filter(c => c.id !== id));

  const handleSaveBotToken = async () => {
    setTokenError(null);
    try {
      await onSaveBotToken(tokenDraft.trim());
      setBotTokenSaved(true);
      setTimeout(() => setBotTokenSaved(false), 2500);
    } catch (err) {
      setTokenError((err as Error).message);
    }
  };

  const handleCheckChatIds = () => {
    if (!tokenDraft.trim()) return;
    window.open(buildTelegramGetUpdatesUrl(tokenDraft.trim()), '_blank', 'noopener,noreferrer');
  };

  const handleTestNotification = () => {
    setTestNotificationSent(true);
    if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);
    setTimeout(() => setTestNotificationSent(false), 4000);
  };

  const sosPreviewText = buildSosMessage({
    location: userLocation,
    trigger: 'timer',
    isTest: deadManDuration <= 60,
    durationSeconds: deadManDuration,
  });
  const testRecord = lastDispatch?.trigger === 'test' ? lastDispatch : null;

  return (
    <div className="space-y-6">
      {/* Save Success Toast */}
      {saveSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white font-bold text-xs px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 animate-in slide-in-from-bottom-5">
          <Check className="w-4 h-4" />
          <span>{t('Pengaturan berhasil disimpan!')}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-panel p-6 rounded-2xl border border-line shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300">
              <Settings className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-black text-white tracking-tight">{t('Pengaturan & Otomatisasi')}</h2>
          </div>
          <p className="text-xs text-slate-300 font-medium">
            {t('Alarm otomatis sumber seismik, pelacakan GPS riil, dan otomasi kontak darurat (Dead Man\'s Switch 4 jam).')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-line text-slate-300 hover:bg-panel-raised font-bold text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Reset')}</span>
          </button>
          <button
            id="btn-save-settings"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-md shadow-red-600/20 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t('Simpan Perubahan')}</span>
          </button>
        </div>
      </div>

      {/* Main Form (2 columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Location, Seismic Networks, Auto-Alarm, Sliders (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card 1: Lokasi Pengguna & Akses GPS Asli */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-400" />
                <h4 className="font-extrabold text-sm text-white">{t('Lokasi Acuan Pantauan')}</h4>
              </div>
              <button
                id="btn-settings-open-location"
                onClick={onOpenLocationModal}
                className="text-xs font-bold text-blue-300 hover:underline cursor-pointer"
              >
                {t('Pilih Lokasi Lain')}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-panel-raised border border-line space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-xs font-black text-white flex items-center gap-2">
                    <span>{t(userLocation.nama)}</span>
                    {userLocation.isRealGps && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[9px] font-black uppercase">
                        {t('Sensor GPS Riil')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 space-y-0.5">
                    <div>
                      {t('Koordinat:')}{' '} <span className="font-mono font-bold text-slate-200">{userLocation.lat.toFixed(5)}°, {userLocation.lng.toFixed(5)}°</span>
                    </div>
                    <div>
                      {t('Elevasi:')}{' '} <span className="font-bold text-white">{knownElevation(userLocation) ?? '?'} {' '}{t('mdpl')}</span>
                      {userLocation.accuracyMeters && t(' • Akurasi GPS: ±{accuracyMeters} m', { accuracyMeters: userLocation.accuracyMeters })}
                    </div>
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 ${
                  elevationZone(userLocation) === 'low'
                    ? 'bg-red-500/20 text-red-200'
                    : elevationZone(userLocation) === 'high'
                    ? 'bg-emerald-500/20 text-emerald-100'
                    : 'bg-ink text-slate-200'
                }`}>
                  {{ low: t('Di bawah 40 mdpl'), high: t('Di atas 40 mdpl'), unknown: t('Elevasi belum diketahui') }[elevationZone(userLocation)]}
                </span>
              </div>

              {/* Quick 1-click real GPS action */}
              <button
                id="btn-settings-activate-gps"
                onClick={onUseRealGps}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-200 border border-blue-400/40 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-blue-300" />
                <span>{userLocation.isRealGps ? t('Perbarui Koordinat GPS Asli Sekarang') : t('Izinkan & Gunakan Lokasi GPS Asli Saya')}</span>
              </button>
            </div>
          </div>

          {/* Card 2: Alarm Otomatis Jejaring Seismik (FEATURE 1) */}
          <div className="bg-panel rounded-2xl border border-red-400/40 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-red-300" />
                <h4 className="font-extrabold text-sm text-white">{t('Perilaku Alarm Otomatis Seismik')}</h4>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-100 text-[10px] font-extrabold">
                {autoAlarmEnabled ? t('Aktif Otomatis') : t('Manual')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('Begitu sistem menerima sinyal peringatan gempa/tsunami dari jejaring resmi (BMKG InaTEWS, USGS, EMSC), sirine evakuasi darurat akan')}{' '} <strong>{t('langsung otomatis berbunyi')}</strong> {' '}{t('tanpa menunggu tindakan pengguna.')}
            </p>

            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-400/40 flex items-center justify-between">
              <div>
                <div className="font-bold text-xs text-white">{t('Respons Otomatis Saat Gempa')}</div>
                <div className="text-[11px] text-slate-300">{t('Membunyikan sirine dan menyalakan timer SOS, selama aplikasi terbuka')}</div>
              </div>
              <input
                id="toggle-auto-alarm-seismic"
                type="checkbox"
                checked={autoAlarmEnabled}
                onChange={(e) => onToggleAutoAlarm(e.target.checked)}
                className="rounded text-red-300 focus:ring-red-500 w-5 h-5 cursor-pointer"
              />
            </div>

            {/* Test buttons for automated incoming alerts */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {t('Uji Pemicu Otomatis Masuk:')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  id="btn-test-bmkg-auto-alarm"
                  onClick={() => onSimulateIncomingAlert('BMKG')}
                  className="p-2.5 rounded-xl bg-panel-raised hover:bg-red-500/10 border border-line hover:border-red-400/50 text-white text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-red-300 animate-pulse" />
                    <span>{t('BMKG M 7.4 (Tsunami)')}</span>
                  </span>
                  <span className="text-[10px] text-red-300 font-extrabold">{t('Uji Alarm')}</span>
                </button>

                <button
                  id="btn-test-usgs-auto-alarm"
                  onClick={() => onSimulateIncomingAlert('USGS')}
                  className="p-2.5 rounded-xl bg-panel-raised hover:bg-blue-500/10 border border-line hover:border-blue-400/50 text-white text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-blue-300" />
                    <span>{t('USGS M 6.9 (Subduksi)')}</span>
                  </span>
                  <span className="text-[10px] text-blue-300 font-extrabold">{t('Uji Alarm')}</span>
                </button>
              </div>
            </div>
          </div>

          <PushNotificationCard userLocation={userLocation} />
          <SmsFallbackCard />
          <ResponderSharingCard />

          {/* Card: Konfigurasi Nada Alarm & Audio Sirine (Audio Pengguna) */}
          <div className="bg-panel rounded-2xl border border-red-400/50 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-red-300" />
                <h4 className="font-extrabold text-sm text-white">{t('Nada Alarm & Sirine Evakuasi')}</h4>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTone === 'uploaded-siren'
                  ? 'bg-red-500/20 text-red-200'
                  : activeTone === 'custom-file'
                  ? 'bg-blue-500/20 text-blue-200'
                  : 'bg-panel-raised text-slate-200'
              }`}>
                {activeTone === 'uploaded-siren'
                  ? t('Sirine Standar')
                  : activeTone === 'custom-file'
                  ? t('Audio Kustom')
                  : t('Preset Sistem')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('Pilih nada suara yang dibunyikan seketika peringatan bahaya gempa megathrust atau tsunami terdeteksi. Nada standar memakai')}{' '} <strong>{t('rekaman sirine tsunami')}</strong>.
            </p>

            {/* List of available tones */}
            <div className="space-y-2.5">
              {/* Option 1: Audio Pengguna (Default Uploaded Siren) */}
              <div
                onClick={() => handleSelectTone('uploaded-siren')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                  activeTone === 'uploaded-siren'
                    ? 'bg-red-500/10 border-red-400 ring-1 ring-red-400'
                    : 'bg-panel-raised border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    activeTone === 'uploaded-siren' ? 'border-red-600 bg-red-600' : 'border-line bg-panel'
                  }`}>
                    {activeTone === 'uploaded-siren' && <div className="w-1.5 h-1.5 rounded-full bg-panel" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-xs text-white">{t('Sirine Tsunami')}</span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-red-600 text-white font-extrabold uppercase">
                        {t('Standar')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {t('Rekaman bawaan aplikasi, diputar berulang selama alarm aktif')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleTestAudio('uploaded-siren');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isTestingAudio && activeTone === 'uploaded-siren'
                      ? 'bg-red-600 text-white'
                      : 'bg-panel hover:bg-ink text-white border border-line'
                  }`}
                >
                  {isTestingAudio && activeTone === 'uploaded-siren' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>{t('Stop')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t('Tes')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Option 2: BMKG InaTEWS Alert Tone */}
              <div
                onClick={() => handleSelectTone('bmkg-inatews')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                  activeTone === 'bmkg-inatews'
                    ? 'bg-red-500/10 border-red-400 ring-1 ring-red-400'
                    : 'bg-panel-raised border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    activeTone === 'bmkg-inatews' ? 'border-red-600 bg-red-600' : 'border-line bg-panel'
                  }`}>
                    {activeTone === 'bmkg-inatews' && <div className="w-1.5 h-1.5 rounded-full bg-panel" />}
                  </div>
                  <div>
                    <span className="font-black text-xs text-white">{t('Peringatan Siaga BMKG InaTEWS')}</span>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {t('Pulsing tone sirine evakuasi dini otoritas penanggulangan bencana')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleTestAudio('bmkg-inatews');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isTestingAudio && activeTone === 'bmkg-inatews'
                      ? 'bg-red-600 text-white'
                      : 'bg-panel hover:bg-ink text-white border border-line'
                  }`}
                >
                  {isTestingAudio && activeTone === 'bmkg-inatews' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>{t('Stop')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t('Tes')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Option 3: EAS Emergency Broadcast Tone */}
              <div
                onClick={() => handleSelectTone('eas-warning')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                  activeTone === 'eas-warning'
                    ? 'bg-red-500/10 border-red-400 ring-1 ring-red-400'
                    : 'bg-panel-raised border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    activeTone === 'eas-warning' ? 'border-red-600 bg-red-600' : 'border-line bg-panel'
                  }`}>
                    {activeTone === 'eas-warning' && <div className="w-1.5 h-1.5 rounded-full bg-panel" />}
                  </div>
                  <div>
                    <span className="font-black text-xs text-white">{t('EAS Broadcast Emergency Tone')}</span>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {t('Kombinasi nada ganda 853 Hz & 960 Hz standar peringatan darurat')}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleTestAudio('eas-warning');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isTestingAudio && activeTone === 'eas-warning'
                      ? 'bg-red-600 text-white'
                      : 'bg-panel hover:bg-ink text-white border border-line'
                  }`}
                >
                  {isTestingAudio && activeTone === 'eas-warning' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>{t('Stop')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t('Tes')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Option 4: Custom Audio File Upload */}
              <div
                onClick={() => {
                  if (customAudioInfo.hasCustom) {
                    handleSelectTone('custom-file');
                  } else {
                    fileInputRef.current?.click();
                  }
                }}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  activeTone === 'custom-file'
                    ? 'bg-blue-500/10 border-blue-400 ring-1 ring-blue-400'
                    : 'bg-panel-raised border-line hover:bg-panel-raised'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      activeTone === 'custom-file' ? 'border-blue-600 bg-blue-600' : 'border-line bg-panel'
                    }`}>
                      {activeTone === 'custom-file' && <div className="w-1.5 h-1.5 rounded-full bg-panel" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs text-white">{t('Unggah File Audio Kustom')}</span>
                        {customAudioInfo.hasCustom && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-blue-600 text-white font-extrabold">
                            {t('File Terpasang')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        {customAudioInfo.hasCustom
                          ? t('Menggunakan file: {v}', { v: customAudioInfo.fileName || t('Audio Pribadi') })
                          : t('Pilih atau ganti file MP3, WAV, AAC dari komputer atau ponsel Anda')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {customAudioInfo.hasCustom && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleTestAudio('custom-file');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isTestingAudio && activeTone === 'custom-file'
                            ? 'bg-blue-600 text-white'
                            : 'bg-panel hover:bg-ink text-white border border-line'
                        }`}
                      >
                        {isTestingAudio && activeTone === 'custom-file' ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>{t('Stop')}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>{t('Tes')}</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-ink hover:bg-line text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{customAudioInfo.hasCustom ? t('Ganti File') : t('Pilih File')}</span>
                    </button>
                  </div>
                </div>

                {customAudioInfo.hasCustom && (
                  <div className="mt-2.5 pt-2 border-t border-line flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-mono">
                      {t('File: {fileName}', { fileName: customAudioInfo.fileName })}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveCustomAudio();
                      }}
                      className="text-red-300 font-bold hover:underline cursor-pointer"
                    >
                      {t('Hapus & Kembalikan ke Audio Default')}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
              onChange={handleFileUpload}
              className="hidden"
            />

            {uploadError && (
              <div className="p-3 bg-red-500/10 border border-red-400/40 text-red-200 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Volume Control */}
            <div className="p-4 rounded-2xl bg-panel-raised border border-line space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {alarmVolume === 0 ? (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  ) : alarmVolume < 50 ? (
                    <Volume1 className="w-4 h-4 text-blue-300" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-red-300" />
                  )}
                  <span className="font-bold text-white">{t('Kekuatan Volume Alarm')}</span>
                </div>
                <span className="font-mono font-black text-white bg-panel px-2.5 py-0.5 rounded-lg border border-line text-xs">
                  {alarmVolume}%
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                value={alarmVolume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-full accent-red-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                <span>{t('0% (Hening)')}</span>
                <span>{t('50% (Sedang)')}</span>
                <span>{t('100% (Maksimal Nyaring)')}</span>
              </div>
            </div>

            {/* Quick Play/Stop Action Bar */}
            <div className="pt-1">
              <button
                type="button"
                id="btn-master-test-alarm"
                onClick={() => handleToggleTestAudio(activeTone)}
                className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                  isTestingAudio
                    ? 'bg-amber-700 hover:bg-amber-800 text-white shadow-amber-500/20 animate-pulse'
                    : 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/20'
                }`}
              >
                {isTestingAudio ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>{t('Hentikan Pratinjau Suara Alarm')}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t('Uji Dengarkan Suara Alarm Aktif (12 Detik)')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Card 3: Sumber Data Seismik Aktif */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-sm text-white">{t('Jejaring Sumber Seismik Aktif')}</h4>
              {onSyncRealFeeds && (
                <button
                  type="button"
                  onClick={() => onSyncRealFeeds({ bmkg: settings.sumberBmkg, usgs: settings.sumberUsgs, emsc: settings.sumberEmsc })}
                  disabled={isSyncingFeeds}
                  className="text-xs font-bold text-red-300 hover:text-red-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Radio className={`w-3.5 h-3.5 ${isSyncingFeeds ? 'animate-spin' : ''}`} />
                  <span>{isSyncingFeeds ? 'Menyinkronkan...' : t('Uji Koneksi Seismik')}</span>
                </button>
              )}
            </div>
            <div className="space-y-2">
              <label className="flex items-center justify-between p-3 rounded-2xl border border-line bg-panel-raised cursor-pointer text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{t('BMKG InaTEWS (Indonesia)')}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-100">
                      {networkStatuses?.BMKG?.latencyMs ? `${networkStatuses.BMKG.latencyMs}ms` : t('Aktif')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">{t('Pusat resmi peringatan dini tsunami Nusantara (Prioritas Utama)')}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sumberBmkg}
                  onChange={(e) => {
                    const updated = { ...settings, sumberBmkg: e.target.checked };
                    setSettings(updated);
                    if (onSyncRealFeeds) onSyncRealFeeds({ bmkg: e.target.checked, usgs: settings.sumberUsgs, emsc: settings.sumberEmsc });
                  }}
                  className="rounded text-blue-300 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-2xl border border-line bg-panel-raised cursor-pointer text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{t('USGS Earthquake Hazards (AS)')}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-100">
                      {networkStatuses?.USGS?.latencyMs ? `${networkStatuses.USGS.latencyMs}ms` : t('Aktif')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">{t('Validasi silang magnitudo seismograf global')}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sumberUsgs}
                  onChange={(e) => {
                    const updated = { ...settings, sumberUsgs: e.target.checked };
                    setSettings(updated);
                    if (onSyncRealFeeds) onSyncRealFeeds({ bmkg: settings.sumberBmkg, usgs: e.target.checked, emsc: settings.sumberEmsc });
                  }}
                  className="rounded text-blue-300 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-2xl border border-line bg-panel-raised cursor-pointer text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{t('EMSC (Eropa-Mediterania)')}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-100">
                      {networkStatuses?.EMSC?.latencyMs ? `${networkStatuses.EMSC.latencyMs}ms` : t('Aktif')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">{t('Jaringan pelaporan gempa real-time internasional')}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sumberEmsc}
                  onChange={(e) => {
                    const updated = { ...settings, sumberEmsc: e.target.checked };
                    setSettings(updated);
                    if (onSyncRealFeeds) onSyncRealFeeds({ bmkg: settings.sumberBmkg, usgs: settings.sumberUsgs, emsc: e.target.checked });
                  }}
                  className="rounded text-blue-300 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Card 4: Parameter Filter Radius & Magnitudo */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-slate-300" />
              <h4 className="font-extrabold text-sm text-white">{t('Ambang Pemicu Otomatis')}</h4>
            </div>

            {/* Radius Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">{t('Radius Peringatan Maksimal')}</span>
                <span className="font-black text-blue-300 px-2.5 py-0.5 bg-blue-500/10 rounded-lg">
                  {draft.radiusKm} km
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="800"
                step="25"
                aria-label={t('Radius pemicu dalam kilometer')}
                value={draft.radiusKm}
                onChange={(e) => setDraft({ ...draft, radiusKm: Number(e.target.value) })}
                onPointerUp={commit('radiusKm')}
                onKeyUp={commit('radiusKm')}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                <span>{t('50 km (Lokal)')}</span>
                <span>{t('400 km')}</span>
                <span>{t('800 km (Regional)')}</span>
              </div>
            </div>

            {/* Min Magnitude Slider */}
            <div className="space-y-2 pt-2 border-t border-line">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">{t('Ambang Batas Magnitudo Minimal')}</span>
                <span className="font-black text-red-300 px-2.5 py-0.5 bg-red-500/10 rounded-lg">
                  M {draft.minMagnitude.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="5.0"
                max="8.0"
                step="0.1"
                aria-label={t('Magnitudo minimal pemicu')}
                value={draft.minMagnitude}
                onChange={(e) => setDraft({ ...draft, minMagnitude: Number(e.target.value) })}
                onPointerUp={commit('minMagnitude')}
                onKeyUp={commit('minMagnitude')}
                className="w-full accent-red-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                <span>{t('M 5.0 (Ringan)')}</span>
                <span>{t('M 6.5 (Signifikan)')}</span>
                <span>{t('M 8.0 (Megathrust)')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Dead Man's Switch 4-Hour Automation & Contacts (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 5: OTOMATISASI SOS & DEAD MAN'S SWITCH (FEATURE 3) */}
          <div className="bg-panel rounded-2xl border-2 border-amber-400/50 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-300" />
                <h4 className="font-extrabold text-sm text-white">
                  {t('Otomatisasi SOS (Dead Man\'s Switch)')}
                </h4>
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                deadManStatus === 'counting'
                  ? 'bg-red-500/20 text-red-200 animate-pulse'
                  : deadManStatus === 'safe'
                  ? 'bg-emerald-500/20 text-emerald-100'
                  : 'bg-amber-500/20 text-amber-100'
              }`}>
                {deadManStatus === 'counting' ? `⏱️ ${formatTimeLeft(deadManSecondsLeft)}` : deadManStatus === 'safe' ? t('Aman') : t('Siaga')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('Jika dalam')}{' '} <strong>{formatDuration(deadManDuration)}</strong> {' '}{t('setelah timer diaktifkan pengguna')}{' '} <strong>{t('tidak menekan tombol "Saya Aman"')}</strong>{t(', server mengirim lokasi Anda ke kontak yang tersambung Telegram atau WhatsApp otomatis.')}
            </p>

            {/* Duration Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-200">{t('Durasi Batas Waktu Konfirmasi:')}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs font-bold">
                {[
                  { label: t('4 Jam'), secs: 14400, desc: t('Standar Bencana') },
                  { label: t('2 Jam'), secs: 7200, desc: t('Cepat') },
                  { label: t('1 Jam'), secs: 3600, desc: t('Kritis') },
                  { label: t('30 Detik'), secs: 30, desc: t('Mode Uji Cepat') },
                ].map((item) => (
                  <button
                    key={item.secs}
                    onClick={() => onChangeDeadManDuration(item.secs)}
                    className={`py-2 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                      deadManDuration === item.secs
                        ? 'bg-amber-700 text-white border-amber-500 shadow-xs'
                        : 'bg-panel-raised hover:bg-panel-raised text-slate-200 border-line'
                    }`}
                  >
                    <div className="font-extrabold">{item.label}</div>
                    <div className="text-[9px] opacity-80">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Message Preview */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-200">{t('Pratinjau Pesan SOS Otomatis:')}</div>
              <div className="p-3 bg-ink text-slate-100 rounded-xl text-[10px] font-mono whitespace-pre-wrap leading-tight max-h-36 overflow-y-auto border border-slate-800">
                {sosPreviewText}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                id="btn-settings-test-sos-now"
                onClick={onTestDispatchSos}
                disabled={isTestSending}
                className="min-h-11 disabled:opacity-60 flex-1 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isTestSending ? t('Mengirim uji coba...') : t('Kirim Pesan Uji Coba')}</span>
              </button>

              {deadManStatus === 'counting' ? (
                <button
                  id="btn-settings-safe-confirm"
                  onClick={onConfirmSafe}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t('Tekan "Saya Aman"')}</span>
                </button>
              ) : (
                <button
                  id="btn-settings-start-timer"
                  onClick={() => onStartDeadManCountdown(deadManDuration)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t('Mulai Countdown')}</span>
                </button>
              )}
            </div>
            {testRecord && (
              <ul role="status" className="space-y-1 rounded-xl border border-line bg-panel-raised p-3 text-[11px]">
                <li className="font-extrabold text-white">{t('Hasil uji coba: {status}', { status: testRecord.status })}</li>
                {testRecord.results.map((r) => (
                  <li key={r.contactId} className={r.berhasil ? 'text-emerald-100' : 'text-amber-100'}>
                    {r.kontak}: {r.keterangan}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Card 5b: Bot Token Telegram (satu untuk seluruh aplikasi) */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-slate-300" />
                <h4 className="font-extrabold text-sm text-white">{t('Bot Token Telegram')}</h4>
              </div>
              <button
                onClick={() => setShowTelegramHelp(!showTelegramHelp)}
                className="p-1.5 rounded-xl bg-panel-raised hover:bg-ink text-slate-300 cursor-pointer"
                title={t('Cara buat bot Telegram')}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              {t('Satu bot berlaku untuk semua kontak darurat. Buat sekali lewat {TELEGRAM_BOTFATHER_USERNAME}, lalu tempel token di sini.', { TELEGRAM_BOTFATHER_USERNAME })}
            </p>

            {showTelegramHelp && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 space-y-2 text-[11px] text-emerald-100 leading-relaxed">
                <p className="font-extrabold text-xs text-emerald-100">{t('Cara Buat Bot Telegram (Gratis, Resmi)')}</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    {t('Buka Telegram, cari')}{' '} <strong className="font-mono">{TELEGRAM_BOTFATHER_USERNAME}</strong>{t(', kirim perintah')}{' '} <strong className="font-mono">{TELEGRAM_NEWBOT_COMMAND}</strong> {' '}{t('lalu ikuti instruksinya (beri nama & username bot).')}
                  </li>
                  <li>{t('BotFather akan membalas dengan Bot Token. Salin dan tempel di kolom di bawah, lalu klik Simpan.')}</li>
                  <li>{t('Minta tiap kontak keluarga membuka bot yang baru dibuat, lalu tekan Start (kirim pesan apa saja).')}</li>
                  <li>{t('Klik "Cek Chat ID Terbaru" untuk membuka daftar update bot di tab baru, lalu salin')}{' '} <span className="font-mono">{t('chat.id')}</span> {' '}{t('milik masing-masing kontak ke form Tambah Kontak.')}</li>
                </ol>
                <p className="text-emerald-200">
                  {t('Tidak mau pakai Telegram? Pilih metode "WhatsApp" saat menambah kontak (pakai CallMeBot, aktivasi per nomor). Tanpa keduanya, kontak hanya mendapat pesan jika ada yang menekan tombol WhatsApp di layar SOS.')}
                </p>
              </div>
            )}

            <div className="relative">
              <Bot className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t('Bot Token dari BotFather (mis. 123456:ABC-...)')}
                aria-label={t('Bot Token Telegram')}
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                className="w-full p-2 pl-8 bg-panel rounded-lg border border-line text-xs font-semibold font-mono"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSaveBotToken}
                className="flex-1 py-2 rounded-xl bg-ink hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
              >
                {botTokenSaved ? 'Tersimpan!' : t('Simpan Token')}
              </button>
              <button
                onClick={handleCheckChatIds}
                disabled={!tokenDraft.trim()}
                className="flex-1 py-2 rounded-xl bg-panel-raised hover:bg-ink disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-bold text-xs cursor-pointer"
              >
                {t('Cek Chat ID Terbaru')}
              </button>
            </div>
            {tokenError && <p role="alert" className="text-xs font-bold text-red-200">{tokenError}</p>}
          </div>

          {/* Card 6: Kontak Darurat Keluarga Penerima */}
          <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-300" />
                <h4 className="font-extrabold text-sm text-white">{t('Kontak Penerima SOS Otomatis')}</h4>
              </div>
              <button
                id="btn-toggle-add-contact"
                onClick={() => setShowAddContact(!showAddContact)}
                className="px-2.5 py-1 rounded-xl bg-panel-raised hover:bg-ink text-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Tambah')}</span>
              </button>
            </div>

            {showAddContact && (
              <div className="p-3.5 rounded-2xl bg-panel-raised border border-line space-y-2">
                <input
                  type="text"
                  placeholder={t('Nama Lengkap / Kerabat')}
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  className="w-full p-2 bg-panel rounded-lg border border-line text-xs font-semibold"
                />
                <input
                  type="tel"
                  placeholder={t('Nomor Telepon / WhatsApp (08...)')}
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  className="w-full p-2 bg-panel rounded-lg border border-line text-xs font-semibold"
                />
                <input
                  type="text"
                  placeholder={t('Hubungan (Istri, Anak, Ayah, BPBD)')}
                  value={newContactRelation}
                  onChange={(e) => setNewContactRelation(e.target.value)}
                  className="w-full p-2 bg-panel rounded-lg border border-line text-xs font-semibold"
                />

                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wide">
                    {t('Metode Pengiriman Otomatis')}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                    {[
                      { id: 'telegram' as const, label: t('Telegram') },
                      { id: 'callmebot' as const, label: t('WhatsApp') },
                      { id: 'manual' as const, label: t('Manual') },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewContactMethod(opt.id)}
                        className={`py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                          newContactMethod === opt.id
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-panel hover:bg-panel-raised text-slate-300 border-line'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {newContactMethod === 'telegram' && (
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={t('Chat ID Telegram (dari Cek Chat ID Terbaru di atas)')}
                      value={newContactChatId}
                      onChange={(e) => setNewContactChatId(e.target.value)}
                      className="w-full p-2 pl-8 bg-panel rounded-lg border border-line text-xs font-semibold"
                    />
                  </div>
                )}

                {newContactMethod === 'callmebot' && (
                  <>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder={t('API Key CallMeBot')}
                        value={newContactApiKey}
                        onChange={(e) => setNewContactApiKey(e.target.value)}
                        className="w-full p-2 pl-8 bg-panel rounded-lg border border-line text-xs font-semibold"
                      />
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      {t('Dari HP kontak ini: simpan nomor')}{' '} <strong className="font-mono">{CALLMEBOT_ACTIVATION_NUMBER}</strong>{t(', kirim pesan persis')}{' '} <strong className="font-mono">"{CALLMEBOT_ACTIVATION_MESSAGE}"</strong> {' '}{t('lewat WhatsApp, lalu tempel API key balasannya di sini.')}
                    </p>
                  </>
                )}

                {newContactMethod === 'manual' && (
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    {t('Kontak ini tidak menerima apa pun secara otomatis. Layar SOS menampilkan tombol WhatsApp yang harus ditekan seseorang.')}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setShowAddContact(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300"
                  >
                    {t('Batal')}
                  </button>
                  <button
                    onClick={handleAddContact}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                  >
                    {t('Simpan Kontak')}
                  </button>
                </div>
              </div>
            )}

            {contactError && <p role="alert" className="text-xs font-bold text-red-200">{contactError}</p>}

            <div className="space-y-2">
              {contacts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line p-4 text-xs text-slate-300">
                  {contactsState === 'loading'
                    ? t('Memuat kontak...')
                    : contactsState === 'error'
                    ? t('Kontak belum bisa dimuat dari server.')
                    : t('Belum ada kontak. Tambahkan minimal satu kontak Telegram atau WhatsApp otomatis.')}
                </p>
              )}
              {contacts.map((c) => {
                const channel = channelFor(c, telegramBotToken);
                const hasilKontak = lastDispatch?.results.find((r) => r.contactId === c.id);
                return (
                  <div key={c.id} className="p-3 rounded-2xl border border-line bg-panel-raised flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                        <span>{c.nama}</span>
                        {c.isPrimary && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-blue-500/20 text-blue-200 font-extrabold">
                            {t('Utama (WA)')}
                          </span>
                        )}
                        {channel === 'telegram-otomatis' ? (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-200 font-extrabold flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> {' '}{t('Otomatis (Telegram)')}
                          </span>
                        ) : channel === 'callmebot-otomatis' ? (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-200 font-extrabold flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> {' '}{t('Otomatis (WhatsApp)')}
                          </span>
                        ) : (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-200 font-extrabold">
                            {t('Mode Manual')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300">{c.nomor} • {c.hubungan}</div>
                      {hasilKontak && (
                        <div className={`text-[10px] mt-0.5 font-semibold ${hasilKontak.berhasil ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {t('Pengiriman terakhir: {keterangan}', { keterangan: hasilKontak.keterangan })}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteContact(c.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-ink cursor-pointer shrink-0"
                      title={t('Hapus kontak')}
                      aria-label={t('Hapus kontak {nama}', { nama: c.nama })}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {sosHistory.length > 0 && (
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-300" />
                <h4 className="font-extrabold text-sm text-white">{t('Riwayat Pengiriman SOS')}</h4>
              </div>
              <div className="space-y-2">
                {sosHistory.slice(0, 3).map((log) => (
                  <div key={log.id} className="p-3 rounded-2xl border border-line bg-panel-raised text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">{formatWib(new Date(log.createdAt))}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-extrabold ${
                        log.status === 'Terkirim Otomatis'
                          ? 'bg-emerald-500/20 text-emerald-100'
                          : log.status === 'Gagal Terkirim'
                          ? 'bg-red-500/20 text-red-100'
                          : 'bg-amber-500/20 text-amber-100'
                      }`}>
                        {log.isTest ? t('Uji coba: {status}', { status: t(log.status) }) : t(log.status)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300">{log.location?.nama ?? t('Lokasi belum terbaca')}</div>
                    <ul className="space-y-0.5 pt-1 border-t border-line">
                      {log.results.map((r) => (
                        <li key={r.contactId} className="flex items-start gap-1.5 text-[11px] text-slate-200">
                          {r.berhasil ? (
                            <CheckCircle2 className="w-3 h-3 mt-0.5 text-emerald-200 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 mt-0.5 text-amber-200 shrink-0" />
                          )}
                          <span><span className="font-semibold">{r.kontak}</span>: {r.keterangan}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
