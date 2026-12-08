// Level path (T37): the plan days as a winding vertical line of round nodes. Layout only.
// Every status comes from monthDays, so this file computes no numbers.
import type { CSSProperties } from 'react';
import { theme } from '@/components';
import { parseDate, type DayStatus, type PlanDay } from './month';

const ROW = 64; // px from one node to the next
const BAND = 32; // room above a Week N marker
const NODE = 44;
const TODAY_NODE = 58;
const SWING = 26; // how far the line winds either side of the centre, in % of the width

const NODE_STYLE: Record<DayStatus, CSSProperties> = {
  kept: { background: theme.good, color: 'var(--on-good)', border: `3px solid ${theme.good}` },
  logged: { background: theme.card, color: theme.mid, border: `3px solid ${theme.mid}` },
  missed: { background: theme.line, color: theme.muted, border: `3px solid ${theme.line}` },
  open: { background: theme.card, color: theme.text, border: `3px solid ${theme.text}` },
  upcoming: { background: theme.card, color: theme.muted, border: `2px dashed ${theme.muted}` },
};

const WORDS: Record<DayStatus, string> = {
  kept: 'kept', logged: 'logged, not kept', missed: 'missed', open: 'in progress', upcoming: 'locked, coming up',
};

const LEGEND: Array<[DayStatus, string]> = [
  ['kept', 'Kept'], ['logged', 'Logged, not kept'], ['missed', 'Missed'], ['open', 'Today'], ['upcoming', 'Coming up'],
];

const short = (date: string) => parseDate(date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });

const TICK = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
);

const LOCK = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

interface Spot {
  day: PlanDay;
  x: number; // centre, in % of the width
  band: number; // room above the node (Week N marker), 0 when none
  cy: number; // centre of the node, in px from the top of the path
}

/** Stacks the days top to bottom. Plan days 7, 14, 21... get a Week N marker above them. */
function layout(days: PlanDay[]): { spots: Spot[]; height: number } {
  let y = 0;
  const spots = days.map((day) => {
    const band = day.day % 7 === 0 ? BAND : 0;
    const cy = y + band + ROW / 2;
    y += band + ROW;
    return { day, band, cy, x: 50 + SWING * Math.sin(((day.day - 1) * Math.PI) / 3) };
  });
  return { spots, height: y };
}

const isDone = (s: DayStatus) => s === 'kept' || s === 'logged';

/** One smooth S-curve between two node centres, with vertical tangents. */
function curve(a: Spot, b: Spot): string {
  const mid = (a.cy + b.cy) / 2;
  return `M${a.x} ${a.cy} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.cy}`;
}

export default function LevelPath({ days }: { days: PlanDay[] }) {
  const { spots, height } = layout(days);

  return (
    <div>
      <div style={{ position: 'relative', height }}>
        <svg aria-hidden="true" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height, overflow: 'visible' }}>
          {spots.slice(1).map((b, i) => {
            const a = spots[i];
            const done = isDone(a.day.status) && isDone(b.day.status);
            return (
              <path key={b.day.date} d={curve(a, b)} fill="none"
                stroke={done ? theme.good : theme.muted} strokeOpacity={done ? 1 : 0.35}
                strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke"
                strokeDasharray={b.day.status === 'upcoming' ? '1 11' : undefined} />
            );
          })}
        </svg>

        <ol style={{ position: 'relative', margin: 0, padding: 0, listStyle: 'none' }}>
          {spots.map(({ day, band, x }) => {
            const { status, isToday } = day;
            const size = isToday ? TODAY_NODE : NODE;
            const icon = status === 'kept' || status === 'logged' ? TICK : status === 'upcoming' ? LOCK : null;
            return (
              <li key={day.date} style={{ position: 'relative', height: band + ROW }}>
                {band > 0 && (
                  <span style={{
                    position: 'absolute', top: (BAND - 22) / 2, left: '50%', transform: 'translateX(-50%)',
                    height: 22, padding: '0 10px', borderRadius: 999, background: theme.card,
                    border: `1px solid ${theme.line}`, fontSize: 12, fontWeight: 800, color: theme.muted,
                    lineHeight: '20px', whiteSpace: 'nowrap',
                  }}>
                    Week {day.day / 7}
                  </span>
                )}
                <span
                  role="img"
                  aria-label={`Day ${day.day}, ${short(day.date)}${isToday ? ', today' : ''}: ${WORDS[status]}`}
                  aria-current={isToday ? 'date' : undefined}
                  title={`Day ${day.day}: ${WORDS[status]}`}
                  style={{
                    ...NODE_STYLE[status],
                    position: 'absolute', left: `${x}%`, top: band + ROW / 2, width: size, height: size,
                    transform: 'translate(-50%, -50%)', borderRadius: 999, display: 'grid', placeItems: 'center',
                    boxSizing: 'border-box', fontSize: 13, fontWeight: 800, fontVariantNumeric: 'tabular-nums',
                    ...(isToday ? { outline: `2px solid ${theme.text}`, outlineOffset: 3 } : null),
                  }}
                >
                  {icon ?? (status === 'missed' || status === 'open' ? day.day : null)}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 12 }}>
        {LEGEND.map(([s, label]) => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: theme.muted }}>
            <span aria-hidden="true" style={{ ...NODE_STYLE[s], width: 16, height: 16, borderRadius: 999, boxSizing: 'border-box' }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
