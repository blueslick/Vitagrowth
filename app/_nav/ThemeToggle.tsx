'use client';
// Light/dark switch (Keat). The class on <html> is the source of truth; the choice is kept in localStorage.
import { useSyncExternalStore } from 'react';
import { theme } from '@/components';

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const isDark = () => document.documentElement.classList.contains('dark');

function toggle() {
  const dark = !isDark();
  document.documentElement.classList.toggle('dark', dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* choice lasts for this visit only */ }
  listeners.forEach((l) => l());
}

export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} style={{
      flex: 1, display: 'grid', justifyItems: 'center', gap: 2, padding: '10px 0', background: 'none', border: 0,
      cursor: 'pointer', fontFamily: 'inherit', fontSize: 11, fontWeight: 800, color: theme.muted,
    }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dark
          ? 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19'
          : 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z'} />
      </svg>
      {dark ? 'Light' : 'Dark'}
    </button>
  );
}
