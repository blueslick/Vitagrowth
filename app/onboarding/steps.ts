// Onboarding form state, validation and conversion to a Profile (T23, Shaurya).
// Numbers typed by the user stay strings in the draft until they are valid.
import type { Activity, Goal, Obstacle, Profile, Sex } from '@/lib/types';

export const TOTAL_STEPS = 6;

export const LIMITS = {
  age: { min: 10, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 250 },
  sleep: { min: 4, max: 10, step: 0.5 },
  nameMaxLength: 30,
} as const;

export interface Draft {
  name: string;
  age: string;
  sex: Sex | null;
  heightCm: string;
  weightKg: string;
  activity: Activity | null;
  goal: Goal | null;
  days: 30 | 60 | 90;
  usualSleepHours: number;
  obstacle: Obstacle | null;
}

/** Pre-fills from the saved profile (seed user Maya on first visit). Blank when there is none. */
export function draftFrom(p: Profile | null): Draft {
  return {
    name: p?.name ?? '',
    age: p ? String(p.age) : '',
    sex: p?.sex ?? null,
    heightCm: p ? String(p.heightCm) : '',
    weightKg: p ? String(p.weightKg) : '',
    activity: p?.activity ?? null,
    goal: p?.goal ?? null,
    days: p?.days ?? 30,
    usualSleepHours: p?.usualSleepHours ?? 7,
    obstacle: p?.obstacle ?? null,
  };
}

const toNumber = (s: string) => (s.trim() === '' ? NaN : Number(s));
const inRange = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;

/** Message for the first problem on one step (1-based), or null when the step is valid. */
export function validateStep(step: number, d: Draft): string | null {
  switch (step) {
    case 1:
      return d.goal ? null : 'Pick the goal that fits you best.';
    case 2:
      return d.days === 30 || d.days === 60 || d.days === 90 ? null : 'Pick 30, 60 or 90 days.';
    case 3: {
      const name = d.name.trim();
      if (!name) return 'Add your first name.';
      if (name.length > LIMITS.nameMaxLength) return `Keep your name under ${LIMITS.nameMaxLength} characters.`;
      const age = toNumber(d.age);
      if (!Number.isInteger(age) || !inRange(age, LIMITS.age.min, LIMITS.age.max))
        return `Age must be a whole number from ${LIMITS.age.min} to ${LIMITS.age.max}.`;
      if (!d.sex) return 'Pick one of the two options.';
      if (!inRange(toNumber(d.heightCm), LIMITS.heightCm.min, LIMITS.heightCm.max))
        return `Height must be between ${LIMITS.heightCm.min} and ${LIMITS.heightCm.max} cm.`;
      if (!inRange(toNumber(d.weightKg), LIMITS.weightKg.min, LIMITS.weightKg.max))
        return `Weight must be between ${LIMITS.weightKg.min} and ${LIMITS.weightKg.max} kg.`;
      return null;
    }
    case 4:
      return d.activity ? null : 'Pick the option closest to your week.';
    case 5:
      return inRange(d.usualSleepHours, LIMITS.sleep.min, LIMITS.sleep.max)
        ? null : `Sleep must be between ${LIMITS.sleep.min} and ${LIMITS.sleep.max} hours.`;
    case 6:
      return d.obstacle ? null : 'Pick the one that fits best.';
    default:
      return null;
  }
}

/** First invalid step with its message, or null when all steps are valid. */
export function firstError(d: Draft): { step: number; message: string } | null {
  for (let step = 1; step <= TOTAL_STEPS; step++) {
    const message = validateStep(step, d);
    if (message) return { step, message };
  }
  return null;
}

/** The Profile for a fully valid draft, or null. */
export function toProfile(d: Draft): Profile | null {
  if (firstError(d) || !d.sex || !d.activity || !d.goal || !d.obstacle) return null;
  return {
    name: d.name.trim(),
    age: toNumber(d.age),
    sex: d.sex,
    heightCm: toNumber(d.heightCm),
    weightKg: toNumber(d.weightKg),
    activity: d.activity,
    goal: d.goal,
    days: d.days,
    usualSleepHours: d.usualSleepHours,
    obstacle: d.obstacle,
  };
}
