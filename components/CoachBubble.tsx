import Sprout from './Sprout';
import { theme, type Readiness } from './theme';

type Props = { message: string; readiness?: Readiness; streak?: number; loading?: boolean };

export default function CoachBubble({ message, readiness = 'medium', streak = 0, loading }: Props) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: theme.card, borderRadius: theme.radius, padding: '10px 12px' }}>
      <div style={{ flex: 'none' }}><Sprout readiness={readiness} streak={streak} size={36} /></div>
      <div style={{ fontSize: 14, lineHeight: 1.5, color: loading ? theme.muted : theme.text }}>
        {loading ? 'Thinking about your day…' : message}
      </div>
    </div>
  );
}
