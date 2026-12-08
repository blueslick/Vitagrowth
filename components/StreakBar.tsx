'use client';
import { theme } from './theme';
import useCountUp from './useCountUp';

type Props = { streak: number; xp: number; level: number; sleepHours?: number };

const ICONS = {
  streak: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1-2 0-5.500 1-8.500z',
  level: 'm12 3 2.700 5.600 6 .800-4.400 4.200 1.100 6L12 16.700 6.600 19.600l1.100-6L3.300 9.400l6-.800z',
  sleep: 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z',
};

function Stat({ icon, color, label, value }: { icon: string; color: string; label: string; value: string }) {
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
      <span aria-hidden="true" style={{
        width: 34, height: 34, borderRadius: 999, flex: 'none', display: 'grid', placeItems: 'center',
        background: `color-mix(in srgb, ${color} 16%, transparent)`, color,
      }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
      </span>
      <span style={{ lineHeight: 1.2 }}>
        <span style={{ display: 'block', fontSize: 11, color: theme.muted, fontWeight: 600 }}>{label}</span>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 800 }}>{value}</span>
      </span>
    </div>
  );
}

export default function StreakBar({ streak, xp, level, sleepHours }: Props) {
  const xpInLevel = xp % 100;
  const xpShown = Math.round(useCountUp(xp));
  return (
    <div style={{ background: theme.card, borderRadius: theme.radius, padding: '14px 12px' }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <Stat icon={ICONS.streak} color={theme.hot} label="Streak" value={`${streak} days`} />
        <Stat icon={ICONS.level} color={theme.good} label={`Level ${level}`} value={`${xpShown} XP`} />
        {sleepHours !== undefined && <Stat icon={ICONS.sleep} color={theme.info} label="Sleep" value={`${sleepHours}h`} />}
      </div>
      <div style={{ height: 6, background: theme.line, borderRadius: 6, marginTop: 12 }} role="img" aria-label={`${xpInLevel} of 100 XP to next level`}>
        <div className="q-bar-fill" style={{ width: `${xpInLevel}%`, height: '100%', background: theme.good, borderRadius: 6 }} />
      </div>
    </div>
  );
}
