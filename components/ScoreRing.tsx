import { theme, readinessColor, type Readiness } from './theme';

type Props = { score: number; readiness: Readiness; label?: string; size?: number };

// Big hero number in a ring, coloured by readiness band.
export default function ScoreRing({ score, readiness, label = 'READINESS', size = 160 }: Props) {
  const r = 50, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(score, 100)) / 100;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${label} ${Math.round(score)}, ${readiness}`}>
      <circle cx="60" cy="60" r={r} style={{ stroke: theme.line }} strokeWidth={10} fill="none" />
      <circle cx="60" cy="60" r={r} style={{ stroke: readinessColor[readiness], transition: 'stroke-dashoffset 0.6s ease, stroke 0.3s' }}
        strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 60 60)" />
      <text x="60" y="63" textAnchor="middle" style={{ fill: theme.text, fontFamily: theme.font }} fontSize={34} fontWeight={800}>{Math.round(score)}</text>
      <text x="60" y="80" textAnchor="middle" style={{ fill: theme.muted, fontFamily: theme.font }} fontSize={8} fontWeight={600} letterSpacing={1}>{label}</text>
    </svg>
  );
}
