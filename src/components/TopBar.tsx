import React, { useState, useEffect } from 'react';
import {
  Menu,
  MapPin,
  Radio,
  Bell,
  Clock,
  ChevronDown,
  Compass,
  AlertTriangle,
  Volume2,
  LogOut
} from 'lucide-react';
import { UserLocation } from '../types';
import { elevationZone, knownElevation } from '../utils/elevation';
import { AccessibilityToggle } from './AccessibilityToggle';

interface TopBarProps {
  onToggleMobileMenu: () => void;
  userLocation: UserLocation;
  onChangeLocation: () => void;
  onOpenNotifications: () => void;
  unreadCount: number;
  onQuickAlarm: () => void;
  isAlarmActive: boolean;
  user: { name: string; email: string };
  onLogout: () => void;
  isTimerRunning: boolean;
  /** Auto alarm is on and at least one source is reachable. */
  isMonitoring: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  onToggleMobileMenu,
  userLocation,
  onChangeLocation,
  onOpenNotifications,
  unreadCount,
  onQuickAlarm,
  isAlarmActive,
  user,
  onLogout,
  isTimerRunning,
  isMonitoring,
}) => {
  const [timeString, setTimeString] = useState('');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format as "Sen, 6 Jan 2025 | 14:28 WIB"
      const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      
      const dayName = days[now.getDay()];
      const dayNum = now.getDate();
      const monthName = months[now.getMonth()];
      const year = now.getFullYear();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      
      setTimeString(`${dayName}, ${dayNum} ${monthName} ${year} | ${hours}:${minutes} WIB`);
    };

    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-ink border-b border-line px-4 lg:px-6 py-3">
      <div className="flex items-center justify-between gap-3">
        {/* Left Side: Mobile toggle + Location Pill */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            id="btn-mobile-menu"
            onClick={onToggleMobileMenu}
            className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-200 hover:bg-panel-raised lg:hidden cursor-pointer"
            aria-label="Buka navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Location button */}
          <button
            id="btn-location-selector"
            onClick={onChangeLocation}
            className={`flex items-center gap-2 min-w-0 min-h-11 px-3 py-1.5 rounded-full border transition-colors text-xs font-semibold cursor-pointer ${
              userLocation.isRealGps 
                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                : 'bg-panel hover:bg-panel-raised border-line text-slate-200'
            }`}
            title="Klik untuk ubah atau deteksi lokasi GPS riil"
          >
            <MapPin className={`w-3.5 h-3.5 shrink-0 ${userLocation.isRealGps ? 'text-emerald-300' : 'text-red-400'}`} />
            <span className="hidden sm:inline text-slate-300">
              {userLocation.isRealGps ? 'GPS Riil:' : 'Lokasi Anda:'}
            </span>
            <span className="font-bold text-white truncate max-w-[150px] sm:max-w-[240px]">
              {userLocation.nama}
            </span>
            <span className={`hidden sm:inline shrink-0 whitespace-nowrap text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
              elevationZone(userLocation) === 'low'
                ? 'bg-red-500/20 text-red-200'
                : elevationZone(userLocation) === 'high'
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-panel-raised text-slate-300'
            }`}>
              {knownElevation(userLocation) ?? '?'} mdpl
            </span>
            {userLocation.isRealGps && (
              <span className="text-[10px] bg-emerald-600 text-white font-black px-1.5 py-0.5 rounded-full hidden md:inline">
                GPS Asli
              </span>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
          </button>
        </div>

        {/* Center: Mode Siaga & Auto-Alarm Banner */}
        {isMonitoring && (
          <div className="hidden 2xl:flex shrink-0 whitespace-nowrap items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-red-500/10 border border-red-500/40 text-red-200 text-xs font-medium">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
            </span>
            <span className="font-extrabold tracking-wide">Alarm Otomatis Aktif</span>
          </div>
        )}

        {/* Right Side: Quick Siren + Time + Bell + Avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Quick Siren button */}
          <button
            id="btn-quick-alarm"
            onClick={onQuickAlarm}
            className={`flex items-center gap-1.5 min-h-11 px-3.5 py-1.5 rounded-full font-bold text-xs transition-colors cursor-pointer ${
              isAlarmActive
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
            title="Uji alarm evakuasi darurat"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {isAlarmActive ? 'Hentikan Alarm' : 'Alarm Darurat'}
            </span>
          </button>

          <div className="hidden sm:block">
            <AccessibilityToggle variant="chip" onDark />
          </div>

          {/* Time indicator */}
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-300 font-medium px-2.5 py-2 bg-panel rounded-lg border border-line">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{timeString || 'Sen, 6 Jan 2025 | 14:28 WIB'}</span>
          </div>

          {/* Notification bell */}
          <button
            id="btn-notifications-toggle"
            onClick={onOpenNotifications}
            className="relative min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-200 hover:bg-panel-raised transition-colors cursor-pointer"
            aria-label="Pemberitahuan darurat"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          {/* User profile menu */}
          <div className="relative">
            <button
              id="user-profile-badge"
              onClick={() => setIsProfileMenuOpen((prev) => !prev)}
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 min-h-11 pl-1.5 pr-2.5 py-1 rounded-full bg-panel border border-line cursor-pointer hover:bg-panel-raised transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-red-600 text-white font-bold text-xs flex items-center justify-center">
                {initials}
              </div>
              <span className="text-xs font-bold text-slate-100 hidden lg:inline max-w-[120px] truncate">
                {user.name}
              </span>
            </button>

            {isProfileMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-56 bg-panel rounded-xl border border-line z-50 overflow-hidden">
                  <div className="px-3.5 py-3 border-b border-line">
                    <p className="text-xs font-bold text-white truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-300 truncate">{user.email}</p>
                  </div>
                  {isTimerRunning && (
                    <p className="px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100 bg-amber-500/15">
                      Timer SOS tetap berjalan di server setelah Anda keluar.
                    </p>
                  )}
                  <button
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-11 flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-red-300 hover:bg-panel-raised transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
