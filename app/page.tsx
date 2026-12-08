'use client';
// Home screen (Track B, Keat). Reads the store, calls rules and the coach route.
// Visual components from components/* (Shaurya) replace the inline bits as they land.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { resetDemo, useAppState, getProgress, questsOn, readinessOn } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import type { Readiness } from '@/lib/types';

const FALLBACK: Record<string, string> = {
  high: "You're well rested today. Start with your 30 minutes while the energy is there.",
  medium: 'A steady day. Log your first meal and take the session at an easy pace.',
  low: 'Rough night, so today is lighter. A 10-minute walk still counts and keeps your streak.',
  evening: 'You showed up today, and that is what builds the habit. Check in again tomorrow morning.',
};

async function askCoach(body: object, fallback: string): Promise<string> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch('/api/coach', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: ctl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return fallback;
    const j = await res.json();
    return typeof j.message === 'string' && j.message ? j.message : fallback;
  } catch { return fallback; }
}

const card: React.CSSProperties = { background: '#151a20', borderRadius: 16, padding: 16 };
const btn: React.CSSProperties = { flex: 1, textAlign: 'center', padding: '12px 8px', borderRadius: 12, background: '#2ee59d', color: '#000', fontWeight: 700, fontSize: 14 };

export default function Home() {
  const state = useAppState();
  const [coach, setCoach] = useState<string>('');
  const [evening, setEvening] = useState<string>('');

  const today = todayStr();
  const readiness: Readiness | null = state ? readinessOn(state, today) : null;
  const checkinCount = state ? state.log.filter((e) => e.date === today && e.type === 'checkin').length : 0;

  useEffect(() => {
    if (!state) return;
    const r = readiness ?? 'medium';
    setCoach(readiness ? FALLBACK[r] : 'Good morning. Start with a quick check-in and I will set today\'s quests.');
    if (!readiness) return;
    let live = true;
    askCoach({
      mode: 'morning', profile: state.profile, readiness: r,
      quests: questsOn(state, today), recentLog: state.log.slice(-30),
    }, FALLBACK[r]).then((m) => { if (live) setCoach(m); });
    return () => { live = false; };
    // re-ask only when the check-in changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readiness, checkinCount, !!state]);

  if (!state) return <main style={{ padding: 20, color: '#8b97a5' }}>Loading…</main>;

  const p = getProgress(state);
  const quests = questsOn(state, today);
  const target = state.plan.calorieTarget;
  const pct = Math.min(1, p.kcalToday / target);
  const R = 46, C = 2 * Math.PI * R;
  const xpInLevel = p.xp % 100;

  async function endDay() {
    if (!state) return;
    const msg = await askCoach({
      mode: 'evening', profile: state.profile, readiness: readiness ?? 'medium',
      quests, recentLog: state.log.slice(-30),
    }, FALLBACK.evening);
    setEvening(msg);
  }

  return (
    <main style={{ padding: 16, display: 'grid', gap: 12 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 13, color: '#8b97a5' }}>Hi {state.profile.name}</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>🔥 {p.streak}-day streak</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, color: '#8b97a5' }}>Level {p.level}</div>
          <div style={{ fontWeight: 700 }}>{p.xp} XP</div>
        </div>
      </header>
      <div style={{ height: 8, background: '#232a33', borderRadius: 9 }}>
        <div style={{ width: `${xpInLevel}%`, height: '100%', background: '#2ee59d', borderRadius: 9 }} />
      </div>

      <section style={card} aria-label="Coach">
        <div style={{ fontSize: 11, color: '#8b97a5', marginBottom: 4 }}>
          COACH{readiness ? ` · ${readiness.toUpperCase()} READINESS` : ''}
        </div>
        <div>{coach}</div>
      </section>

      <section style={{ display: 'grid', gap: 8 }} aria-label="Quests">
        {quests.map((q) => {
          const done = p.questsDone.includes(q.id);
          return (
            <div key={q.id} style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: done ? 0.6 : 1 }}>
              <div>
                <div style={{ fontWeight: 700 }}>{q.title}</div>
                <div style={{ fontSize: 12, color: '#8b97a5' }}>{q.id.toUpperCase()}{q.needsBreathing ? ' · includes breathing' : ''}</div>
              </div>
              <div style={{ fontSize: 22 }}>{done ? '✅' : '⬜'}</div>
            </div>
          );
        })}
      </section>

      <section style={{ ...card, display: 'flex', alignItems: 'center', gap: 16 }} aria-label="Calories">
        <svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label={`${p.kcalToday} of ${target} calories`}>
          <circle cx="55" cy="55" r={R} fill="none" stroke="#232a33" strokeWidth="10" />
          <circle cx="55" cy="55" r={R} fill="none" stroke="#2ee59d" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 55 55)" />
          <text x="55" y="53" textAnchor="middle" fill="#eef2f6" fontSize="20" fontWeight="800">{p.kcalToday}</text>
          <text x="55" y="70" textAnchor="middle" fill="#8b97a5" fontSize="10">kcal</text>
        </svg>
        <div>
          <div style={{ fontWeight: 700 }}>Target {target} kcal</div>
          <div style={{ fontSize: 12, color: '#8b97a5' }}>Logged today. Estimates only, not medical advice.</div>
        </div>
      </section>

      <div style={{ display: 'flex', gap: 8 }}>
        <Link href="/checkin" style={btn}>Check in</Link>
        <Link href="/log/meal" style={btn}>Log meal</Link>
        <Link href="/log/activity" style={btn}>Log activity</Link>
      </div>

      <button onClick={endDay} style={{ ...btn, flex: 'none', border: 0, cursor: 'pointer', background: '#232a33', color: '#eef2f6' }}>
        End day
      </button>
      {evening && <section style={card} aria-label="Evening wrap">{evening}</section>}

      <button onClick={resetDemo} style={{ background: 'none', border: 0, color: '#8b97a5', fontSize: 12, textDecoration: 'underline', cursor: 'pointer' }}>
        Reset demo
      </button>
    </main>
  );
}
