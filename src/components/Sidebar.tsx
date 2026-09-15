import React from 'react';
import { 
  Home, 
  MapPin, 
  History, 
  BookOpen, 
  BellRing, 
  Settings, 
  Activity, 
  ShieldAlert, 
  Waves, 
  Radio
} from 'lucide-react';
import { NavTab } from '../types';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
}) => {
  const navItems = [
    { id: 'beranda' as NavTab, label: 'Beranda', icon: Home },
    { id: 'peta' as NavTab, label: 'Peta', icon: MapPin },
    { id: 'riwayat' as NavTab, label: 'Riwayat Gempa', icon: History },
    { id: 'panduan' as NavTab, label: 'Panduan Evakuasi', icon: BookOpen },
    { id: 'latihan' as NavTab, label: 'Mode Latihan', icon: BellRing },
    { id: 'pengaturan' as NavTab, label: 'Pengaturan', icon: Settings },
    { id: 'status' as NavTab, label: 'Status Sistem', icon: Activity },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div 
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      <aside className={`
        fixed lg:sticky top-0 left-0 z-50 h-screen w-64 md:w-72 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-200 ease-in-out shrink-0
        ${isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Header */}
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <Waves className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg text-slate-900 tracking-tight">MegaTrust</span>
                <span className="font-bold text-xs uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-100 text-red-700">Alert</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium leading-tight mt-0.5">
                Lebih Cepat. Lebih Siap. Lebih Aman.
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 py-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Menu Navigasi
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-150 text-left ${
                  isActive
                    ? 'bg-red-50 text-red-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-red-600' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'beranda' && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-red-500 status-pulse" />
                )}
                {item.id === 'latihan' && (
                  <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700">
                    SIM
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Campaign Banner - Exact match from screenshot */}
        <div className="p-3 m-3 rounded-2xl bg-slate-900 border border-slate-800 text-white relative overflow-hidden shadow-sm">
          {/* Subtle graphic overlay */}
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <svg className="w-full h-full" viewBox="0 0 200 120" preserveAspectRatio="none">
              <path d="M0,80 Q50,40 100,75 T200,60 L200,120 L0,120 Z" fill="white" />
              <path d="M0,95 Q70,60 140,90 T200,85 L200,120 L0,120 Z" fill="white" opacity="0.5" />
            </svg>
          </div>

          <div className="relative z-10 p-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-400 mb-1.5">
              <Radio className="w-3.5 h-3.5 animate-pulse text-red-400" />
              <span>Pesan Siaga Bencana</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-200 font-normal">
              &quot;Keselamatan di atas kenyamanan. Sumber resmi di atas ramalan sendiri.&quot;
            </p>
            <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-300 font-medium">
              <span>Jaga Diri, Jaga Keluarga</span>
              <span className="text-red-400 font-semibold">InaTEWS</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
