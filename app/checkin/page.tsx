'use client';
// Check-in screen (T15). Mood as five faces, energy as three buttons, sleep as a stepper.
// Submit saves one check-in entry and returns to Home, which recomputes readiness,
// quests and the coach message from it. Readiness and quests come from lib/rules.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type CSSProperties } from 'react';
import { MoodPicker, Sprout, theme, readinessColor, readinessLabel } from '@/components';
import { getQuests, getReadiness } from '@/lib/rules';
import { addEntry, useAppState, useStoreReady } from '@/lib/store';
import type { Checkin, Energy } from '@/lib/types';

type Mood = Checkin['mood'];
const ENERGY: { value: Energy; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'ok', label: 'Okay' },
  { value: 'high', label: 'High' },
];
const SLEEP_MIN = 0;
const SLEEP_MAX = 14;

const label: CSSProperties = {
  fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: theme.muted, marginBottom: 10,
};
const card: CSSProperties = { background: theme.card, border: `1px solid ${theme.line}`, borderRadius: 20, padding: 16 };
const chip = (on: boolean): CSSProperties => ({
  flex: 1, padding: '12px 0', borderRadius: 999, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
  border: on ? '1px solid transparent' : `1px solid ${theme.line}`,
  background: on ? 'var(--btn)' : theme.bg, color: on ? 'var(--on-btn)' : theme.text,
});
const stepBtn: CSSProperties = {
  width: 48, height: 48, borderRadius: 999, border: `1px solid ${theme.line}`, background: theme.bg,
  color: theme.text, fontSize: 22, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
};

export default function CheckinPage() {
  const router = useRouter();
  const state = useAppState();
  const ready = useStoreReady();
  const [mood, setMood] = useState<Mood | undefined>();
  const [energy, setEnergy] = useState<Energy | undefined>();
  const [sleep, setSleep] = useState<number | null>(null);

  // No profile after a reset: a check-in would have nowhere to be saved, so go to onboarding.
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);

  if (!ready || !state) return <main style={{ padding: 16, color: theme.muted }}>Loading…</main>;

  const sleepHours = sleep ?? state.profile.usualSleepHours ?? 7;
  const checkin: Checkin | null = mood !== undefined && energy !== undefined ? { mood, energy, sleepHours } : null;
  const readiness = checkin ? getReadiness(checkin) : null;
  const quests = readiness ? getQuests(readiness, state.plan) : [];

  const step = (d: number) =>
    setSleep(Math.min(SLEEP_MAX, Math.max(SLEEP_MIN, Math.round((sleepHours + d) * 2) / 2)));

  function submit() {
    if (!checkin) return;
    addEntry({ type: 'checkin', data: checkin });
    router.push('/');
  }

  const accent = readiness ? readinessColor[readiness] : theme.line;

  return (
    <main data-wide className="grid content-start gap-4 p-4 lg:grid-cols-2 lg:gap-6 lg:pt-10">
      <header className="flex items-end justify-between lg:col-span-2">
        <div>
          <div style={{ ...label, marginBottom: 0 }}>Takes 10 seconds</div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Morning check-in</h1>
        </div>
        <Link href="/" style={{ fontSize: 14, color: theme.muted, textDecoration: 'underline' }}>Cancel</Link>
      </header>

      <div className="grid content-start gap-3">
        <section style={card}>
          <div style={label}>How do you feel?</div>
          <MoodPicker value={mood} onChange={setMood} />
        </section>

        <section style={card}>
          <div style={label}>Energy</div>
          <div role="radiogroup" aria-label="Energy" style={{ display: 'flex', gap: 8 }}>
            {ENERGY.map((e) => (
              <button key={e.value} type="button" role="radio" aria-checked={energy === e.value}
                style={chip(energy === e.value)} onClick={() => setEnergy(e.value)}>
                {e.label}
              </button>
            ))}
          </div>
        </section>

        <section style={card}>
          <div style={label}>Sleep last night</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button type="button" aria-label="Less sleep" style={stepBtn} onClick={() => step(-0.5)}>−</button>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: theme.info }} aria-live="polite">{sleepHours}</div>
              <div style={{ fontSize: 12, color: theme.muted }}>hours</div>
            </div>
            <button type="button" aria-label="More sleep" style={stepBtn} onClick={() => step(0.5)}>+</button>
          </div>
        </section>
      </div>

      <div className="grid content-start gap-3">
        {/* Live preview: Sprout and the colour follow the answers before anything is saved. */}
        <section aria-live="polite" style={{ ...card, borderTop: `4px solid ${accent}`, display: 'grid', justifyItems: 'center', textAlign: 'center', gap: 8 }}>
          <Sprout readiness={readiness ?? 'medium'} size={72} />
          <div style={{ ...label, marginBottom: 0 }}>Today looks like</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: readiness ? accent : theme.muted }}>
            {readiness ? readinessLabel[readiness] : 'Waiting for you'}
          </div>
          {readiness && (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 14, color: theme.muted }}>
              {quests.map((q) => <li key={q.id}>{q.title}</li>)}
            </ul>
          )}
        </section>

        <button type="button" className="btn-primary" disabled={!checkin} onClick={submit}
          style={checkin ? undefined : { background: 'var(--line)', color: 'var(--muted)', boxShadow: 'none', cursor: 'not-allowed' }}>
          {checkin ? 'Save check-in' : 'Pick a mood and energy'}
        </button>
      </div>
    </main>
  );
}
