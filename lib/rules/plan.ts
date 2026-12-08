// Calorie target and sleep target (build spec: "Calorie target: calcPlan").
// Code decides every number here. Claude never does.
import type { Plan, Profile } from '../types';
import { todayStr } from '../dates.ts';

const ACTIVITY_FACTOR: Record<Profile['activity'], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};

const DEFICIT_KCAL = 500;
const ROUND_TO_KCAL = 50;
const FLOOR_KCAL: Record<Profile['sex'], number> = { male: 1500, female: 1200 };

/**
 * Maintenance calories: Mifflin-St Jeor resting energy times the activity multiplier, rounded to 50 kcal.
 * Rounding to the same 50 kcal grid as the target means the deficit is exactly 500 unless the floor applies.
 */
export function maintenanceKcal(profile: Profile): number {
  const { age, sex, heightCm, weightKg, activity } = profile;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTOR[activity];
  return Math.round(tdee / ROUND_TO_KCAL) * ROUND_TO_KCAL;
}

export function calcPlan(profile: Profile): Plan {
  const { age, sex, goal, usualSleepHours } = profile;
  const isAdult = age >= 18;

  const maintenance = maintenanceKcal(profile);

  // Under 18: no subtraction whatever the goal, and no weight-loss mode.
  const losesWeight = isAdult && goal === 'lose_weight';
  const mode: Plan['mode'] = !isAdult ? 'habits' : goal === 'lose_weight' ? 'deficit' : 'maintain';

  const raw = losesWeight ? maintenance - DEFICIT_KCAL : maintenance;
  const calorieTarget = Math.max(raw, FLOOR_KCAL[sex]);

  // Under 18: always 8 hours. Otherwise the usual sleep, kept between 7 and 9.
  const sleepTargetHours = isAdult ? Math.min(9, Math.max(7, usualSleepHours)) : 8;

  return {
    mode,
    calorieTarget,
    sleepTargetHours,
    startDate: todayStr(),
    days: profile.days,
  };
}
