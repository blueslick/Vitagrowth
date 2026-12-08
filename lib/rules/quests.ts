// Daily quests by readiness (build spec: "Quests: getQuests").
// Eat rewards logging only. No quest depends on eating less.
import type { Plan, Quest, Readiness } from '../types';

const TARGETS: Record<Readiness, { move: number; meals: number }> = {
  high: { move: 30, meals: 3 },
  medium: { move: 20, meals: 3 },
  low: { move: 10, meals: 2 },
};

/** Move minutes on a medium day before any adaptive change (T42). */
export const DEFAULT_MOVE_BASE = TARGETS.medium.move;

/**
 * Move minutes for a readiness. Without plan.moveBaseMinutes this is the original 30 / 20 / 10.
 * With it (set by adaptPlan), the medium day uses that base, a high day adds 10, and a low day stays at 10.
 */
function moveMinutes(readiness: Readiness, plan: Plan): number {
  const base = plan.moveBaseMinutes;
  if (base === undefined || base === DEFAULT_MOVE_BASE) return TARGETS[readiness].move;
  if (readiness === 'high') return base + 10;
  if (readiness === 'medium') return base;
  return Math.min(TARGETS.low.move, base);
}

export function getQuests(readiness: Readiness, plan: Plan): Quest[] {
  const move = moveMinutes(readiness, plan);
  const { meals } = TARGETS[readiness];
  const mind: Quest = readiness === 'low'
    ? { id: 'mind', title: 'Check in and breathe for 2 minutes', target: 1, unit: 'checkin', needsBreathing: true }
    : { id: 'mind', title: 'Check in', target: 1, unit: 'checkin' };

  return [
    { id: 'move', title: `Move for ${move} minutes`, target: move, unit: 'minutes' },
    { id: 'eat', title: `Log ${meals} meals`, target: meals, unit: 'meals' },
    mind,
  ];
}
