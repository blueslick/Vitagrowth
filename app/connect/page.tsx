'use client';
// Connected apps (T45). A preview of importing data from Apple Health, Strava and others.
// Nothing here is real: no OAuth, no HealthKit, nothing is written to the log. Connect only flips a
// demo flag kept in this browser, and the example imports are clearly labelled as examples.
// Real version: Strava via OAuth + webhook into /api/import; Apple Health needs a native iOS app (HealthKit).
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { theme } from '@/components';

type SourceId = 'apple-health' | 'strava' | 'health-connect' | 'garmin';

interface Source {
  id: SourceId;
  name: string;
  tagline: string;
  color: string;
  icon: string; // SVG path, 24x24 stroke
  reads: string[];
  how: string;
  example: string;
}

const SOURCES: Source[] = [
  {
    id: 'apple-health',
    name: 'Apple Health',
    tagline: 'Steps, workouts, sleep and heart rate from your iPhone and Apple Watch',
    color: '#E5484D',
    icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    reads: ['Workouts', 'Steps', 'Sleep', 'Resting heart rate'],
    how: 'Through our iPhone app, which asks Health for read-only access.',
    example: 'Last night: 6 h 40 min sleep, pre-filled in your check-in',
  },
  {
    id: 'strava',
    name: 'Strava',
    tagline: 'Runs, rides and swims count toward your Move quest automatically',
    color: '#FC5200',
    icon: 'M4 18 10 6l4 8 2-4 4 8',
    reads: ['Runs', 'Rides', 'Swims', 'Effort'],
    how: 'Sign in with Strava once. New activities arrive by themselves.',
    example: 'Morning run: 5.2 km, 28 min, logged as Activity',
  },
  {
    id: 'health-connect',
    name: 'Health Connect',
    tagline: 'The same for Android phones and Wear OS watches',
    color: '#3E8BFF',
    icon: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 12h2l1-3 2 6 1-3',
    reads: ['Workouts', 'Steps', 'Sleep'],
    how: 'Through our Android app, with read-only permission.',
    example: '8,420 steps today',
  },
  {
    id: 'garmin',
    name: 'Garmin',
    tagline: 'Training sessions and sleep from Garmin watches',
    color: '#5B6B7A',
    icon: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    reads: ['Workouts', 'Sleep', 'Stress'],
    how: 'Sign in with Garmin Connect once.',
    example: 'Gym session: 45 min, moderate effort',
  },
];

const KEY = 'connect-demo';
const NONE: SourceId[] = [];

// Tiny browser-only store so the page reads the saved demo flags without a hydration mismatch.
let cache: SourceId[] | null = null;
const listeners = new Set<() => void>();

function readConnected(): SourceId[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SourceId[]) : NONE;
  } catch {
    cache = NONE;
  }
  return cache;
}

function writeConnected(ids: SourceId[]) {
  cache = ids;
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* lasts for this visit only */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

function Icon({ d, color }: { d: string; color: string }) {
  return (
    <span aria-hidden="true" style={{
      width: 44, height: 44, borderRadius: 14, flexShrink: 0, display: 'grid', placeItems: 'center',
      background: `color-mix(in srgb, ${color} 16%, transparent)`, color,
    }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    </span>
  );
}

function SourceCard({ s, connected, busy, onToggle }: {
  s: Source; connected: boolean; busy: boolean; onToggle: () => void;
}) {
  return (
    <section aria-label={s.name} style={{
      background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius,
      padding: 16, display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <Icon d={s.icon} color={s.color} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: theme.text }}>{s.name}</h2>
            {connected && (
              <span style={{
                fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999,
                background: theme.good, color: theme.onGood,
              }}>Connected</span>
            )}
          </div>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: theme.muted }}>{s.tagline}</p>
        </div>
      </div>

      <ul aria-label="Reads" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {s.reads.map((r) => (
          <li key={r} style={{
            fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
            border: `1px solid ${theme.line}`, color: theme.text,
          }}>{r}</li>
        ))}
      </ul>

      {connected ? (
        <div style={{
          borderRadius: 14, padding: '10px 12px', fontSize: 13,
          background: `color-mix(in srgb, ${theme.good} 12%, transparent)`, color: theme.text,
        }}>
          <span className="caps" style={{ display: 'block', marginBottom: 2 }}>Example import</span>
          {s.example}
        </div>
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: theme.muted }}>{s.how}</p>
      )}

      {connected ? (
        <button type="button" onClick={onToggle} style={{
          alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: theme.muted, textDecoration: 'underline',
        }}>
          Disconnect
        </button>
      ) : (
        <button type="button" className="btn-secondary" onClick={onToggle} disabled={busy} aria-busy={busy}
          style={{ padding: '12px 20px', fontSize: 15 }}>
          {busy ? 'Connecting...' : `Connect ${s.name}`}
        </button>
      )}
    </section>
  );
}

export default function ConnectPage() {
  const connected = useSyncExternalStore(subscribe, readConnected, () => NONE);
  const [busy, setBusy] = useState<SourceId | null>(null);

  function toggle(id: SourceId) {
    if (connected.includes(id)) {
      writeConnected(connected.filter((x) => x !== id));
      return;
    }
    setBusy(id);
    // Stands in for the sign-in / permission screen of the real integration.
    setTimeout(() => {
      const now = readConnected();
      if (!now.includes(id)) writeConnected([...now, id]);
      setBusy(null);
    }, 1200);
  }

  return (
    <main data-wide className="grid content-start gap-4 px-4 py-5 lg:grid-cols-2 lg:gap-6" style={{ fontFamily: theme.font }}>
      <div className="lg:col-span-2" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Link href="/progress" style={{ fontSize: 14, color: theme.muted }}>
          &larr; Back to Progress
        </Link>
        <h1 style={{ margin: '4px 0 0', fontSize: 28, fontWeight: 800, color: theme.text }}>Connected apps</h1>
        <p style={{ margin: 0, fontSize: 15, color: theme.muted }}>
          Bring in the workouts, steps and sleep your phone and watch already track, so you log less by hand.
        </p>
        <p style={{
          margin: '4px 0 0', fontSize: 12, fontWeight: 700, color: theme.text, alignSelf: 'flex-start',
          padding: '4px 10px', borderRadius: 999, border: `1px dashed ${theme.line}`,
        }}>
          Preview: connections are simulated in this demo
        </p>
      </div>

      {SOURCES.map((s) => (
        <SourceCard
          key={s.id}
          s={s}
          connected={connected.includes(s.id)}
          busy={busy === s.id}
          onToggle={() => toggle(s.id)}
        />
      ))}

      <section aria-label="How it works" className="lg:col-span-2" style={{
        background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius,
        padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        <h2 className="caps" style={{ margin: 0 }}>How it works</h2>
        <ol style={{ margin: 0, paddingLeft: 20, listStyle: 'decimal', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, color: theme.text }}>
          <li>You choose which apps to connect and what they can share. Access is read-only.</li>
          <li>Imported workouts become Activity entries, so they count toward your Move quest, streak and XP.</li>
          <li>Last night&apos;s sleep pre-fills your morning check-in. You can still change it.</li>
          <li>The same rules score imported and hand-logged entries. The coach only explains the numbers.</li>
        </ol>
        <p style={{ margin: 0, fontSize: 12, color: theme.muted }}>
          Disconnect any time. Imported data stays with your profile and is never sold or shared.
        </p>
      </section>
    </main>
  );
}
