'use client';
// Breathing screen (T24). Saves one breathing entry only after the full 2 minutes,
// because scoreDay counts a session at 120 seconds or more.
import Link from 'next/link';
import { useState } from 'react';
import BreathingTimer from '@/components/BreathingTimer';
import { theme } from '@/components';
import { addEntry } from '@/lib/store';

const SECONDS = 120;

export default function BreathePage() {
  const [saved, setSaved] = useState(false);

  function onComplete() {
    addEntry({ type: 'breathing', data: { seconds: SECONDS } });
    setSaved(true);
  }

  return (
    <main style={{ padding: 16, display: 'grid', gap: 20, textAlign: 'center' }}>
      <div>
        <div className="caps">Mind</div>
        <h1 style={{ margin: '4px 0', fontSize: 22, fontWeight: 800 }}>Breathe for 2 minutes</h1>
        <p style={{ margin: 0, fontSize: 14, color: theme.muted }}>In for 4, out for 6. Stop any time you feel dizzy.</p>
      </div>

      <BreathingTimer seconds={SECONDS} onComplete={onComplete} />

      {saved && <p style={{ margin: 0, color: theme.good, fontWeight: 600 }}>Saved. Nice work.</p>}
      <Link href="/" className={saved ? 'btn-primary' : undefined} style={saved ? undefined : { fontSize: 13, color: theme.muted, textDecoration: 'underline' }}>
        Back to Home
      </Link>
    </main>
  );
}
