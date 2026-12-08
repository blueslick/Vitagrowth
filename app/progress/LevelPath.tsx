// Level path (T37): the plan days as a winding vertical path of round nodes, the other view of the tracker.
// Layout and styling only. Statuses come from monthDays and week completion from weekComplete (month.ts).
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { theme } from '@/components';
import { parseDate, type DayStatus, type PlanDay } from './month';

const ROW = 64; // px from one node to the next
const BAND = 30; // room above a Week N marker
const NODE = 44;
const TODAY_NODE = 56;
const WEEK_NODE = 60; // every 7th plan day
const SWING = 18; // how far the path winds either side of the centre, in % of the width (about 60px on a phone)
const PERIOD = 8; // the path repeats every 8 days: 0, +40, +60, +40, 0, -40, -60, -40 px

const WORDS: Record<DayStatus, string> = {
  kept: 'kept', logged: 'logged, not kept', missed: 'missed', open: 'in progress', upcoming: 'coming up',
};

const NODE_STYLE: Record<DayStatus, CSSProperties> = {
  kept: { background: theme.good, color: theme.onGood, border: `3px solid ${theme.good}` },
  logged: { background: theme.card, color: theme.mid, border: `3px solid ${theme.mid}` },
  missed: { background: theme.line, color: theme.text, border: `3px solid ${theme.line}` },
  open: { background: theme.card, color: theme.text, border: `3px solid ${theme.text}` },
  upcoming: { background: theme.card, color: theme.muted, border: `2px dashed ${theme.muted}` },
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

const DOT = <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 999, background: 'currentColor' }} />;

/** The node's look for a day. A Week node is filled only once its whole week is done. */
function nodeLook(status: DayStatus, dayNo: number, isWeek: boolean, weekDone: boolean): { style: CSSProperties; content: ReactNode } {
  if (isWeek && weekDone) return { style: NODE_STYLE.kept, content: TICK };
  if (isWeek && status === 'kept') return { style: { background: theme.card, color: theme.good, border: `3px solid ${theme.good}` }, content: TICK };
  if (status === 'kept') return { style: NODE_STYLE.kept, content: TICK };
  if (status === 'logged') return { style: NODE_STYLE.logged, content: DOT };
  if (status === 'upcoming') return { style: NODE_STYLE.upcoming, content: LOCK };
  return { style: NODE_STYLE[status], content: dayNo }; // missed, open
}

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
    return { day, band, cy, x: 50 + SWING * Math.sin((2 * Math.PI * (day.day - 1)) / PERIOD) };
  });
  return { spots, height: y };
}

const isDone = (s: DayStatus) => s === 'kept' || s === 'logged';

/** One smooth S-curve between two node centres, with vertical tangents. */
function curve(a: Spot, b: Spot): string {
  const mid = (a.cy + b.cy) / 2;
  return `M${a.x} ${a.cy} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.cy}`;
}

export default function LevelPath({ days, weekDone }: { days: PlanDay[]; weekDone: (week: number) => boolean }) {
  const { spots, height } = layout(days);
  const todayRef = useRef<HTMLSpanElement>(null);

  // Bring today's node into view once, when the path opens. Smooth only when motion is allowed.
  useEffect(() => {
    const el = todayRef.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, []);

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
            const isWeek = day.day % 7 === 0;
            const week = day.day / 7;
            const done = isWeek && weekDone(week);
            const size = isWeek ? WEEK_NODE : isToday ? TODAY_NODE : NODE;
            const top = band + ROW / 2;
            const { style, content } = nodeLook(status, day.day, isWeek, done);
            const label = `Day ${day.day}, ${short(day.date)}${isToday ? ', today' : ''}: ${WORDS[status]}`
              + (isWeek ? `. Week ${week} ${done ? 'complete' : 'not complete'}` : '');
            const sideTag: CSSProperties = x < 50
              ? { left: `calc(${x}% + ${size / 2 + 10}px)` }
              : { right: `calc(${100 - x}% + ${size / 2 + 10}px)` };
            return (
              <li key={day.date} style={{ position: 'relative', height: band + ROW }}>
                {isWeek && (
                  <span aria-hidden="true" style={{
                    position: 'absolute', top: (BAND - 22) / 2, left: `${x}%`, transform: 'translateX(-50%)',
                    height: 22, padding: '0 10px', borderRadius: 999, background: theme.card,
                    border: `1px solid ${theme.line}`, fontSize: 12, fontWeight: 800, color: theme.muted,
                    lineHeight: '20px', whiteSpace: 'nowrap',
                  }}>
                    Week {week}
                  </span>
                )}
                {isToday && (
                  <span aria-hidden="true" style={{
                    ...sideTag, position: 'absolute', top, transform: 'translateY(-50%)',
                    padding: '2px 8px', borderRadius: 999, background: theme.card, border: `1px solid ${theme.line}`,
                    fontSize: 12, fontWeight: 800, color: theme.text, lineHeight: '18px', whiteSpace: 'nowrap',
                  }}>
                    Today
                  </span>
                )}
                <span
                  ref={isToday ? todayRef : undefined}
                  role="img"
                  aria-label={label}
                  aria-current={isToday ? 'date' : undefined}
                  title={label}
                  style={{
                    ...style,
                    position: 'absolute', left: `${x}%`, top, width: size, height: size,
                    transform: 'translate(-50%, -50%)', borderRadius: 999, display: 'grid', placeItems: 'center',
                    boxSizing: 'border-box', fontSize: 14, fontWeight: 800, fontVariantNumeric: 'tabular-nums',
                    ...(isToday ? { boxShadow: `0 0 0 3px ${theme.bg}, 0 0 0 5px ${theme.text}` } : null),
                  }}
                >
                  {content}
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
      <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 12, color: theme.muted }}>
        Big nodes close each week. They fill when all seven days are kept or logged.
      </p>
    </div>
  );
}
