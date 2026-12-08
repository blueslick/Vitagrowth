// Expected weight change for a plan (build spec: Logic rules, 7,700 kcal per kg).
// Uses the plan's real daily deficit, so the 1,200 / 1,500 floor is counted. Code decides this number.
import type { Plan, Profile } from '../types';
import { maintenanceKcal } from './plan.ts';

const KCAL_PER_KG = 7700;

/**
 * Expected kg lost over the plan: (maintenance minus calorie target) x days / 7700, to 1 decimal.
 * Zero outside deficit mode. Negative only if the floor pushes the target above maintenance (a gain).
 */
export function expectedKgLost(profile: Profile, plan: Plan): number {
  if (plan.mode !== 'deficit') return 0;
  const dailyDeficit = maintenanceKcal(profile) - plan.calorieTarget;
  return Math.round(((dailyDeficit * plan.days) / KCAL_PER_KG) * 10) / 10;
}
