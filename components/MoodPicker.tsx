import { theme } from './theme';

type Mood = 1 | 2 | 3 | 4 | 5;
type Props = { value?: Mood; onChange: (m: Mood) => void };

const mouths: Record<Mood, string> = {
  1: 'M13 27 Q20 21 27 27', 2: 'M13 26 Q20 23 27 26', 3: 'M13 25 H27', 4: 'M13 24 Q20 28 27 24', 5: 'M12 23 Q20 31 28 23',
};
const names: Record<Mood, string> = { 1: 'Awful', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };
// Selected face takes its band colour: 1-2 red, 3 yellow, 4-5 green.
const moodColor = (m: Mood) => (m <= 2 ? theme.low : m === 3 ? theme.mid : theme.good);

export default function MoodPicker({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="Mood" style={{ display: 'flex', gap: 6 }}>
      {([1, 2, 3, 4, 5] as Mood[]).map((m) => {
        const on = value === m;
        const ink = on ? theme.onGood : theme.muted;
        return (
          <button key={m} role="radio" aria-checked={on} aria-label={names[m]} onClick={() => onChange(m)}
            style={{
              flex: 1, display: 'grid', justifyItems: 'center', gap: 2, padding: '10px 0 8px', borderRadius: theme.radius, cursor: 'pointer', fontFamily: 'inherit', border: 'none',
              background: on ? moodColor(m) : theme.card,
            }}>
            <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="16" fill="none" style={{ stroke: ink }} strokeWidth={2} />
              <circle cx="15" cy="17" r="1.8" style={{ fill: on ? ink : theme.text }} />
              <circle cx="25" cy="17" r="1.8" style={{ fill: on ? ink : theme.text }} />
              <path d={mouths[m]} style={{ stroke: on ? ink : theme.text }} strokeWidth={2} fill="none" strokeLinecap="round" />
            </svg>
            <div style={{ fontSize: 11, fontWeight: 600, color: ink }}>{names[m]}</div>
          </button>
        );
      })}
    </div>
  );
}
