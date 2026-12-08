import type { Metadata, Viewport } from 'next';
import InlineScript from './_nav/InlineScript';
import NavBar from './_nav/NavBar';
import SproutChat from './_chat/SproutChat';
import './globals.css';

export const metadata: Metadata = {
  title: 'Daily Coach',
  description: 'One coach for food, movement, sleep and mood that adapts to how you feel today.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

// Runs before the first paint so a saved dark choice never flashes light.
const THEME_SCRIPT = "try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <InlineScript html={THEME_SCRIPT} />
        {/* Phone column, a bit wider on tablets. Pages marked data-wide get two columns on laptops. */}
        <div className="mx-auto min-h-screen max-w-[430px] pb-24 md:max-w-[560px] lg:has-[[data-wide]]:max-w-[920px]">
          {children}
        </div>
        <NavBar />
        <SproutChat />
      </body>
    </html>
  );
}
