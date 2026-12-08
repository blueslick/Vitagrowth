'use client';
// Bottom navigation (Keat). Client component so it can mark the current screen.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { theme } from '@/components';
import ThemeToggle from './ThemeToggle';

const NAV = [
  { href: '/', label: 'Home', icon: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z' },
  { href: '/checkin', label: 'Check in', icon: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM8.5 14.5q3.5 3 7 0M9 9.5h.01M15 9.5h.01' },
  { href: '/log/meal', label: 'Meal', icon: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-4 5-4 9h4' },
  { href: '/log/activity', label: 'Activity', icon: 'M3 12h4l3-8 4 16 3-8h4' },
  { href: '/progress', label: 'Progress', icon: 'M5 20v-7M12 20V4M19 20v-11' },
  { href: '/squad', label: 'Squad', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.13M16 3.13a4 4 0 0 1 0 7.75' },
  { href: '/profile', label: 'Profile', icon: 'M12 12.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0' },
];

export default function NavBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, background: theme.card,
      borderTop: `1px solid ${theme.line}`, display: 'flex', justifyContent: 'center',
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      <div style={{ display: 'flex', width: '100%', maxWidth: 560 }}>
        {NAV.map((n) => {
          const on = n.href === '/' ? path === '/' : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined} style={{
              flex: 1, display: 'grid', justifyItems: 'center', gap: 2, padding: '10px 0',
              fontSize: 11, fontWeight: 800, color: on ? theme.good : theme.muted,
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={n.icon} />
              </svg>
              {n.label}
            </Link>
          );
        })}
        <ThemeToggle />
      </div>
    </nav>
  );
}
