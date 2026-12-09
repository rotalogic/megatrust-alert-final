import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'megatrust_a11y';
const listeners = new Set<() => void>();

/** A saved choice wins; without one, follow the device's high-contrast setting. */
function isOn(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return saved === '1';
  } catch {
    // storage blocked: fall through to the device setting
  }
  return window.matchMedia?.('(prefers-contrast: more)').matches ?? false;
}

/** Called before the first paint so the page does not flash in the small size. */
export function applyAccessibilityMode(): void {
  document.documentElement.classList.toggle('a11y', isOn());
}

function toggle(): void {
  try {
    localStorage.setItem(STORAGE_KEY, isOn() ? '0' : '1');
  } catch {
    // the choice then lasts only until reload
  }
  applyAccessibilityMode();
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** One switch for large text and high contrast. */
export function useAccessibilityMode(): [boolean, () => void] {
  return [useSyncExternalStore(subscribe, isOn), toggle];
}
