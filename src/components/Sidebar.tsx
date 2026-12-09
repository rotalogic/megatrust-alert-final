import React from 'react';
import {
  Home,
  MapPin,
  History,
  BookOpen,
  BellRing,
  Settings,
  Activity,
  Radio,
  Users
} from 'lucide-react';
import { NavTab } from '../types';
import { AccessibilityToggle } from './AccessibilityToggle';
import { PreferenceControls } from './PreferenceControls';
import { t } from '../i18n';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  /** The responder dashboard is listed only for accounts the server gave that role. */
  isResponder?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  isResponder = false,
}) => {
  const navItems = [
    { id: 'beranda' as NavTab, label: t('Beranda'), icon: Home },
    { id: 'peta' as NavTab, label: t('Peta'), icon: MapPin },
    { id: 'riwayat' as NavTab, label: t('Riwayat Gempa'), icon: History },
    { id: 'panduan' as NavTab, label: t('Panduan Evakuasi'), icon: BookOpen },
    { id: 'latihan' as NavTab, label: t('Mode Latihan'), icon: BellRing },
    { id: 'pengaturan' as NavTab, label: t('Pengaturan'), icon: Settings },
    { id: 'status' as NavTab, label: t('Status Sistem'), icon: Activity },
    ...(isResponder ? [{ id: 'responder' as NavTab, label: t('Dasbor Responder'), icon: Users }] : []),
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-black/70 z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      <aside className={`
        fixed lg:sticky top-0 left-0 z-50 h-screen w-64 md:w-72 bg-shell border-r border-line flex flex-col justify-between transition-transform duration-200 ease-in-out shrink-0
        ${isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Header */}
        <div className="px-5 pt-3 pb-4 border-b border-line flex flex-col items-center">
          <img src="/logo.png" alt={t('MegaTrust Alert')} width={144} height={144} className="w-36 h-36 [@media(max-height:820px)]:w-24 [@media(max-height:820px)]:h-24" />
          <p className="text-[11px] text-fg-3 font-medium leading-tight text-center">
            {t('Lebih Cepat. Lebih Siap. Lebih Aman.')}
          </p>
        </div>

        {/* Navigation Items */}
        <nav aria-label={t('Menu navigasi')} className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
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
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-11 flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-colors duration-150 text-left cursor-pointer ${
                  isActive
                    ? 'bg-red-600 text-white'
                    : 'text-fg-3 hover:text-fg hover:bg-panel-raised'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-fg' : 'text-fg-4'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'latihan' && (
                  <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-md ${isActive ? 'bg-red-800 text-white' : 'bg-amber-500/20 text-tone-amber-300'}`}>
                    {t('SIM')}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-line space-y-3">
            <PreferenceControls variant="menu" />
            <AccessibilityToggle variant="row" />
          </div>
        </nav>

        {/* Bottom reminder */}
        <div className="[@media(max-height:820px)]:hidden p-3 m-3 rounded-2xl bg-panel border border-line text-fg">
          <div className="p-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-tone-red-300 mb-1.5">
              <Radio className="w-3.5 h-3.5 text-tone-red-300" />
              <span>{t('Pesan Siaga Bencana')}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-fg-2 font-normal">
              {t('"Keselamatan di atas kenyamanan. Sumber resmi di atas ramalan sendiri."')}
            </p>
            <div className="mt-2.5 pt-2 border-t border-line flex items-center justify-between text-[10px] text-fg-3 font-medium">
              <span>{t('Jaga Diri, Jaga Keluarga')}</span>
              <span className="text-tone-red-300 font-semibold">{t('InaTEWS')}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
