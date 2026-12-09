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
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 py-3 transition-colors">
      <div className="flex items-center justify-between gap-3">
        {/* Left Side: Mobile toggle + Location Pill */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            id="btn-mobile-menu"
            onClick={onToggleMobileMenu}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Buka navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Location button */}
          <button
            id="btn-location-selector"
            onClick={onChangeLocation}
            className={`flex items-center gap-2 min-w-0 px-3 py-1.5 rounded-full border transition-colors text-xs font-semibold ${
              userLocation.isRealGps 
                ? 'bg-blue-50/90 hover:bg-blue-100 border-blue-200 text-blue-900'
                : 'bg-slate-100/90 hover:bg-slate-200/80 border-slate-200 text-slate-700'
            }`}
            title="Klik untuk ubah atau deteksi lokasi GPS riil"
          >
            <MapPin className={`w-3.5 h-3.5 shrink-0 ${userLocation.isRealGps ? 'text-blue-600' : 'text-red-500'}`} />
            <span className="hidden sm:inline text-slate-400">
              {userLocation.isRealGps ? 'GPS Riil:' : 'Lokasi Anda:'}
            </span>
            <span className="font-bold text-slate-800 truncate max-w-[150px] sm:max-w-[240px]">
              {userLocation.nama}
            </span>
            <span className={`hidden sm:inline shrink-0 whitespace-nowrap text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
              elevationZone(userLocation) === 'low'
                ? 'bg-red-100 text-red-700'
                : elevationZone(userLocation) === 'high'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-200 text-slate-700'
            }`}>
              {knownElevation(userLocation) ?? '?'} mdpl
            </span>
            {userLocation.isRealGps && (
              <span className="text-[9px] bg-blue-600 text-white font-black px-1.5 py-0.2 rounded-full hidden md:inline">
                GPS Asli
              </span>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>

        {/* Center: Mode Siaga & Auto-Alarm Banner */}
        {isMonitoring && (
          <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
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
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs transition-all shadow-xs ${
              isAlarmActive
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-red-500 hover:bg-red-600 text-white'
            }`}
            title="Uji alarm evakuasi darurat"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {isAlarmActive ? 'Hentikan Alarm' : 'Alarm Darurat'}
            </span>
          </button>

          <div className="hidden sm:block">
            <AccessibilityToggle variant="chip" />
          </div>

          {/* Time indicator */}
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 font-medium px-2.5 py-1 bg-slate-50 rounded-lg border border-slate-100">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{timeString || 'Sen, 6 Jan 2025 | 14:28 WIB'}</span>
          </div>

          {/* Notification bell */}
          <button
            id="btn-notifications-toggle"
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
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
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full bg-slate-100 border border-slate-200 cursor-pointer hover:bg-slate-200/70 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                {initials}
              </div>
              <span className="text-xs font-bold text-slate-700 hidden sm:inline max-w-[120px] truncate">
                {user.name}
              </span>
            </button>

            {isProfileMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-md z-50 overflow-hidden">
                  <div className="px-3.5 py-3 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-800 truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                  </div>
                  {isTimerRunning && (
                    <p className="px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900 bg-amber-50">
                      Timer SOS tetap berjalan di server setelah Anda keluar.
                    </p>
                  )}
                  <button
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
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
