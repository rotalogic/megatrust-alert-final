import React from 'react';
import { Languages, Moon, Sun } from 'lucide-react';
import { useLang, t, type Lang } from '../i18n';
import { useTheme, type Theme } from '../hooks/useTheme';

interface PreferenceControlsProps {
  /** "menu" fills the sidebar; "chip" is a compact pair for a bare header. */
  variant: 'menu' | 'chip';
}

const LANGUAGES: { id: Lang; label: string }[] = [
  { id: 'id', label: 'Indonesia' },
  { id: 'en', label: 'English' },
];

const THEMES: { id: Theme; icon: typeof Sun }[] = [
  { id: 'dark', icon: Moon },
  { id: 'light', icon: Sun },
];

const themeLabel = (theme: Theme) => (theme === 'dark' ? t('Gelap') : t('Terang'));

export const PreferenceControls: React.FC<PreferenceControlsProps> = ({ variant }) => {
  const [lang, setLang] = useLang();
  const [theme, setTheme] = useTheme();

  if (variant === 'chip') {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    return (
      <div className="flex items-center gap-2">
        <div role="group" aria-label={t('Bahasa')} className="flex rounded-full border-2 border-slate-300 bg-white overflow-hidden">
          {LANGUAGES.map((option) => (
            <button
              key={option.id}
              type="button"
              lang={option.id}
              aria-pressed={lang === option.id}
              onClick={() => setLang(option.id)}
              className={`min-h-10 min-w-11 px-3 text-xs font-bold cursor-pointer ${
                lang === option.id ? 'bg-slate-900 text-white' : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              {option.id.toUpperCase()}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTheme(next)}
          aria-label={next === 'light' ? t('Pakai tampilan terang') : t('Pakai tampilan gelap')}
          title={next === 'light' ? t('Pakai tampilan terang') : t('Pakai tampilan gelap')}
          className="min-h-11 min-w-11 rounded-full border-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>
    );
  }

  const segment = (selected: boolean) =>
    `min-h-11 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
      selected ? 'bg-red-600 text-white' : 'text-fg-3 hover:text-fg hover:bg-panel-raised'
    }`;

  return (
    <div className="space-y-3">
      <div role="group" aria-label={t('Bahasa')}>
        <div className="px-3.5 mb-1.5 flex items-center gap-2 text-xs font-bold text-fg-3">
          <Languages className="w-4 h-4 shrink-0" />
          <span>{t('Bahasa')}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-ink border border-line">
          {LANGUAGES.map((option) => (
            <button
              key={option.id}
              type="button"
              lang={option.id}
              aria-pressed={lang === option.id}
              onClick={() => setLang(option.id)}
              className={segment(lang === option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label={t('Tampilan')}>
        <div className="px-3.5 mb-1.5 flex items-center gap-2 text-xs font-bold text-fg-3">
          <Sun className="w-4 h-4 shrink-0" />
          <span>{t('Tampilan')}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-ink border border-line">
          {THEMES.map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)} className={segment(theme === id)}>
              <Icon className="w-4 h-4 shrink-0" />
              <span>{themeLabel(id)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
