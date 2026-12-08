import type { Metadata, Viewport } from 'next';
import NavBar from './_nav/NavBar';
import './globals.css';

export const metadata: Metadata = {
  title: 'Daily Coach',
  description: 'One coach for food, movement, sleep and mood that adapts to how you feel today.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Phone column, a bit wider on tablets. Pages marked data-wide get two columns on laptops. */}
        <div className="mx-auto min-h-screen max-w-[430px] pb-24 md:max-w-[560px] lg:has-[[data-wide]]:max-w-[920px]">
          {children}
        </div>
        <NavBar />
      </body>
    </html>
  );
}
