import { useSyncExternalStore } from 'react';
import { en } from './en';

export type Lang = 'id' | 'en';

const STORAGE_KEY = 'megatrust_lang';
const listeners = new Set<() => void>();

function readSaved(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // storage blocked: the app stays in Indonesian
  }
  return 'id';
}

let current: Lang = readSaved();

if (typeof document !== 'undefined') document.documentElement.lang = current;

export const getLang = (): Lang => current;

/** BCP 47 tag for Intl, speech synthesis and date formatting. */
export const locale = (): string => (current === 'en' ? 'en-US' : 'id-ID');

export function setLang(next: Lang): void {
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // the choice then lasts only until reload
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach((listener) => listener());
}

/**
 * The Indonesian text is the key. English comes from the dictionary and falls back to the
 * Indonesian text, so a missing entry never shows a blank. `{name}` slots are filled from vars.
 */
export function t(id: string, vars?: Record<string, string | number>): string {
  const text = current === 'en' ? (en[id] ?? id) : id;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (slot, name: string) => (name in vars ? String(vars[name]) : slot));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Subscribing re-renders the caller when the language changes. */
export function useLang(): [Lang, (next: Lang) => void] {
  return [useSyncExternalStore(subscribe, getLang), setLang];
}
