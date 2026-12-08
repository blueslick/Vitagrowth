import type { Readiness } from './theme';

type Props = { readiness?: Readiness; streak?: number; size?: number };

// Original mascot. Droops on low days but keeps its leaves: a lighter day still counts.
export default function Sprout({ readiness = 'medium', streak = 0, size = 48 }: Props) {
  const tilt = readiness === 'low' ? 35 : readiness === 'medium' ? 15 : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={`Sprout, ${readiness} day`}>
      <g transform={`rotate(${readiness === 'low' ? 12 : 0} 20 22)`}>
        <path d="M20 22 V13" style={{ stroke: 'var(--leaf)' }} strokeWidth={2.5} />
        <ellipse cx="14" cy="12" rx="6" ry="3.2" style={{ fill: 'var(--leaf)' }} transform={`rotate(${-25 + tilt} 14 12)`} />
        <ellipse cx="26" cy="10" rx="6" ry="3.2" style={{ fill: 'var(--leaf)', opacity: 0.65 }} transform={`rotate(${25 + tilt} 26 10)`} />
        {streak >= 6 && <ellipse cx="20" cy="6" rx="3" ry="4.5" style={{ fill: 'var(--leaf)' }} />}
      </g>
      <path d="M10 22 H30 L27.5 36 H12.5 Z" style={{ fill: 'var(--pot)' }} />
      <circle cx="17" cy="28" r="1.5" style={{ fill: 'var(--pot-face)' }} />
      <circle cx="23" cy="28" r="1.5" style={{ fill: 'var(--pot-face)' }} />
      {readiness === 'high' && <path d="M17 31.5 Q20 34 23 31.5" style={{ stroke: 'var(--pot-face)' }} strokeWidth={1.3} fill="none" />}
    </svg>
  );
}
