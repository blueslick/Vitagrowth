// Design tokens (T05, Shaurya). Light by default, dark supported.
// Values are CSS variables defined in app/globals.css, so the light/dark switch recolours everything.
export const theme = {
  bg: 'var(--bg)',
  card: 'var(--card)',
  line: 'var(--line)',
  text: 'var(--text)',
  muted: 'var(--muted)',
  good: 'var(--good)',   // green: high readiness, done, progress
  mid: 'var(--mid)',     // yellow: medium readiness
  low: 'var(--low)',     // red: low readiness
  info: 'var(--info)',   // blue: sleep, mind
  hot: 'var(--hot)',     // orange: streak
  onGood: 'var(--on-good)',
  btn: 'var(--btn)',
  onBtn: 'var(--on-btn)',
  radius: 20,
  font: "var(--font)",
} as const;

export type Readiness = 'low' | 'medium' | 'high';

export const readinessColor: Record<Readiness, string> = {
  low: theme.low,
  medium: theme.mid,
  high: theme.good,
};

export const readinessLabel: Record<Readiness, string> = {
  low: 'Light day',
  medium: 'Steady day',
  high: 'Strong day',
};

// Raw hex values, for anything that can't use CSS variables (slides, charts).
export const palette = {
  light: { bg: '#FAF7F2', card: '#FFFFFF', line: '#E9E5DB', text: '#1F2B22', muted: '#5C685E', good: '#4C7043', mid: '#9C6D0F', low: '#BC4254', info: '#3A6F92', hot: '#AD5A3E' },
  dark: { bg: '#19251F', card: '#24332B', line: '#3A4C42', text: '#F3F1EA', muted: '#ADBDB1', good: '#9CCB8B', mid: '#F0C468', low: '#F2909C', info: '#8CC4E4', hot: '#EBA085' },
} as const;
