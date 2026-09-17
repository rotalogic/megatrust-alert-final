import React, { useState, useEffect, useMemo, useRef } from 'react';
import { NavTab, UserLocation, Earthquake, SafePoint, EmergencyContact, SosDispatchRecord } from './types';
import {
  initialUserLocation,
  activeEarthquakeAlert,
  safePointsList,
  earthquakeHistory,
  initialEmergencyContacts
} from './data/mockData';
import { sirenPlayer } from './utils/audio';
import { seismicNetworkMonitor } from './utils/seismicMonitor';
import { getCachedSeismicFeed } from './utils/realSeismicFeed';
import { dispatchSosToContacts, getStoredSosLogs } from './utils/deadManSwitch';
import { getStoredTelegramBotToken } from './utils/telegramAutomation';
import {
  registerDeadManSession,
  sendDeadManHeartbeat,
  confirmSafeOnServer,
  fetchDeadManStatus,
} from './utils/deadManApi';
import { getRealDeviceLocation } from './utils/geolocation';
import { getSafePointsForLocation } from './utils/routeService';
import { useSession, signOut } from './utils/authClient';
import { SeismicNetworkStatus, SosDeliveryResult } from './types';
import { Loader2 } from 'lucide-react';

import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AlarmSimulationModal } from './components/AlarmSimulationModal';
import { NotificationModal } from './components/NotificationModal';
import { LocationModal } from './components/LocationModal';

import { AuthView } from './views/AuthView';
import { BerandaView } from './views/BerandaView';
import { PetaView } from './views/PetaView';
import { RiwayatView } from './views/RiwayatView';
import { PanduanView } from './views/PanduanView';
import { LatihanView } from './views/LatihanView';
import { PengaturanView } from './views/PengaturanView';
import { StatusSistemView } from './views/StatusSistemView';

// Reconstructs a client-facing SosDispatchRecord from what the server reports,
// so the UI can show the same real per-contact results regardless of whether
// the SOS was actually sent by this tab or by the server while it was closed.
function buildRecordFromServerDispatch(
  dispatch: { message: string; results: SosDeliveryResult[] },
  location: UserLocation,
  recordKey?: number | null
): SosDispatchRecord {
  return {
    id: `sos-server-${recordKey || Date.now()}`,
    waktu: new Date().toLocaleTimeString('id-ID'),
    lokasiNama: location.nama,
    lat: location.lat,
    lng: location.lng,
    elevasi: location.elevasi,
    penerima: dispatch.results.map((r) => r.kontak),
    status: dispatch.results.every((r) => r.berhasil) ? 'Terkirim Otomatis' : 'Terkirim Sebagian',
    isiPesan: dispatch.message,
    hasilPengiriman: dispatch.results,
  };
}

function AuthenticatedApp({ user, onLogout }: { user: { name: string; email: string }; onLogout: () => void }) {
  const [currentTab, setCurrentTab] = useState<NavTab>('beranda');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Modals state
  const [isAlarmModalOpen, setIsAlarmModalOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  // App core data state
  const [userLocation, setUserLocation] = useState<UserLocation>(initialUserLocation);
  const [activeEarthquake, setActiveEarthquake] = useState<Earthquake>(activeEarthquakeAlert);
  
  // Dynamically calculate safe points tailored to the user's map location
  const currentSafePoints = useMemo(() => {
    return getSafePointsForLocation(userLocation);
  }, [userLocation]);

  const [activeSafePoint, setActiveSafePoint] = useState<SafePoint>(currentSafePoints[0] || safePointsList[0]);

  // Synchronize active safe point when user location shifts
  useEffect(() => {
    if (currentSafePoints.length > 0) {
      const existingMatch = currentSafePoints.find((sp) => sp.id === activeSafePoint.id);
      if (existingMatch) {
        setActiveSafePoint(existingMatch);
      } else {
        setActiveSafePoint(currentSafePoints[0]);
      }
    }
  }, [currentSafePoints]);

  const [contacts, setContacts] = useState<EmergencyContact[]>(() => {
    try {
      const saved = localStorage.getItem('megatrust_emergency_contacts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore malformed storage
    }
    return initialEmergencyContacts;
  });

  // Persist emergency contacts (incl. Telegram chat IDs) so real automation
  // survives page reloads instead of resetting to demo data every visit.
  useEffect(() => {
    try {
      localStorage.setItem('megatrust_emergency_contacts', JSON.stringify(contacts));
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [contacts]);

  // Real-Time Active Seismic Network Feeds (BMKG, USGS, EMSC)
  const cachedFeed = getCachedSeismicFeed();
  const [earthquakes, setEarthquakes] = useState<Earthquake[]>(cachedFeed?.earthquakes || earthquakeHistory);
  const [networkStatuses, setNetworkStatuses] = useState<Record<'BMKG' | 'USGS' | 'EMSC', SeismicNetworkStatus>>(
    cachedFeed?.statuses || {
      BMKG: { isOnline: true, latencyMs: 920, eventCount: 15, lastUpdated: new Date().toISOString() },
      USGS: { isOnline: true, latencyMs: 1250, eventCount: 20, lastUpdated: new Date().toISOString() },
      EMSC: { isOnline: true, latencyMs: 1400, eventCount: 25, lastUpdated: new Date().toISOString() },
    }
  );
  const [isSyncingFeeds, setIsSyncingFeeds] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>('Baru saja');

  // Manual & automatic sync handler for real seismic feeds
  const handleSyncRealFeeds = async (sources?: { bmkg: boolean; usgs: boolean; emsc: boolean }) => {
    setIsSyncingFeeds(true);
    try {
      const feed = await seismicNetworkMonitor.syncWithRealFeeds(sources, userLocation);
      if (feed.earthquakes && feed.earthquakes.length > 0) {
        setEarthquakes(feed.earthquakes);
      }
      if (feed.statuses) {
        setNetworkStatuses(feed.statuses);
      }
      const now = new Date();
      setLastSyncedTime(`${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')} WIB`);
    } catch (err) {
      console.warn('Real seismic sync warning:', err);
    } finally {
      setIsSyncingFeeds(false);
    }
  };

  // Feature 1: Automatic Seismic Alarm Configuration
  const [autoAlarmEnabled, setAutoAlarmEnabled] = useState<boolean>(true);

  // Feature 3: Dead Man's Switch (4-hour safety check-in & SOS automation)
  const [deadManStatus, setDeadManStatus] = useState<'idle' | 'counting' | 'safe' | 'dispatched'>('counting');
  const [deadManDuration, setDeadManDuration] = useState<number>(14400); // 4 hours in seconds
  const [deadManSecondsLeft, setDeadManSecondsLeft] = useState<number>(14400);
  const [lastSosDispatch, setLastSosDispatch] = useState<SosDispatchRecord | null>(() => {
    const logs = getStoredSosLogs();
    return logs.length > 0 ? logs[0] : null;
  });
  // True once the server has confirmed it holds this countdown too, so the SOS
  // still fires from the deadline even if this tab/phone goes dark. Guards
  // against double-dispatch: the local timer skips its own send when the
  // server is already backing it up.
  const serverBackedRef = useRef(false);

  // Resync real state from the server on load: if the phone was off, offline,
  // or the tab was closed when the deadline passed, the server may have
  // already dispatched the SOS on its own using the last reported location.
  useEffect(() => {
    fetchDeadManStatus().then((server) => {
      if (!server.ok) return;

      if (server.status === 'dispatched' && server.dispatch) {
        const loc = server.location || userLocation;
        setLastSosDispatch(buildRecordFromServerDispatch(server.dispatch, loc, server.deadlineAt));
        setDeadManStatus('dispatched');
      } else if (server.status === 'counting' && server.deadlineAt) {
        serverBackedRef.current = true;
        const secondsLeft = Math.max(0, Math.round((server.deadlineAt - Date.now()) / 1000));
        setDeadManDuration(server.durationSeconds || deadManDuration);
        setDeadManSecondsLeft(secondsLeft);
        setDeadManStatus('counting');
      } else if (server.status === 'safe') {
        setDeadManStatus('safe');
      }
    });
    // Only ever needs to run once per page load to resync with reality.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-Time Seismic Feed Subscription & Live Polling
  useEffect(() => {
    // Start background polling with user coordinates
    seismicNetworkMonitor.startLivePolling(userLocation);

    // Subscribe to feed updates
    const unsubscribeFeed = seismicNetworkMonitor.subscribeFeed((feed) => {
      if (feed.earthquakes && feed.earthquakes.length > 0) {
        setEarthquakes(feed.earthquakes);
      }
      if (feed.statuses) {
        setNetworkStatuses(feed.statuses);
      }
      const now = new Date();
      setLastSyncedTime(`${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')} WIB`);
    });

    return () => {
      unsubscribeFeed();
    };
  }, [userLocation]);

  // Keep refs in sync so the countdown-arming logic (called from effects and
  // handlers alike) always reaches the server with fresh data, without having
  // to widen effect dependency arrays and cause unwanted resubscribes.
  const userLocationRef = useRef(userLocation);
  useEffect(() => { userLocationRef.current = userLocation; }, [userLocation]);
  const contactsRef = useRef(contacts);
  useEffect(() => { contactsRef.current = contacts; }, [contacts]);

  // Arms (or re-arms) the dead man's switch both locally and, best-effort, on
  // the server - so the SOS still fires from the real deadline even if this
  // phone dies, loses signal, or the tab is closed before time is up.
  const armDeadManSwitch = (durationSeconds: number) => {
    setDeadManDuration(durationSeconds);
    setDeadManSecondsLeft(durationSeconds);
    setDeadManStatus('counting');
    serverBackedRef.current = false;
    registerDeadManSession(
      durationSeconds,
      userLocationRef.current,
      contactsRef.current,
      getStoredTelegramBotToken()
    ).then((ok) => {
      serverBackedRef.current = ok;
    });
  };

  // Feature 1: Automatic Seismic Alarm Listener
  useEffect(() => {
    const unsubscribe = seismicNetworkMonitor.subscribe((alert) => {
      // Update active earthquake data to incoming alert
      setActiveEarthquake(alert);

      // If automatic alarm is enabled, ring the siren immediately!
      if (autoAlarmEnabled) {
        setIsAudioPlaying(true);
        setIsAlarmModalOpen(true);
        sirenPlayer.start();

        // Automatically start the 4-hour countdown for user safety check-in
        armDeadManSwitch(deadManDuration);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAlarmEnabled, deadManDuration]);

  // Heartbeat: proves to the server this phone is still alive and refreshes
  // the last-known location, while the countdown is running. Does not affect
  // the deadline - only "Saya Aman" can stop it.
  useEffect(() => {
    if (deadManStatus !== 'counting') return;
    sendDeadManHeartbeat(userLocation);
    const heartbeat = setInterval(() => sendDeadManHeartbeat(userLocation), 60_000);
    return () => clearInterval(heartbeat);
  }, [deadManStatus, userLocation]);

  // Feature 3: Countdown Timer for Dead Man's Switch
  useEffect(() => {
    if (deadManStatus !== 'counting') return;

    const timer = setInterval(() => {
      setDeadManSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setDeadManStatus('dispatched');
          sirenPlayer.start();

          if (serverBackedRef.current) {
            // The server holds this same deadline and will dispatch on its own
            // (that's the whole point - it doesn't need this tab to still be
            // open). Poll briefly for the real per-contact result instead of
            // sending a second, duplicate copy of the same alert ourselves.
            let attempts = 0;
            const poll = setInterval(() => {
              attempts += 1;
              fetchDeadManStatus().then((server) => {
                if (server.status === 'dispatched' && server.dispatch) {
                  clearInterval(poll);
                  setLastSosDispatch(buildRecordFromServerDispatch(server.dispatch, server.location || userLocation, server.deadlineAt));
                } else if (attempts >= 12) {
                  clearInterval(poll);
                }
              });
            }, 3000);
          } else {
            // Server registration failed earlier (offline/unreachable): fall
            // back to sending directly from this tab, same as before.
            dispatchSosToContacts(
              userLocation,
              contacts,
              Math.round(deadManDuration / 3600) || 4
            ).then((record) => setLastSosDispatch(record));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [deadManStatus, userLocation, contacts, deadManDuration]);

  // Repeat the siren every 15 minutes while SOS stays unacknowledged, since the
  // victim may be unconscious or trapped and unable to press "Saya Aman". Stops
  // the moment deadManStatus leaves 'dispatched' (cleanup below).
  useEffect(() => {
    if (deadManStatus !== 'dispatched') return;

    const REPEAT_INTERVAL_MS = 15 * 60 * 1000;
    const repeat = setInterval(() => {
      setIsAudioPlaying(true);
      sirenPlayer.start();
    }, REPEAT_INTERVAL_MS);

    return () => clearInterval(repeat);
  }, [deadManStatus]);

  // Feature 2: Real GPS Location Handler
  const handleRequestRealGps = async () => {
    try {
      const { location, dynamicSafePoints } = await getRealDeviceLocation();
      setUserLocation(location);
      if (dynamicSafePoints && dynamicSafePoints.length > 0) {
        setActiveSafePoint(dynamicSafePoints[0]);
      }
    } catch (err: any) {
      console.error('GPS detection failed:', err);
      alert(err.message || 'Gagal mengakses sensor GPS perangkat Anda. Pastikan izin lokasi diberikan pada browser.');
    }
  };

  // Auto-detect Real GPS and fetch live seismic feeds on launch
  useEffect(() => {
    try {
      const saved = localStorage.getItem('megatrust_user_location');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.lat === 'number') {
          setUserLocation(parsed);
        }
      }
    } catch {
      // ignore
    }

    if ('geolocation' in navigator) {
      getRealDeviceLocation()
        .then(({ location, dynamicSafePoints }) => {
          setUserLocation(location);
          if (dynamicSafePoints && dynamicSafePoints.length > 0) {
            setActiveSafePoint(dynamicSafePoints[0]);
          }
        })
        .catch((err) => {
          console.log('Background GPS acquisition:', err);
        });
    }

    handleSyncRealFeeds();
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
    setDeadManStatus('safe');
    serverBackedRef.current = false;
    confirmSafeOnServer();
    // Stop unconditionally: the repeating 15-minute siren may have already
    // finished its own playback cycle, leaving isAudioPlaying stale.
    sirenPlayer.stop();
    setIsAudioPlaying(false);
  };

  const handleStartCountdown = (seconds?: number) => {
    armDeadManSwitch(seconds || deadManDuration);
  };

  const handleTestImmediateSos = async () => {
    const record = await dispatchSosToContacts(
      userLocation,
      contacts,
      Math.round(deadManDuration / 3600) || 4
    );
    setLastSosDispatch(record);
    setDeadManStatus('dispatched');
  };

  const handleSimulateIncomingAlert = (source: 'BMKG' | 'USGS') => {
    if (source === 'BMKG') {
      seismicNetworkMonitor.simulateBmkgAlert();
    } else {
      seismicNetworkMonitor.simulateUsgsAlert();
    }
  };

  const handleShareAlert = () => {
    if (navigator.share) {
      navigator.share({
        title: `Peringatan Tsunami M ${activeEarthquake.magnitudo} - MegaTrust Alert`,
        text: `PERINGATAN DINI TSUNAMI! Gempa M ${activeEarthquake.magnitudo} di ${activeEarthquake.lokasi}. Segera jauhi pantai dan menuju tempat > 40 mdpl.`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(
        `PERINGATAN DINI TSUNAMI! Gempa M ${activeEarthquake.magnitudo} di ${activeEarthquake.lokasi}. Segera evakuasi ke tempat tinggi.`
      );
      alert('Teks peringatan darurat telah disalin ke clipboard!');
    }
  };

  return (
    <div className="min-h-screen bg-[#edf2f8] text-slate-800 flex flex-col lg:flex-row font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => setCurrentTab(tab)}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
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
        />

        {/* View Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {currentTab === 'beranda' && (
            <BerandaView
              earthquake={activeEarthquake}
              userLocation={userLocation}
              safePoint={activeSafePoint}
              safePoints={currentSafePoints}
              onSelectSafePoint={(sp) => setActiveSafePoint(sp)}
              onSelectTab={(tab) => setCurrentTab(tab)}
              onPlayAlarm={handleToggleAlarm}
              isAlarmPlaying={isAudioPlaying}
              onShareAlert={handleShareAlert}
              deadManStatus={deadManStatus}
              deadManSecondsLeft={deadManSecondsLeft}
              deadManDuration={deadManDuration}
              onConfirmSafe={handleConfirmSafe}
              onStartCountdown={handleStartCountdown}
              onTestImmediateSos={handleTestImmediateSos}
              contacts={contacts}
              lastDispatch={lastSosDispatch}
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
                setActiveEarthquake(eq);
                setCurrentTab('peta');
              }}
            />
          )}

          {currentTab === 'peta' && (
            <PetaView
              userLocation={userLocation}
              earthquake={activeEarthquake}
              safePoints={currentSafePoints}
              selectedSafePoint={activeSafePoint}
              onSelectSafePoint={(sp) => setActiveSafePoint(sp)}
              onUpdateUserLocation={(newLoc) => setUserLocation(newLoc)}
              onOpenAlarm={handleToggleAlarm}
              onOpenLocationModal={() => setIsLocationModalOpen(true)}
              onUseRealGps={handleRequestRealGps}
            />
          )}

          {currentTab === 'riwayat' && (
            <RiwayatView
              userLocation={userLocation}
              earthquakes={earthquakes}
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncing={isSyncingFeeds}
              lastSyncedTime={lastSyncedTime}
              onSelectEarthquakeForAlarm={(eq) => {
                setActiveEarthquake(eq);
                setIsAlarmModalOpen(true);
                setIsAudioPlaying(true);
              }}
            />
          )}

          {currentTab === 'panduan' && <PanduanView />}

          {currentTab === 'latihan' && <LatihanView />}

          {currentTab === 'pengaturan' && (
            <PengaturanView
              userLocation={userLocation}
              onOpenLocationModal={() => setIsLocationModalOpen(true)}
              onUseRealGps={handleRequestRealGps}
              contacts={contacts}
              onUpdateContacts={(newC) => setContacts(newC)}
              deadManStatus={deadManStatus}
              deadManSecondsLeft={deadManSecondsLeft}
              deadManDuration={deadManDuration}
              onChangeDeadManDuration={(secs) => {
                setDeadManDuration(secs);
                setDeadManSecondsLeft(secs);
              }}
              onStartDeadManCountdown={handleStartCountdown}
              onConfirmSafe={handleConfirmSafe}
              onTestDispatchSos={handleTestImmediateSos}
              lastDispatch={lastSosDispatch}
              autoAlarmEnabled={autoAlarmEnabled}
              onToggleAutoAlarm={(enabled) => setAutoAlarmEnabled(enabled)}
              onSimulateIncomingAlert={handleSimulateIncomingAlert}
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncingFeeds={isSyncingFeeds}
            />
          )}

          {currentTab === 'status' && (
            <StatusSistemView
              networkStatuses={networkStatuses}
              onSyncRealFeeds={handleSyncRealFeeds}
              isSyncing={isSyncingFeeds}
            />
          )}
        </main>
      </div>

      {/* Emergency Alarm Simulation Overlay Modal */}
      <AlarmSimulationModal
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
          setActiveEarthquake(eq);
          setCurrentTab('riwayat');
        }}
      />

      {/* Location Selector Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLocation={userLocation}
        onSelectLocation={(loc, dynamicSafePoints) => {
          setUserLocation(loc);
          if (dynamicSafePoints && dynamicSafePoints.length > 0) {
            setActiveSafePoint(dynamicSafePoints[0]);
          }
        }}
      />
    </div>
  );
}

// Gate: nothing in AuthenticatedApp (GPS polling, heartbeats, seismic feed
// subscriptions) runs until there's a real logged-in user, since all of it is
// scoped to that account on the server now.
export default function App() {
  const { data: session, isPending } = useSession();
  // useSession() also flips isPending during background refetches (tab focus,
  // periodic revalidation), not just on first load. Blocking on every one of
  // those would swap AuthView out for the spinner and back, unmounting it and
  // wiping whatever the user was mid-typing. Only the very first resolution
  // should gate the screen; after that, keep rendering the last known state.
  const hasResolvedOnce = useRef(false);
  if (!isPending) {
    hasResolvedOnce.current = true;
  }

  if (isPending && !hasResolvedOnce.current) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-red-600 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return <AuthView />;
  }

  return (
    <AuthenticatedApp
      user={{ name: session.user.name, email: session.user.email }}
      onLogout={() => signOut()}
    />
  );
}
