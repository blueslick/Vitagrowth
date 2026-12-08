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
};

const questColor: Record<QuestId, string> = { move: theme.good, eat: theme.hot, mind: theme.info };

const progressText = (p: number, t: number, unit: Props['unit']) =>
  unit === 'checkin' ? (p >= t ? 'Done' : 'To do') : `${Math.round(p)} / ${t} ${unit === 'minutes' ? 'min' : 'meals'}`;

export default function QuestCard({ id, title, progress, target, unit, done, highlight, detail, onClick }: Props) {
  const filled = highlight && !done;
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', marginTop: 6,
        borderRadius: theme.radius, fontSize: 14, fontWeight: 600, fontFamily: 'inherit', textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default', border: 'none',
        background: filled ? theme.good : theme.card,
        color: filled ? theme.onGood : theme.text,
      }}
    >
      <span style={{ width: 10, height: 10, borderRadius: 999, background: filled ? theme.onGood : questColor[id], flex: 'none' }} aria-hidden="true" />
      <span style={{ flex: 1 }}>{done ? '✓ ' : ''}{title}</span>
      <span style={{ color: filled ? theme.onGood : done ? theme.good : theme.muted }}>
        {detail ?? progressText(progress, target, unit)}
      </span>
    </button>
  );
}
