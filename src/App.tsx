import React, { useState, useEffect, useMemo, useRef } from 'react';
import { NavTab, UserLocation, Earthquake, SafePoint } from './types';
import { initialUserLocation } from './data/mockData';
import { sirenPlayer } from './utils/audio';
import { seismicNetworkMonitor } from './utils/seismicMonitor';
import { getCachedSeismicFeed, relativeToNow, LiveSeismicFeedResult } from './utils/realSeismicFeed';
import { useAccountSettings } from './hooks/useAccountSettings';
import { useSosTimer } from './hooks/useSosTimer';
import { distanceKm, findTriggerQuakes, isSameEvent, pickHeadline, tsunamiStatement, QuakeMatch } from '../shared/quake';
import { getRealDeviceLocation } from './utils/geolocation';
import { getSafePointsForLocation, preferredSafePoint } from './utils/routeService';
import { useHigherGround } from './hooks/useHigherGround';
import { useSession, signOut } from './utils/authClient';
import { SeismicNetworkStatus } from './types';
import { Loader2 } from 'lucide-react';

import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AlarmSimulationModal } from './components/AlarmSimulationModal';
import { NotificationModal } from './components/NotificationModal';
import { LocationModal } from './components/LocationModal';
import { SafetyCheckinBanner } from './components/SafetyCheckinBanner';

import { AuthView } from './views/AuthView';
import { OfflineBanner } from './components/OfflineBanner';
import { ResponderView } from './views/ResponderView';
import { api } from './utils/api';
import { clearCachedSession, dropPushSubscription } from './utils/serviceWorker';
import { BerandaView } from './views/BerandaView';
import { PetaView } from './views/PetaView';
import { RiwayatView } from './views/RiwayatView';
import { PanduanView } from './views/PanduanView';
import { LatihanView } from './views/LatihanView';
import { PengaturanView } from './views/PengaturanView';
import { StatusSistemView } from './views/StatusSistemView';
import { t, useLang } from './i18n';

const notSynced = (source: SeismicNetworkStatus['source']): SeismicNetworkStatus => ({
  source,
  nama: source,
  online: false,
  latencyMs: 0,
  lastSynced: '',
  eventCount: 0,
});

const withCurrentAge = (quake: Earthquake): Earthquake =>
  quake.isoDate ? { ...quake, waktuRelatif: relativeToNow(quake.isoDate) } : quake;

type SessionUser = { id: string; name: string; email: string };

function AuthenticatedApp({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  // Subscribing here re-renders every screen when the language changes; `lang` also refreshes text derived in memos.
  const [lang] = useLang();
  const [currentTab, setCurrentTab] = useState<NavTab>('beranda');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Only the server decides this; the dashboard it unlocks checks the role again on every request.
  const [isResponder, setIsResponder] = useState(false);
  useEffect(() => {
    api<{ isResponder: boolean }>('/responder/me')
      .then((data) => setIsResponder(data.isResponder))
      .catch(() => setIsResponder(false));
  }, []);

  // Modals state
  const [isAlarmModalOpen, setIsAlarmModalOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  // App core data state
  // The last position is the starting point, so the first screen is not a placeholder.
  const [userLocation, setUserLocation] = useState<UserLocation>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('megatrust_user_location') ?? 'null');
      if (saved && typeof saved.lat === 'number' && typeof saved.lng === 'number') return saved as UserLocation;
    } catch {
      // unreadable saved position: start from the placeholder
    }
    return initialUserLocation;
  });

  /** A place picked by hand is remembered and is not replaced by the next automatic GPS read. */
  const chooseLocation = (location: UserLocation) => {
    const chosen = location.isRealGps ? location : { ...location, isManual: true };
    setUserLocation(chosen);
    try {
      localStorage.setItem('megatrust_user_location', JSON.stringify(chosen));
    } catch {
      // the choice then lasts only until reload
    }
  };
  // Set by the user or an alarm; otherwise the latest report from the feed is shown.
  const [pickedEarthquake, setPickedEarthquake] = useState<Earthquake | null>(null);

  // Dynamically calculate safe points tailored to the user's map location
  const officialSafePoints = useMemo(() => {
    return getSafePointsForLocation(userLocation);
  }, [userLocation]);
  // Estimated from terrain heights, so a place with no official point still gets a direction to climb.
  const { points: estimatedSafePoints, status: higherGroundStatus } = useHigherGround(userLocation);
  const currentSafePoints = useMemo(
    () => [...officialSafePoints, ...estimatedSafePoints],
    [officialSafePoints, estimatedSafePoints],
  );

  const [pickedSafePointId, setPickedSafePointId] = useState('');
  const activeSafePoint: SafePoint | undefined =
    currentSafePoints.find((sp) => sp.id === pickedSafePointId) ?? preferredSafePoint(currentSafePoints);

  // Real-Time Active Seismic Network Feeds (BMKG, USGS, EMSC)
  const [feedQuakes, setFeedQuakes] = useState<Earthquake[]>(() => getCachedSeismicFeed()?.earthquakes ?? []);
  // Cached statuses are not reused: a source is only "online" once this session reaches it.
  const [networkStatuses, setNetworkStatuses] = useState<Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>>({
    BMKG: notSynced('BMKG'),
    USGS: notSynced('USGS'),
    EMSC: notSynced('EMSC'),
  });
  const [isSyncingFeeds, setIsSyncingFeeds] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState('');

  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => clearInterval(tick);
  }, []);
  const earthquakes = useMemo(() => feedQuakes.map(withCurrentAge), [feedQuakes, minute, lang]);
  const activeEarthquake = useMemo(
    () => (pickedEarthquake ? withCurrentAge(pickedEarthquake) : pickHeadline(earthquakes, Date.now())),
    [pickedEarthquake, earthquakes]
  );

  const applyFeed = (feed: LiveSeismicFeedResult) => {
    if (feed.earthquakes.length > 0) setFeedQuakes(feed.earthquakes);
    setNetworkStatuses(feed.statuses);
    if (Object.values(feed.statuses).some((s) => s.online)) setLastSyncedTime(feed.lastSyncedTimestamp);
  };

  // Manual & automatic sync handler for real seismic feeds
  const handleSyncRealFeeds = async (sources?: { bmkg: boolean; usgs: boolean; emsc: boolean }) => {
    setIsSyncingFeeds(true);
    try {
      applyFeed(await seismicNetworkMonitor.syncWithRealFeeds(sources, userLocation));
    } catch (err) {
      console.warn('Real seismic sync warning:', err);
    } finally {
      setIsSyncingFeeds(false);
    }
  };

  // Feature 1: Automatic Seismic Alarm Configuration
  const [autoAlarmEnabled, setAutoAlarmEnabled] = useState<boolean>(true);

  const account = useAccountSettings();
  const { contacts, telegramBotToken } = account.settings;
  const sos = useSosTimer(user.id, userLocation, contacts, telegramBotToken);
  const { radiusKm, minMagnitude } = account.settings;
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const preferredDuration = account.settings.durationSeconds;
  const deadManDuration = sos.status === 'counting' ? sos.durationSeconds : selectedDuration ?? preferredDuration;

  // Real-Time Seismic Feed Subscription & Live Polling
  useEffect(() => {
    // Start background polling with user coordinates
    seismicNetworkMonitor.startLivePolling(userLocation);

    // Subscribe to feed updates
    const unsubscribeFeed = seismicNetworkMonitor.subscribeFeed(applyFeed);

    return () => {
      unsubscribeFeed();
    };
  }, [userLocation]);

  // Drills follow the picked duration, so the 30-second option can rehearse the whole chain.
  const drillDuration = selectedDuration ?? preferredDuration;
  const latest = useRef({ sos, drillDuration });
  latest.current = { sos, drillDuration };

  // A real quake near the user raises the alarm and starts the SOS countdown.
  const alarmed = useRef<QuakeMatch[]>([]);
  useEffect(() => {
    if (!autoAlarmEnabled || !sos.ready || account.state === 'loading') return;
    const match = findTriggerQuakes(earthquakes, userLocation, { radiusKm, minMagnitude }, sos.coveredUntil(), Date.now()).find(
      (candidate) => !alarmed.current.some((seen) => isSameEvent(seen, candidate))
    );
    if (!match) return;
    alarmed.current.push(match);
    setPickedEarthquake(match.quake);
    setIsAudioPlaying(true);
    setIsAlarmModalOpen(true);
    sirenPlayer.start();
    sos.armFromQuake(match, preferredDuration);
  }, [earthquakes, userLocation, autoAlarmEnabled, sos.ready, account.state, radiusKm, minMagnitude]);

  // The simulate buttons are drills, so the countdown they start is labelled as a rehearsal.
  useEffect(() => {
    const unsubscribe = seismicNetworkMonitor.subscribe((alert) => {
      setPickedEarthquake(alert);
      if (!autoAlarmEnabled) return;
      setIsAudioPlaying(true);
      setIsAlarmModalOpen(true);
      sirenPlayer.start();
      const { sos: current, drillDuration: duration } = latest.current;
      // A new alert must never push back a countdown or SOS already in progress.
      if (current.status === 'idle' || current.status === 'safe') current.arm(duration, { isTest: true });
    });
    return () => unsubscribe();
  }, [autoAlarmEnabled]);

  // Ring now and every 15 minutes until acknowledged; the victim may be trapped.
  useEffect(() => {
    if (sos.status !== 'dispatched') return;
    const ring = () => {
      setIsAudioPlaying(true);
      sirenPlayer.start(30);
    };
    ring();
    const repeat = setInterval(ring, 15 * 60 * 1000);
    return () => clearInterval(repeat);
  }, [sos.status]);

  useEffect(() => () => sirenPlayer.stop(), []);

  // Feature 2: Real GPS Location Handler
  const handleRequestRealGps = async () => {
    try {
      setUserLocation((await getRealDeviceLocation()).location);
    } catch (err: any) {
      console.error('GPS detection failed:', err);
      alert(err.message || t('Gagal mengakses sensor GPS perangkat Anda. Pastikan izin lokasi diberikan pada browser.'));
    }
  };

  // Auto-detect Real GPS and fetch live seismic feeds on launch
  useEffect(() => {
    handleSyncRealFeeds();
  }, []);

  // The saved position is only a starting point. Read the GPS again on launch, whenever the app
  // comes back to the foreground, and every few minutes, so a trip to another city shows up
  // without a reload. A place the person picked by hand is not overwritten.
  const gpsBusy = useRef(false);
  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const refresh = () => {
      const current = userLocationRef.current;
      const pickedByHand = current.isManual === true || (!current.isPlaceholder && !current.isRealGps);
      if (gpsBusy.current || document.hidden || pickedByHand) return;
      gpsBusy.current = true;
      getRealDeviceLocation()
        .then(({ location }) => {
          const before = userLocationRef.current;
          // Ignore a re-read of the same spot so the map is not re-centred for nothing.
          const moved = distanceKm(before.lat, before.lng, location.lat, location.lng) * 1000;
          if (before.isPlaceholder || !before.isRealGps || moved > Math.max(50, location.accuracyMeters ?? 0)) {
            setUserLocation(location);
          }
        })
        .catch((err) => console.log('Background GPS acquisition:', err))
        .finally(() => {
          gpsBusy.current = false;
        });
    };
    refresh();
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);
    const every = setInterval(refresh, 5 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      clearInterval(every);
    };
  }, []);

  const handleToggleAlarm = () => {
    if (isAudioPlaying) {
      sirenPlayer.stop();
      setIsAudioPlaying(false);
      setIsAlarmModalOpen(false);
    } else {
      setIsAlarmModalOpen(true);
      setIsAudioPlaying(true);
    }
  };

  const handleConfirmSafe = () => {
    sos.confirmSafe();
    sirenPlayer.stop();
    setIsAudioPlaying(false);
  };

  const handleStartCountdown = (seconds?: number) => sos.arm(seconds || deadManDuration);

  const saveSettings = async (patch: Parameters<typeof account.save>[0]) => {
    setSaveError(null);
    await account.save(patch);
  };

  const handleChangeDuration = (seconds: number) => {
    setSelectedDuration(seconds);
    // The 30-second rehearsal option is never stored as the real preference.
    if (seconds < 3600) return;
    saveSettings({ durationSeconds: seconds }).catch((err) => setSaveError(err.message));
    if (sos.status === 'counting' && !sos.isTest && seconds !== sos.durationSeconds) sos.arm(seconds);
  };

  const handleSimulateIncomingAlert = (source: 'BMKG' | 'USGS') => {
    if (source === 'BMKG') {
      seismicNetworkMonitor.simulateBmkgAlert();
    } else {
      seismicNetworkMonitor.simulateUsgsAlert();
    }
  };

  const handleShareAlert = () => {
    if (!activeEarthquake) return;
    const { magnitudo, lokasi, waktu, sumber } = activeEarthquake;
    const { title, detail } = tsunamiStatement(activeEarthquake, t);
    const text = t('Gempa M {magnitudo}, {lokasi} ({waktu}, sumber {sumber}). {title}. {detail}', { magnitudo, lokasi, waktu, sumber, title, detail });
    if (navigator.share) {
      navigator.share({ title: t('Gempa M {magnitudo} - MegaTrust Alert', { magnitudo }), text, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      alert(t('Info gempa disalin ke clipboard.'));
    }
  };

  return (
    <div className="app-backdrop min-h-screen text-fg flex flex-col lg:flex-row font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => setCurrentTab(tab)}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isResponder={isResponder}
      />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <TopBar
          onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          userLocation={userLocation}
          onChangeLocation={() => setIsLocationModalOpen(true)}
          onOpenNotifications={() => setIsNotificationModalOpen(true)}
          unreadCount={earthquakes.filter(e => e.potensiTsunami).length}
          onQuickAlarm={handleToggleAlarm}
          isAlarmActive={isAudioPlaying}
          user={user}
          onLogout={onLogout}
          isTimerRunning={sos.status === 'counting'}
          isMonitoring={autoAlarmEnabled && Object.values(networkStatuses).some((s: SeismicNetworkStatus) => s.online)}
        />
        <OfflineBanner />

        {/* View Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {account.state === 'error' && (
            <div role="alert" className="mb-4 p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold text-red-800">
                {t('Kontak darurat Anda belum bisa dimuat dari server.')}
              </p>
              <button onClick={account.reload} className="min-h-11 px-4 rounded-xl bg-red-700 text-white text-xs font-bold cursor-pointer">
                {t('Coba Muat Ulang')}
              </button>
            </div>
          )}
          {(sos.error || saveError) && (
            <p role="alert" className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900">
              {sos.error || saveError}
            </p>
          )}

          {currentTab === 'beranda' && (
            <BerandaView
              earthquake={activeEarthquake}
              onClearSelection={pickedEarthquake ? () => setPickedEarthquake(null) : undefined}
              userLocation={userLocation}
              safePoint={activeSafePoint}
              safePoints={currentSafePoints}
              higherGroundStatus={higherGroundStatus}
              onSelectSafePoint={(sp) => setPickedSafePointId(sp.id)}
              onSelectTab={(tab) => setCurrentTab(tab)}
              onPlayAlarm={handleToggleAlarm}
              isAlarmPlaying={isAudioPlaying}
              onShareAlert={handleShareAlert}
              safetyActive={sos.status !== 'idle'}
              contactCount={account.state === 'ready' ? contacts.length : undefined}
              safetyBanner={
                <SafetyCheckinBanner
                  sos={sos}
                  durationSeconds={deadManDuration}
                  contacts={contacts}
                  botToken={telegramBotToken}
                  contactsReady={account.state === 'ready'}
                  autoTrigger={
                    !autoAlarmEnabled
                      ? 'off'
                      : userLocation.isPlaceholder
                      ? 'no-location'
                      : !Object.values(networkStatuses).some((s) => s.online)
                      ? 'no-feed'
                      : { radiusKm, minMagnitude }
                  }
                  onConfirmSafe={handleConfirmSafe}
                  onStartCountdown={handleStartCountdown}
                  onSendNow={sos.sendNow}
                  onOpenContacts={() => setCurrentTab('pengaturan')}
                />
              }
              onOpenLocationModal={() => setIsLocationModalOpen(true)}
              onUseRealGps={handleRequestRealGps}
              onSimulateIncomingAlert={handleSimulateIncomingAlert}
              autoAlarmEnabled={autoAlarmEnabled}
              earthquakes={earthquakes}
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncingFeeds={isSyncingFeeds}
              lastSyncedTime={lastSyncedTime}
              onSelectEarthquake={(eq) => {
                setPickedEarthquake(eq);
                setCurrentTab('peta');
              }}
            />
          )}

          {currentTab === 'peta' && (
            <PetaView
              userLocation={userLocation}
              earthquake={activeEarthquake}
              safePoints={currentSafePoints}
              higherGroundStatus={higherGroundStatus}
              selectedSafePoint={activeSafePoint}
              onSelectSafePoint={(sp) => setPickedSafePointId(sp.id)}
              onUpdateUserLocation={chooseLocation}
              onOpenAlarm={handleToggleAlarm}
              onOpenLocationModal={() => setIsLocationModalOpen(true)}
              onUseRealGps={handleRequestRealGps}
            />
          )}

          {currentTab === 'riwayat' && (
            <RiwayatView
              userLocation={userLocation}
              earthquakes={earthquakes}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncing={isSyncingFeeds}
              lastSyncedTime={lastSyncedTime}
              onSelectEarthquakeForAlarm={(eq) => {
                setPickedEarthquake(eq);
                setIsAlarmModalOpen(true);
                setIsAudioPlaying(true);
              }}
            />
          )}

          {currentTab === 'panduan' && <PanduanView />}

          {currentTab === 'latihan' && <LatihanView userId={user.id} />}

          {currentTab === 'pengaturan' && (
            <PengaturanView
              userLocation={userLocation}
              onOpenLocationModal={() => setIsLocationModalOpen(true)}
              onUseRealGps={handleRequestRealGps}
              contacts={contacts}
              contactsState={account.state}
              onUpdateContacts={(next) => saveSettings({ contacts: next })}
              telegramBotToken={telegramBotToken}
              onSaveBotToken={(token) => saveSettings({ telegramBotToken: token })}
              criteria={{ radiusKm, minMagnitude }}
              onChangeCriteria={(patch) => saveSettings(patch).catch((err) => setSaveError(err.message))}
              deadManStatus={sos.status}
              deadManSecondsLeft={sos.secondsLeft}
              deadManDuration={deadManDuration}
              onChangeDeadManDuration={handleChangeDuration}
              onStartDeadManCountdown={handleStartCountdown}
              onConfirmSafe={handleConfirmSafe}
              onTestDispatchSos={sos.sendTest}
              isTestSending={sos.isTestSending}
              lastDispatch={sos.record}
              sosHistory={sos.history}
              autoAlarmEnabled={autoAlarmEnabled}
              onToggleAutoAlarm={(enabled) => setAutoAlarmEnabled(enabled)}
              onSimulateIncomingAlert={handleSimulateIncomingAlert}
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncingFeeds={isSyncingFeeds}
            />
          )}

          {currentTab === 'responder' && isResponder && <ResponderView />}

          {currentTab === 'status' && (
            <StatusSistemView
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncing={isSyncingFeeds}
            />
          )}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-line bg-shell/90 text-xs text-fg-3 flex flex-wrap items-center justify-between gap-x-6">
          <span>{t('MegaTrust Alert · RotaLogic © 2026')}</span>
          <a href="/privacy-policy" className="inline-flex items-center min-h-11 font-semibold text-fg underline underline-offset-2">
            {t('Kebijakan Privasi')}
          </a>
        </footer>
      </div>

      {/* Emergency Alarm Simulation Overlay Modal */}
      <AlarmSimulationModal
        safePoint={activeSafePoint}
        isOpen={isAlarmModalOpen}
        onClose={() => {
          setIsAlarmModalOpen(false);
          setIsAudioPlaying(false);
        }}
        earthquake={activeEarthquake}
        onNavigateToMap={() => {
          setIsAlarmModalOpen(false);
          setIsAudioPlaying(false);
          setCurrentTab('peta');
        }}
      />

      {/* Notification Modal Tray */}
      <NotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        earthquakes={earthquakes}
        onSelectEarthquake={(eq) => {
          setPickedEarthquake(eq);
          setCurrentTab('riwayat');
        }}
      />

      {/* Location Selector Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLocation={userLocation}
        onSelectLocation={chooseLocation}
      />
    </div>
  );
}

// Nothing account-scoped runs until there is a logged-in user.
export default function App() {
  useLang();
  const { data: session, isPending } = useSession();
  // isPending also flips on background refetches; blocking then would wipe a half-typed form.
  const hasResolvedOnce = useRef(false);
  if (!isPending) {
    hasResolvedOnce.current = true;
  }

  if (isPending && !hasResolvedOnce.current) {
    return (
      <div className="app-backdrop min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-red-600 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return <AuthView />;
  }

  return (
    <AuthenticatedApp
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
      onLogout={() => dropPushSubscription().then(clearCachedSession).finally(() => signOut())}
    />
  );
}
