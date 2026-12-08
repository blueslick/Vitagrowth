'use client';
import { theme } from './theme';
import useCountUp from './useCountUp';

type Props = { eaten: number; target: number; size?: number };

export default function CalorieRing({ eaten, target, size = 140 }: Props) {
  const r = 52, c = 2 * Math.PI * r;
  const shown = useCountUp(eaten);
  const pct = target > 0 ? Math.min(shown / target, 1) : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${Math.round(eaten)} of ${target} kcal`}>
      <circle cx="60" cy="60" r={r} style={{ stroke: theme.line }} strokeWidth={9} fill="none" />
      <circle cx="60" cy="60" r={r} style={{ stroke: theme.good }} strokeWidth={9} fill="none"
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 60 60)" />
      <text x="60" y="58" textAnchor="middle" style={{ fill: theme.text, fontFamily: theme.font }} fontSize={22} fontWeight={800}>{Math.round(shown).toLocaleString()}</text>
      <text x="60" y="76" textAnchor="middle" style={{ fill: theme.muted, fontFamily: theme.font }} fontSize={11}>of {target.toLocaleString()} kcal</text>
    </svg>
  );
}
