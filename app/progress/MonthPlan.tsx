'use client';
// The personalised plan, month by month: where you are, a calendar of plan days, and totals against your targets.
import { useState, type CSSProperties } from 'react';
import { theme } from '@/components';
import { todayStr } from '@/lib/dates';
import type { AppState, Plan } from '@/lib/types';
import PlanChangeCard from './PlanChangeCard';
import { MONTH_DAYS, monthCount, monthDays, monthStats, parseDate, planDayOf, weekComplete, type DayStatus, type PlanDay } from './month';
import LevelPath from './LevelPath';

const GOALS: Record<Plan['mode'], string> = {
  deficit: 'Steady weight loss',
  maintain: 'Stay fit and keep your weight',
  habits: 'Build healthy habits',
};

const CELL: Record<DayStatus, CSSProperties> = {
  kept: { background: theme.good, color: 'var(--bg)', border: `2px solid ${theme.good}` },
  logged: { color: theme.text, border: `2px solid ${theme.mid}` },
  missed: { background: theme.line, color: theme.muted, border: `2px solid ${theme.line}` },
  open: { color: theme.text, border: `2px solid ${theme.line}` },
  upcoming: { color: theme.muted, border: `2px dashed ${theme.line}` },
};

const WORDS: Record<DayStatus, string> = {
  kept: 'kept', logged: 'logged, not kept', missed: 'missed', open: 'in progress', upcoming: 'coming up',
};

const card: CSSProperties = {
  background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius, padding: 16,
};

const short = (date: string) => parseDate(date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
const num = (n: number) => Math.round(n).toLocaleString('en-US');

// The chosen view is remembered per viewer. Storage can be blocked or full, and the page works without it.
type PlanView = 'calendar' | 'path';
const VIEW_KEY = 'progress-plan-view';

function readView(): PlanView | null {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return v === 'calendar' || v === 'path' ? v : null;
  } catch {
    return null;
  }
}

function saveView(v: PlanView) {
  try {
    window.localStorage.setItem(VIEW_KEY, v);
  } catch {
    // Not remembered this time; the toggle still works.
  }
}

function Calendar({ days }: { days: PlanDay[] }) {
  const offset = (parseDate(days[0].date).getDay() + 6) % 7; // Monday first
  return (
    <div>
      <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
          <span key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 800, color: theme.muted }}>{d}</span>
        ))}
      </div>
      <ol style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, margin: 0, padding: 0, listStyle: 'none' }}>
        {days.map((d, i) => (
          <li key={d.date} style={{ gridColumnStart: i === 0 ? offset + 1 : undefined, display: 'grid', justifyItems: 'center' }}>
            <span
              role="img"
              aria-label={`Day ${d.day}, ${short(d.date)}${d.isToday ? ', today' : ''}: ${WORDS[d.status]}`}
              aria-current={d.isToday ? 'date' : undefined}
              title={`Day ${d.day}: ${WORDS[d.status]}`}
              style={{
                ...CELL[d.status],
                width: '100%', maxWidth: 38, aspectRatio: '1', borderRadius: 999, display: 'grid', placeItems: 'center',
                fontSize: 13, fontWeight: 800,
                ...(d.isToday ? { outline: `2px solid ${theme.text}`, outlineOffset: 1 } : null),
              }}
            >
              {parseDate(d.date).getDate()}
            </span>
          </li>
        ))}
      </ol>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 12 }}>
        {(['kept', 'logged', 'missed', 'upcoming'] as const).map((s) => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: theme.muted }}>
            <span aria-hidden="true" style={{ ...CELL[s], width: 12, height: 12, borderRadius: 999 }} />
            {WORDS[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div style={{ ...card, padding: 14 }}>
      <div className="caps">{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div style={{ fontSize: 12, color: theme.muted }}>{note}</div>
    </div>
  );
}

export default function MonthPlan({ state }: { state: AppState }) {
  const { plan } = state;
  const today = todayStr();
  const dayNo = planDayOf(plan.startDate, today);
  const months = monthCount(plan.days);
  const current = Math.min(months - 1, Math.max(0, Math.floor((dayNo - 1) / MONTH_DAYS)));
  const [picked, setPicked] = useState<number | null>(null);
  // page.tsx mounts this only once the browser has read storage, so the remembered view never mismatches the server render.
  const [view, setView] = useState<PlanView>(() => readView() ?? 'calendar');
  const chooseView = (v: PlanView) => {
    setView(v);
    saveView(v);
  };
  const month = Math.min(picked ?? current, months - 1);

  const days = monthDays(state, month, today);
  if (days.length === 0) return null;
  const s = monthStats(state, days);

  const where = dayNo > plan.days ? 'Plan complete' : `Day ${Math.max(1, dayNo)} of ${plan.days}`;
  const done = Math.min(Math.max(dayNo, 0), plan.days) / plan.days;

  return (
    <section aria-label="Your plan" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={card}>
        <div className="caps">Your {plan.days}-day plan</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{where}</h2>
          <span style={{ fontSize: 13, color: theme.muted }}>{GOALS[plan.mode]}</span>
        </div>
        <div role="progressbar" aria-label="Plan progress" aria-valuemin={0} aria-valuemax={plan.days}
          aria-valuenow={Math.round(done * plan.days)}
          style={{ height: 12, borderRadius: 999, background: theme.line, marginTop: 10 }}>
          <div style={{ height: '100%', width: `${done * 100}%`, borderRadius: 999, background: theme.good }} />
        </div>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: theme.muted }}>
          Daily targets: {plan.mode === 'habits' ? '' : `${num(plan.calorieTarget)} kcal, `}{plan.sleepTargetHours} h sleep
        </p>
      </div>

      <PlanChangeCard state={state} />

      <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div role="group" aria-label="Choose view" style={{ display: 'flex', gap: 6, alignSelf: 'flex-start' }}>
          {(['calendar', 'path'] as const).map((v) => (
            <button key={v} type="button" onClick={() => chooseView(v)} aria-pressed={v === view}
              style={{
                minWidth: 88, height: 32, padding: '0 12px', borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: 'pointer',
                background: v === view ? theme.text : 'transparent',
                color: v === view ? 'var(--bg)' : theme.muted,
                border: `2px solid ${v === view ? theme.text : theme.line}`,
              }}>
              {v === 'calendar' ? 'Calendar' : 'Path'}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
            Month {month + 1}
            <span style={{ fontWeight: 600, fontSize: 13, color: theme.muted }}>
              {' '}· {short(days[0].date)} to {short(days[days.length - 1].date)}
            </span>
          </h3>
          {months > 1 && (
            <div role="group" aria-label="Choose month" style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: months }, (_, i) => (
                <button key={i} type="button" onClick={() => setPicked(i)} aria-pressed={i === month}
                  aria-label={`Month ${i + 1}`}
                  style={{
                    minWidth: 44, height: 32, borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: 'pointer',
                    background: i === month ? theme.text : 'transparent',
                    color: i === month ? 'var(--bg)' : theme.muted,
                    border: `2px solid ${i === month ? theme.text : theme.line}`,
                  }}>
                  M{i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        {view === 'calendar' ? <Calendar days={days} /> : <LevelPath days={days} weekDone={(w) => weekComplete(state, w, today)} />}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Stat label="Days kept" value={`${s.kept} / ${s.counted}`} note="check-in plus one quest" />
        <Stat label="Movement" value={`${num(s.moveMinutes)} min`} note="this month" />
        <Stat label="Sleep" value={s.sleepAvg === null ? '-' : `${s.sleepAvg.toFixed(1)} h`}
          note={s.sleepAvg === null ? 'no check-ins yet' : `average, target met ${s.sleepOnTarget} of ${s.checkins} days`} />
        {plan.mode === 'habits' ? (
          <Stat label="Meals" value={`${s.mealDays}`} note="days with meals logged" />
        ) : (
          <Stat label="Calories" value={s.kcalAvg === null ? '-' : num(s.kcalAvg)}
            note={s.kcalAvg === null
              ? 'no finished days with meals'
              : plan.mode === 'deficit'
                ? `average, at or under target ${s.kcalOnTarget} of ${s.mealDays} days`
                : `average a day, target ${num(plan.calorieTarget)}`} />
        )}
      </div>
    </section>
  );
}
