'use client';
// Progress screen (T35). Read-only: the personalised plan month by month, then the last seven days.
// Every number is derived here from log entries. No writes, no Claude calls.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { theme } from '@/components';
import { entriesOn, useAppState, useStoreReady } from '@/lib/store';
import { shiftDate, todayStr } from '@/lib/dates';
import type { AppState, Checkin } from '@/lib/types';
import MonthPlan from './MonthPlan';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MOOD_NAMES = ['', 'Awful', 'Low', 'Okay', 'Good', 'Great'];

interface Day {
  date: string;
  label: string;
  isToday: boolean;
  mood: number | null;
  sleep: number | null;
  kcal: number | null; // null when no meal is logged that day
}

interface BarRow {
  date: string;
  label: string;
  isToday: boolean;
  value: number | null;
  text: string;
  color: string;
  missing: string;
}

function labelFor(date: string, today: string): string {
  if (date === today) return 'Today';
  const [y, m, d] = date.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${d}`;
}

function lastSevenDays(state: AppState): Day[] {
  const today = todayStr();
  return Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(today, i - 6);
    let checkin: Checkin | null = null;
    let kcal: number | null = null;
    for (const e of entriesOn(state, date)) {
      if (e.type === 'checkin') checkin = e.data; // last check-in of the day wins, as in readinessOn
      if (e.type === 'meal') kcal = (kcal ?? 0) + e.data.kcal;
    }
    return {
      date,
      label: labelFor(date, today),
      isToday: date === today,
      mood: checkin ? checkin.mood : null,
      sleep: checkin ? checkin.sleepHours : null,
      kcal,
    };
  });
}

function avg(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

function moodColor(mood: number): string {
  if (mood <= 2) return theme.low;
  if (mood === 3) return theme.mid;
  return theme.good;
}

const fmtKcal = (n: number) => Math.round(n).toLocaleString('en-US');

function MetricCard({ title, summary, rows, max, target, note }: {
  title: string; summary: string; rows: BarRow[]; max: number; target?: number; note: string;
}) {
  return (
    <section aria-label={title} style={{
      background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius,
      padding: 16, display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <h2 className="caps" style={{ margin: 0 }}>{title}</h2>
        <span style={{ fontSize: 13, color: theme.muted }}>{summary}</span>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map((r) => (
          <li key={r.date} style={{ display: 'grid', gridTemplateColumns: '60px 1fr 72px', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: r.isToday ? 700 : 600, color: r.isToday ? theme.text : theme.muted }}>
              {r.label}
            </span>
            {r.value === null ? (
              <span style={{ fontSize: 13, fontStyle: 'italic', color: theme.muted }}>{r.missing}</span>
            ) : (
              <div style={{ position: 'relative', height: 12, borderRadius: 999, background: theme.line }}>
                <div aria-hidden="true" style={{
                  height: '100%', borderRadius: 999, background: r.color,
                  width: `${Math.min(r.value / max, 1) * 100}%`,
                }} />
                {target !== undefined && (
                  <div aria-hidden="true" style={{
                    position: 'absolute', top: -4, bottom: -4, width: 2, borderRadius: 1,
                    left: `calc(${Math.min(target / max, 1) * 100}% - 1px)`, background: theme.text, opacity: 0.6,
                  }} />
                )}
              </div>
            )}
            <span style={{
              fontSize: 14, fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums',
              color: r.value === null ? theme.muted : theme.text,
            }}>
              {r.value === null ? '-' : r.text}
            </span>
          </li>
        ))}
      </ul>
      <p style={{ margin: 0, fontSize: 12, color: theme.muted }}>{note}</p>
    </section>
  );
}

function Week({ state }: { state: AppState }) {
  const days = lastSevenDays(state);
  const { calorieTarget, sleepTargetHours } = state.plan;

  const moods = days.map((d) => d.mood).filter((m): m is number => m !== null);
  const sleeps = days.map((d) => d.sleep).filter((s): s is number => s !== null);
  const kcals = days.map((d) => d.kcal).filter((k): k is number => k !== null);

  const moodAvg = avg(moods);
  const sleepAvg = avg(sleeps);
  const kcalAvg = avg(kcals);

  const moodRows: BarRow[] = days.map((d) => ({
    date: d.date, label: d.label, isToday: d.isToday, value: d.mood,
    text: d.mood !== null ? MOOD_NAMES[d.mood] : '', color: d.mood !== null ? moodColor(d.mood) : theme.muted,
    missing: 'no check-in',
  }));

  const sleepRows: BarRow[] = days.map((d) => ({
    date: d.date, label: d.label, isToday: d.isToday, value: d.sleep,
    text: d.sleep !== null ? `${d.sleep.toFixed(1)} h` : '', color: theme.info,
    missing: 'no check-in',
  }));

  const kcalMax = Math.max(calorieTarget * 1.25, ...kcals);
  const kcalRows: BarRow[] = days.map((d) => ({
    date: d.date, label: d.label, isToday: d.isToday, value: d.kcal,
    text: d.kcal !== null ? `${fmtKcal(d.kcal)}` : '',
    color: d.kcal !== null && d.kcal > calorieTarget ? theme.low : theme.good,
    missing: 'no meals logged',
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <MetricCard
        title="Mood"
        summary={moodAvg !== null ? `${moods.length} of 7 days · avg ${moodAvg.toFixed(1)} of 5` : 'No check-ins yet'}
        rows={moodRows} max={5}
        note="Scale 1 (awful) to 5 (great), from the morning check-in."
      />
      <MetricCard
        title="Sleep"
        summary={sleepAvg !== null ? `${sleeps.length} of 7 days · avg ${sleepAvg.toFixed(1)} h` : 'No check-ins yet'}
        rows={sleepRows} max={10} target={sleepTargetHours}
        note={`The line marks your ${sleepTargetHours} h sleep target.`}
      />
      <MetricCard
        title="Calories"
        summary={kcalAvg !== null ? `${kcals.length} of 7 days · avg ${fmtKcal(kcalAvg)} kcal` : 'No meals yet'}
        rows={kcalRows} max={kcalMax} target={calorieTarget}
        note={`Target ${fmtKcal(calorieTarget)} kcal a day. Green is at or under the line, red is over.`}
      />
      <p style={{ margin: '4px 0 0', fontSize: 12, color: theme.muted, textAlign: 'center' }}>
        Read-only. Numbers come from the entries logged in this browser.
      </p>
    </div>
  );
}

export default function ProgressPage() {
  const router = useRouter();
  const state = useAppState();
  const ready = useStoreReady();

  // No profile after a reset: send the user to onboarding. Shows Loading until then.
  useEffect(() => {
    if (ready && state === null) router.replace('/onboarding');
  }, [ready, state, router]);

  return (
    <main data-wide className="grid content-start gap-4 px-4 py-5 lg:grid-cols-2 lg:gap-6" style={{ fontFamily: theme.font }}>
      <div className="lg:col-span-2">
        <Link href="/" style={{ fontSize: 14, color: theme.muted }}>
          &larr; Back to Home
        </Link>
        <h1 style={{ margin: '12px 0 0', fontSize: 28, fontWeight: 800, color: theme.text }}>Progress</h1>
      </div>
      {!ready || state === null ? <p style={{ color: theme.muted, margin: 0 }}>Loading...</p> : (
        <>
          <MonthPlan state={state} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Last seven days</h2>
            <Week state={state} />
          </div>
          <Link href="/connect" className="lg:col-span-2" style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: 16, borderRadius: theme.radius,
            background: theme.card, border: `1px solid ${theme.line}`, color: theme.text,
          }}>
            <span aria-hidden="true" style={{
              width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: 'grid', placeItems: 'center',
              background: `color-mix(in srgb, ${theme.info} 16%, transparent)`, color: theme.info,
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
              </svg>
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 16, fontWeight: 800 }}>Connect Apple Health or Strava</span>
              <span style={{ display: 'block', fontSize: 13, color: theme.muted }}>Import workouts, steps and sleep automatically</span>
            </span>
            <span aria-hidden="true" style={{ fontSize: 20, color: theme.muted }}>&rsaquo;</span>
          </Link>
        </>
      )}
    </main>
  );
}
