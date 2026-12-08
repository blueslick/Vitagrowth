// Home: the last seven days as a strip, so it is obvious which day it is and how the week went.
// A day is ticked when scoreDay says it counts for the streak; today is ringed.
import { theme } from '@/components';
import { shiftDate } from '@/lib/dates';
import { scoreDay } from '@/lib/rules';
import { entriesOn, questsOn } from '@/lib/store';
import type { AppState } from '@/lib/types';

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from the plan's start to `date`, counting the start as day 1. */
function planDay(startDate: string, date: string): number {
  return Math.round((parse(date).getTime() - parse(startDate).getTime()) / 86_400_000) + 1;
}

export default function WeekStrip({ state, today }: { state: AppState; today: string }) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  const dayNo = planDay(state.plan.startDate, today);
  const inPlan = dayNo >= 1 && dayNo <= state.plan.days;

  return (
    <section aria-label="This week" style={{
      background: theme.card, border: `1px solid ${theme.line}`, borderRadius: 14, padding: '12px 12px 10px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 800 }}>
          {parse(today).toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'short' })}
        </span>
        {inPlan && (
          <span style={{ fontSize: 12, fontWeight: 600, color: theme.muted }}>
            Day {dayNo} of {state.plan.days}
          </span>
        )}
      </div>
      <ol style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, margin: 0, padding: 0, listStyle: 'none' }}>
        {days.map((d) => {
          const isToday = d === today;
          const counted = scoreDay(entriesOn(state, d), questsOn(state, d)).streakCounts;
          const date = parse(d);
          const name = date.toLocaleDateString('en-SG', { weekday: 'long' });
          return (
            <li key={d} aria-label={`${name}${isToday ? ', today' : ''}: ${counted ? 'streak kept' : isToday ? 'in progress' : 'missed'}`}
              style={{ display: 'grid', justifyItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: isToday ? theme.text : theme.muted }}>
                {isToday ? 'Today' : name.slice(0, 3)}
              </span>
              <span aria-hidden="true" style={{
                width: 30, height: 30, borderRadius: 999, display: 'grid', placeItems: 'center',
                fontSize: 13, fontWeight: 700,
                background: counted ? theme.good : 'transparent',
                color: counted ? 'var(--bg)' : isToday ? theme.text : theme.muted,
                border: isToday ? `2px solid ${theme.text}` : counted ? 'none' : `1px solid ${theme.line}`,
              }}>
                {counted ? '✓' : date.getDate()}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
