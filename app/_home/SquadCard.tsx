'use client';
// Home card for the squad (T47). Only rendered when the user is in a squad. Links to /squad.
import Link from 'next/link';
import { theme } from '@/components';
import { squadBoard } from '@/lib/rules/leaderboard';
import type { AppState, Squad } from '@/lib/types';

export default function SquadCard({ squad, state, youName, streak, today }: {
  squad: Squad;
  state: Pick<AppState, 'log' | 'plan' | 'planChanges'>;
  youName: string;
  streak: number;
  today: string;
}) {
  const rows = squadBoard({ youName, streak, state, friends: squad.friends, asOf: today });
  const me = rows.find((r) => r.isYou);
  if (!me) return null;
  return (
    <Link href="/squad" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      background: theme.card, border: `1px solid ${theme.line}`, borderRadius: theme.radius, padding: '14px 16px',
    }}>
      <span style={{ display: 'grid', gap: 2 }}>
        <span className="caps">Squad</span>
        <span style={{ fontWeight: 800, fontSize: 16, color: theme.text }}>
          You&apos;re #{me.rank} in {squad.name} this week
        </span>
        <span style={{ fontSize: 12, color: theme.muted }}>Your weekly plan score: {me.weeklyScore}%</span>
      </span>
      <span aria-hidden="true" style={{ color: theme.muted, fontSize: 20 }}>&rsaquo;</span>
    </Link>
  );
}
