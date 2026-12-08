import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Daily Coach',
  description: 'One coach for food, movement, sleep and mood that adapts to how you feel today.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/checkin', label: 'Check in' },
  { href: '/log/meal', label: 'Meal' },
  { href: '/log/activity', label: 'Activity' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', paddingBottom: 72 }}>{children}</div>
        <nav style={{
          position: 'fixed', bottom: 0, left: 0, right: 0, background: '#151a20',
          borderTop: '1px solid #232a33', display: 'flex', justifyContent: 'center',
        }}>
          <div style={{ display: 'flex', width: '100%', maxWidth: 430 }}>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} style={{ flex: 1, textAlign: 'center', padding: '16px 0', fontSize: 13, color: '#8b97a5' }}>
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      </body>
    </html>
  );
}
