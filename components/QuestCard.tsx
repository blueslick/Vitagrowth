import { theme } from './theme';

type QuestId = 'move' | 'eat' | 'mind';
type Props = {
  id: QuestId;
  title: string;
  progress: number;
  target: number;
  unit: 'minutes' | 'meals' | 'checkin';
  done?: boolean;
  highlight?: boolean;
  detail?: string;
  onClick?: () => void;
  // T36: false hides the progress bar (plan preview has no progress yet). Default true.
  showBar?: boolean;
};

const questColor: Record<QuestId, string> = { move: theme.good, eat: theme.hot, mind: theme.info };

const questIcon: Record<QuestId, string> = {
  move: 'M3 12h4l3-8 4 16 3-8h4',
  eat: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-4 5-4 9h4',
  mind: 'M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.500-7 10-7 10z',
};

const progressText = (p: number, t: number, unit: Props['unit']) =>
  unit === 'checkin' ? (p >= t ? 'Done' : 'To do') : `${Math.round(p)} / ${t} ${unit === 'minutes' ? 'min' : 'meals'}`;

export default function QuestCard({ id, title, progress, target, unit, done, highlight, detail, onClick, showBar = true }: Props) {
  const filled = highlight && !done;
  // T36: share of the target done so far, full when the quest is done.
  const pct = done ? 100 : target > 0 ? Math.max(0, Math.min(100, (progress / target) * 100)) : 0;
  const status = detail ?? progressText(progress, target, unit);
  // T36: the bar is aria-hidden (a progressbar inside a button is not announced), so the progress text goes in the button's name.
  return (
    <button
      onClick={onClick}
      aria-label={`${title}, ${status}`}
      className="q-card"
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', marginTop: 10,
        borderRadius: theme.radius, fontSize: 15, fontWeight: 800, fontFamily: 'inherit', textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
        border: 'none', boxShadow: 'var(--shadow)',
        background: filled ? theme.good : theme.card,
        color: filled ? theme.onGood : theme.text,
      }}
    >
      <span aria-hidden="true" style={{
        width: 40, height: 40, borderRadius: 999, flex: 'none', display: 'grid', placeItems: 'center',
        color: filled ? theme.onGood : questColor[id],
        background: `color-mix(in srgb, ${filled ? theme.onGood : questColor[id]} 16%, transparent)`,
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={questIcon[id]} /></svg>
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ flex: 1 }}>
            {done && <span className="q-tick" aria-hidden="true">✓ </span>}{title}
          </span>
          <span style={{ color: filled ? theme.onGood : done ? theme.good : theme.muted, whiteSpace: 'nowrap' }}>
            {status}
          </span>
        </span>
        {showBar && (
          <span className="q-bar" aria-hidden="true"
            style={{ background: filled ? `color-mix(in srgb, ${theme.onGood} 30%, transparent)` : theme.line }}>
            <span className="q-bar-fill"
              style={{ width: `${pct}%`, background: filled ? theme.onGood : done ? theme.good : questColor[id] }} />
          </span>
        )}
      </span>
    </button>
  );
}
