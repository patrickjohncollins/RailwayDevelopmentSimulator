// UI-022: the app's theme as the map and legend see it: the system preference, unless the page sets data-theme.
import { useSyncExternalStore } from 'react';

const query = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

export function prefersDark(): boolean {
  const t = document.documentElement.dataset.theme;
  return t === 'dark' || (t !== 'light' && !!query()?.matches);
}

function subscribe(onChange: () => void) {
  const q = query();
  q?.addEventListener('change', onChange);
  const watch = new MutationObserver(onChange);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { q?.removeEventListener('change', onChange); watch.disconnect(); };
}

/** UI-022: true while the app shows its dark theme; re-renders when the system or the page switches theme. */
export const useDarkTheme = () => useSyncExternalStore(subscribe, prefersDark, () => false);
