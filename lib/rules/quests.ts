// Daily quests by readiness (build spec: "Quests: getQuests").
// Eat rewards logging only. No quest depends on eating less.
import type { Plan, Quest, Readiness } from '../types';

const TARGETS: Record<Readiness, { move: number; meals: number }> = {
  high: { move: 30, meals: 3 },
  medium: { move: 20, meals: 3 },
  low: { move: 10, meals: 2 },
};

export function getQuests(readiness: Readiness, _plan: Plan): Quest[] {
  const { move, meals } = TARGETS[readiness];
  const mind: Quest = readiness === 'low'
    ? { id: 'mind', title: 'Check in and breathe for 2 minutes', target: 1, unit: 'checkin', needsBreathing: true }
    : { id: 'mind', title: 'Check in', target: 1, unit: 'checkin' };

  return [
    { id: 'move', title: `Move for ${move} minutes`, target: move, unit: 'minutes' },
    { id: 'eat', title: `Log ${meals} meals`, target: meals, unit: 'meals' },
    mind,
  ];
}
