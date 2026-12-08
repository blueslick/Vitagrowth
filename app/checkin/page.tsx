'use client';
// Check-in screen (T15). Mood as five faces, energy as three buttons, sleep as a stepper.
// Submit saves one check-in entry and returns to Home, which recomputes readiness,
// quests and the coach message from it. Readiness and quests come from lib/rules.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { MoodPicker, theme, readinessColor, readinessLabel } from '@/components';
import { getQuests, getReadiness } from '@/lib/rules';
import { addEntry, useAppState } from '@/lib/store';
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
  fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: theme.muted, marginBottom: 8,
};
const chip = (on: boolean): CSSProperties => ({
  flex: 1, padding: '12px 0', borderRadius: 999, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
  border: on ? '1px solid transparent' : `1px solid ${theme.line}`,
  background: on ? 'var(--btn)' : theme.card, color: on ? 'var(--on-btn)' : theme.text,
});
const stepBtn: CSSProperties = {
  width: 48, height: 48, borderRadius: 999, border: `1px solid ${theme.line}`, background: theme.card,
  color: theme.text, fontSize: 22, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
};

export default function CheckinPage() {
  const router = useRouter();
  const state = useAppState();
  const [mood, setMood] = useState<Mood | undefined>();
  const [energy, setEnergy] = useState<Energy | undefined>();
  const [sleep, setSleep] = useState<number | null>(null);

  if (!state) return <main style={{ padding: 16, color: theme.muted }}>Loading…</main>;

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

  return (
    <main style={{ maxWidth: 390, margin: '0 auto', padding: 16, display: 'grid', gap: 24 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Morning check-in</h1>
        <Link href="/" style={{ fontSize: 14, color: theme.muted, textDecoration: 'underline' }}>Cancel</Link>
      </header>

      <section>
        <div style={label}>How do you feel?</div>
        <MoodPicker value={mood} onChange={setMood} />
      </section>

      <section>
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

      <section>
        <div style={label}>Sleep last night</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button type="button" aria-label="Less sleep" style={stepBtn} onClick={() => step(-0.5)}>−</button>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }} aria-live="polite">{sleepHours}</div>
            <div style={{ fontSize: 12, color: theme.muted }}>hours</div>
          </div>
          <button type="button" aria-label="More sleep" style={stepBtn} onClick={() => step(0.5)}>+</button>
        </div>
      </section>

      {readiness && (
        <section style={{ background: theme.card, border: `1px solid ${theme.line}`, borderRadius: 14, padding: 14 }}>
          <div style={{ ...label, marginBottom: 4 }}>Today looks like</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: readinessColor[readiness] }}>{readinessLabel[readiness]}</div>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, color: theme.muted }}>
            {quests.map((q) => <li key={q.id}>{q.title}</li>)}
          </ul>
        </section>
      )}

      <button type="button" className="btn-primary" disabled={!checkin} onClick={submit}
        style={checkin ? undefined : { opacity: 0.4, cursor: 'not-allowed' }}>
        {checkin ? 'Save check-in' : 'Pick a mood and energy'}
      </button>
    </main>
  );
}
