import React from 'react';
import { ALargeSmall } from 'lucide-react';
import { useAccessibilityMode } from '../hooks/useAccessibilityMode';
import { t } from '../i18n';

interface AccessibilityToggleProps {
  /** "row" fills a menu; "chip" is a compact button for a header. */
  variant: 'row' | 'chip';
  /** The chip sits on white by default; set this where it sits on a dark bar. */
  onDark?: boolean;
}

export const AccessibilityToggle: React.FC<AccessibilityToggleProps> = ({ variant, onDark = false }) => {
  const [isOn, toggle] = useAccessibilityMode();

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isOn}
        className="w-full min-h-11 flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm text-left text-slate-200 hover:bg-panel-raised hover:text-white cursor-pointer"
      >
        <ALargeSmall className="w-5 h-5 shrink-0" />
        <span className="flex-1">{t('Teks besar dan kontras tinggi')}</span>
        <span
          className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
            isOn ? 'bg-emerald-500/20 text-emerald-200' : 'bg-panel-raised text-slate-300'
          }`}
        >
          {isOn ? t('Aktif') : t('Mati')}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isOn}
      title={t('Teks besar dan kontras tinggi')}
      className={`min-h-11 min-w-11 px-3 rounded-full border-2 flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer ${
        onDark
          ? isOn
            ? 'bg-white text-ink border-white'
            : 'bg-panel text-slate-100 border-line hover:bg-panel-raised'
          : isOn
            ? 'bg-slate-900 text-white border-slate-900'
            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
      }`}
    >
      <ALargeSmall className="w-5 h-5 shrink-0" />
      <span className="hidden sm:inline">{t('Mudah Dibaca')}</span>
      <span className="sr-only">{isOn ? t('Aktif') : t('Mati')}{t(': teks besar dan kontras tinggi')}</span>
    </button>
  );
};
