// STUB by Keat (Track B) so the app builds from minute 0.
// Abby owns lib/rules/*: replace this file's contents (or delete it and keep
// the same four exports from lib/rules/index.ts). Signatures match the contract.
import type { Checkin, Plan, Profile, Quest, Readiness } from '../types';

export function calcPlan(profile: Profile): Plan {
  // STUB: fixed value in the right shape.
  return {
    mode: 'deficit', calorieTarget: 1450, sleepTargetHours: 8,
    startDate: new Date().toISOString().slice(0, 10), days: profile.days,
  };
}

export function getReadiness(c: Checkin): Readiness {
  if (c.sleepHours < 6 || c.mood <= 2 || c.energy === 'low') return 'low';
  if (c.sleepHours >= 7 && c.mood >= 4) return 'high';
  return 'medium';
}

export function getQuests(readiness: Readiness, _plan: Plan): Quest[] {
  const move = readiness === 'high' ? 30 : readiness === 'medium' ? 20 : 10;
  return [
    { id: 'move', title: `Move for ${move} minutes`, target: move, unit: 'minutes' },
    { id: 'eat', title: `Log ${readiness === 'low' ? 2 : 3} meals`, target: readiness === 'low' ? 2 : 3, unit: 'meals' },
    readiness === 'low'
      ? { id: 'mind', title: 'Check in and breathe for 2 minutes', target: 1, unit: 'checkin', needsBreathing: true }
      : { id: 'mind', title: 'Check in', target: 1, unit: 'checkin' },
  ];
}

export { scoreDay } from "./score";
