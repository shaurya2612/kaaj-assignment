/**
 * Light, dark or the system's choice, saved in localStorage under `theme` (the same key the script in
 * index.html reads before first paint, so there's no flash). Follows the system while set to "system".
 */
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';

const listeners = new Set<() => void>();
const dark = () => matchMedia('(prefers-color-scheme: dark)');

export const getTheme = (): Theme => {
  const t = localStorage.getItem('theme');
  return t === 'light' || t === 'dark' ? t : 'system';
};

/**
 * Puts the `dark` class on <html> to match the chosen theme. Transitions are switched off for that
 * instant, or every hover colour would fade between the two themes.
 */
export function applyTheme(theme: Theme = getTheme()) {
  const pause = document.createElement('style');
  pause.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(pause);
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && dark().matches));
  void getComputedStyle(document.body).color; // apply the new colours before transitions come back
  requestAnimationFrame(() => pause.remove());
}

export function setTheme(theme: Theme) {
  if (theme === 'system') localStorage.removeItem('theme');
  else localStorage.setItem('theme', theme);
  applyTheme(theme);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = dark();
  const onSystemChange = () => (getTheme() === 'system' ? (applyTheme(), listener()) : undefined);
  media.addEventListener('change', onSystemChange);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', onSystemChange);
  };
}

/** The chosen theme and the one actually shown. */
export function useTheme(): { theme: Theme; resolved: 'light' | 'dark'; setTheme: typeof setTheme } {
  const theme = useSyncExternalStore(subscribe, getTheme);
  const resolved = useSyncExternalStore(subscribe, () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  return { theme, resolved, setTheme };
}
