// Monthly plan numbers: derived from the saved plan and the log. Code decides every number.
import { shiftDate } from '@/lib/dates';
import { scoreDay } from '@/lib/rules';
import { entriesOn, questsOn } from '@/lib/store';
import type { AppState } from '@/lib/types';

export const MONTH_DAYS = 30;

export type DayStatus = 'kept' | 'logged' | 'missed' | 'open' | 'upcoming';

export interface PlanDay {
  date: string;
  day: number; // day of the plan, starting at 1
  isToday: boolean;
  status: DayStatus; // 'open' is today before it counts
}

export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Day of the plan that `date` falls on, counting the start date as day 1. */
export function planDayOf(startDate: string, date: string): number {
  return Math.round((parseDate(date).getTime() - parseDate(startDate).getTime()) / 86_400_000) + 1;
}

export function monthCount(planDays: number): number {
  return Math.max(1, Math.ceil(planDays / MONTH_DAYS));
}

/** The 30-day block of the plan numbered `month` (0 is the first). */
export function monthDays(state: AppState, month: number, today: string): PlanDay[] {
  const { startDate, days } = state.plan;
  const first = month * MONTH_DAYS + 1;
  const length = Math.max(0, Math.min(MONTH_DAYS, days - first + 1));
  return Array.from({ length }, (_, i) => {
    const day = first + i;
    const date = shiftDate(startDate, day - 1);
    const isToday = date === today;
    let status: DayStatus = 'upcoming';
    if (date <= today) {
      const entries = entriesOn(state, date);
      if (scoreDay(entries, questsOn(state, date)).streakCounts) status = 'kept';
      else if (isToday) status = 'open';
      else status = entries.length > 0 ? 'logged' : 'missed';
    }
    return { date, day, isToday, status };
  });
}

/** Whether plan week `week` (days 7w-6 to 7w) is complete: all seven days kept or logged. */
export function weekComplete(state: AppState, week: number, today: string): boolean {
  const first = (week - 1) * 7 + 1;
  const last = week * 7;
  // A week can straddle two plan months (days 29 to 35), so read every month it touches.
  const inWeek: PlanDay[] = [];
  for (let m = Math.floor((first - 1) / MONTH_DAYS); m <= Math.floor((last - 1) / MONTH_DAYS); m++) {
    inWeek.push(...monthDays(state, m, today).filter((d) => d.day >= first && d.day <= last));
  }
  return inWeek.length === 7 && inWeek.every((d) => d.status === 'kept' || d.status === 'logged');
}

export interface MonthStats {
  kept: number;
  counted: number; // days that can be judged: past days, plus today once it counts
  checkins: number;
  sleepAvg: number | null;
  sleepOnTarget: number;
  mealDays: number; // finished days with at least one meal
  kcalAvg: number | null;
  kcalOnTarget: number; // finished days at or under the calorie target
  moveMinutes: number;
}

export function monthStats(state: AppState, days: PlanDay[]): MonthStats {
  const { calorieTarget, sleepTargetHours } = state.plan;
  const sleeps: number[] = [];
  const kcals: number[] = [];
  let moveMinutes = 0;
  for (const d of days) {
    if (d.status === 'upcoming') continue;
    let sleep: number | null = null;
    let kcal: number | null = null;
    for (const e of entriesOn(state, d.date)) {
      if (e.type === 'checkin') sleep = e.data.sleepHours; // last check-in of the day wins
      if (e.type === 'meal') kcal = (kcal ?? 0) + e.data.kcal;
      if (e.type === 'activity') moveMinutes += e.data.minutes;
    }
    if (sleep !== null) sleeps.push(sleep);
    // Today is left out: a half-logged day would always look under target.
    if (kcal !== null && !d.isToday) kcals.push(kcal);
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    kept: days.filter((d) => d.status === 'kept').length,
    counted: days.filter((d) => d.status !== 'upcoming' && d.status !== 'open').length,
    checkins: sleeps.length,
    sleepAvg: avg(sleeps),
    sleepOnTarget: sleeps.filter((s) => s >= sleepTargetHours).length,
    mealDays: kcals.length,
    kcalAvg: avg(kcals),
    kcalOnTarget: kcals.filter((k) => k <= calorieTarget).length,
    moveMinutes,
  };
}
