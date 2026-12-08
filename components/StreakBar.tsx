import { theme } from './theme';

type Props = { streak: number; xp: number; level: number; sleepHours?: number };

const chip: React.CSSProperties = {
  background: theme.card, borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 600, color: theme.text,
  display: 'inline-flex', alignItems: 'center', gap: 6,
};
const dot = (c: string) => <span style={{ width: 8, height: 8, borderRadius: 999, background: c }} aria-hidden="true" />;

export default function StreakBar({ streak, xp, level, sleepHours }: Props) {
  const xpInLevel = xp % 100;
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        {sleepHours !== undefined && <span style={chip}>{dot(theme.info)}{sleepHours}h sleep</span>}
        <span style={chip}>{dot(theme.hot)}{streak}-day streak</span>
        <span style={chip}>{dot(theme.good)}Lv {level} · {xp} XP</span>
      </div>
      <div style={{ height: 4, background: theme.line, borderRadius: 4, marginTop: 8 }} aria-label={`${xpInLevel} of 100 XP to next level`}>
        <div style={{ width: `${xpInLevel}%`, height: '100%', background: theme.good, borderRadius: 4 }} />
      </div>
    </div>
  );
}
