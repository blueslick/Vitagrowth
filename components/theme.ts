// Design tokens (T05, Shaurya). Team "UI ideas" palette: dark by default, light supported.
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
  radius: 14,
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
  dark: { bg: '#0B0D10', card: '#15191E', line: '#232A31', text: '#F2F5F7', muted: '#8A96A3', good: '#2EE59D', mid: '#FFD23F', low: '#FF5470', info: '#4CC9F0', hot: '#FF6B2C' },
  light: { bg: '#F4F6F8', card: '#FFFFFF', line: '#E3E8ED', text: '#12161A', muted: '#5D6975', good: '#0FA968', mid: '#D99A00', low: '#E0344F', info: '#0B8FC0', hot: '#E85A1C' },
} as const;
