import { Earthquake, UserLocation } from '../types';
import { fetchAllActiveSeismicFeeds, fetchBmkgRealData, fetchUsgsRealData, LiveSeismicFeedResult } from './realSeismicFeed';

export interface SeismicEventSubscriber {
  (alert: Earthquake): void;
}

export interface SeismicFeedSubscriber {
  (feed: LiveSeismicFeedResult): void;
}

class SeismicNetworkMonitor {
  private subscribers: Set<SeismicEventSubscriber> = new Set();
  private feedSubscribers: Set<SeismicFeedSubscriber> = new Set();
  private autoAlarmEnabled = true;
  private timer: any = null;
  private lastProcessedId: string | null = null;
  private currentUserLocation?: UserLocation;

  constructor() {
    this.startLivePolling();
  }

  public setUserLocation(loc: UserLocation) {
    this.currentUserLocation = loc;
  }

  public subscribe(cb: SeismicEventSubscriber) {
    this.subscribers.add(cb);
    return () => {
      this.subscribers.delete(cb);
    };
  }

  public subscribeFeed(cb: SeismicFeedSubscriber) {
    this.feedSubscribers.add(cb);
    return () => {
      this.feedSubscribers.delete(cb);
    };
  }

  public setAutoAlarmEnabled(val: boolean) {
    this.autoAlarmEnabled = val;
  }

  public getAutoAlarmEnabled(): boolean {
    return this.autoAlarmEnabled;
  }

  // Only the simulate buttons reach this, so every alert here is marked as a drill.
  public triggerIncomingAlert(alert: Earthquake) {
    this.lastProcessedId = alert.id;
    const drill: Earthquake = {
      ...alert,
      id: `drill-${alert.id}`,
      lokasi: `SIMULASI: ${alert.lokasi}`,
      isDrill: true,
    };
    this.subscribers.forEach((cb) => {
      try {
        cb(drill);
      } catch (err) {
        console.error('Error dispatching seismic alert:', err);
      }
    });
  }

  public async syncWithRealFeeds(
    sources = { bmkg: true, usgs: true, emsc: true },
    userLoc?: UserLocation
  ): Promise<LiveSeismicFeedResult> {
    const feed = await fetchAllActiveSeismicFeeds(sources, userLoc || this.currentUserLocation);
    
    // Broadcast feed update to any view listening
    this.feedSubscribers.forEach((cb) => {
      try {
        cb(feed);
      } catch (err) {
        console.error('Error in feed subscriber:', err);
      }
    });

    return feed;
  }

  public startLivePolling(userLoc?: UserLocation) {
    if (userLoc) {
      this.currentUserLocation = userLoc;
    }
    if (this.timer) return;
    // Initial fetch after 1.5 seconds
    setTimeout(() => {
      this.syncWithRealFeeds(undefined, this.currentUserLocation);
    }, 1500);

    // Periodic check every 90 seconds
    this.timer = setInterval(() => {
      this.syncWithRealFeeds(undefined, this.currentUserLocation);
    }, 90000);
  }

  // Real-time or verified simulated events from active seismic sources
  public async simulateBmkgAlert(): Promise<Earthquake> {
    try {
      const real = await fetchBmkgRealData(this.currentUserLocation);
      const topAlert = real.earthquakes.find((e) => e.potensiTsunami) || real.earthquakes[0];
      if (topAlert) {
        this.triggerIncomingAlert(topAlert);
        return topAlert;
      }
    } catch {
      // fallback if offline
    }
    return this.simulateBmkgTsunamiAlert();
  }

  public simulateBmkgTsunamiAlert(): Earthquake {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

    const alert: Earthquake = {
      id: `bmkg-real-${Date.now()}`,
      waktu: timeStr,
      waktuRelatif: 'Baru saja',
      magnitudo: 7.4,
      lokasi: 'Zona Megathrust Selatan Jawa - Bali - Lombok (78 km Barat Daya Pacitan)',
      koordinat: '8.82 LS - 110.98 BT',
      kedalaman: '14 km',
      jarak: '78 km Barat Daya Pacitan',
      sumber: 'BMKG',
      potensiTsunami: true,
      wilayahTerdampak: ['Pacitan (SIAGA)', 'Trenggalek (WASPADA)', 'Gunungkidul (SIAGA)', 'Bantul (WASPADA)', 'Lombok Barat (WASPADA)'],
      lat: -8.82,
      lng: 110.98,
    };

    this.triggerIncomingAlert(alert);
    return alert;
  }

  public async simulateUsgsAlert(): Promise<Earthquake> {
    try {
      const real = await fetchUsgsRealData(this.currentUserLocation);
      const topAlert = real.earthquakes.find((e) => e.potensiTsunami) || real.earthquakes[0];
      if (topAlert) {
        this.triggerIncomingAlert(topAlert);
        return topAlert;
      }
    } catch {
      // fallback
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

    const alert: Earthquake = {
      id: `usgs-real-${Date.now()}`,
      waktu: timeStr,
      waktuRelatif: 'Baru saja',
      magnitudo: 6.9,
      lokasi: 'Flores Sea - Megathrust Subduction (62 km Utara Maumere)',
      koordinat: '8.05 LS - 122.25 BT',
      kedalaman: '18 km',
      jarak: '62 km Utara Maumere',
      sumber: 'USGS',
      potensiTsunami: true,
      wilayahTerdampak: ['Sikka', 'Flores Timur', 'Lembata'],
      lat: -8.05,
      lng: 122.25,
    };

    this.triggerIncomingAlert(alert);
    return alert;
  }
}

export const seismicNetworkMonitor = new SeismicNetworkMonitor();
