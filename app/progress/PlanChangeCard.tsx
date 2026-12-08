'use client';
// T42: one small card on Your plan. Shows the latest adaptive change with its reason, or when the next review is.
// Read-only. Every number was decided by code (lib/rules/adapt.ts); this only shows it.
import type { CSSProperties } from 'react';
import { theme } from '@/components';
import { changeMeta } from '@/lib/rules';
import { latestChanges } from '@/lib/store';
import { todayStr } from '@/lib/dates';
import type { AppState } from '@/lib/types';
import { planDayOf } from './month';

const WEEK = 7;

const card: CSSProperties = {
  background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius, padding: 16,
};

const fmt = (n: number) => n.toLocaleString('en-US');

export default function PlanChangeCard({ state }: { state: AppState }) {
  const { plan } = state;
  const changes = latestChanges(state, todayStr(), 3650);

  if (changes.length > 0) {
    const day = planDayOf(plan.startDate, changes[0].date);
    return (
      <section aria-label="Plan update" style={{ ...card, borderLeft: `4px solid ${theme.good}` }}>
        <div className="caps">Plan updated · day {day}</div>
        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gap: 10 }}>
          {changes.map((c) => {
            const { label, unit } = changeMeta(c.field);
            return (
              <li key={c.field}>
                <div style={{ fontWeight: 800, fontSize: 16 }}>
                  {label} {fmt(c.from)} → {fmt(c.to)} {unit}
                </div>
                <div style={{ fontSize: 13, color: theme.muted, marginTop: 2 }}>{c.reason}</div>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  const reviewed = plan.adaptedWeeks ?? 0;
  const nextDay = (reviewed + 1) * WEEK;
  if (nextDay > plan.days && reviewed === 0) return null;
  return (
    <section aria-label="Plan review" style={card}>
      <div className="caps">Plan review</div>
      <p style={{ margin: '6px 0 0', fontSize: 13, color: theme.muted }}>
        {reviewed > 0 ? `Reviewed on day ${reviewed * WEEK}: no changes needed. ` : ''}
        {nextDay <= plan.days
          ? `Your plan is checked against your logs every 7 days. Next review on day ${nextDay}.`
          : 'That was the last review of this plan.'}
      </p>
    </section>
  );
}
