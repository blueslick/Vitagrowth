// Adaptive plan (T42). Once per completed plan week, the plan can take one small, bounded step
// based on the last 7 days of logs. Code decides every number here. Claude only gets the reason as text.
import type { LogEntry, Plan, PlanChange, Profile } from '../types';
import { shiftDate } from '../dates.ts';
import { calcPlan, maintenanceKcal } from './plan.ts';
import { DEFAULT_MOVE_BASE, getQuests } from './quests.ts';
import { getReadiness } from './readiness.ts';
import { scoreDay } from './score.ts';

/** Days with at least one log entry that a week needs before anything may change. */
export const MIN_LOGGED_DAYS = 4;

export const MOVE_STEP = 5;
export const MOVE_MAX = 45;
export const MOVE_MIN = 10;
/** Raise the move base when the quest was met on at least this many days of the week. */
export const MOVE_RAISE_AT = 6;
/** Lower the move base when the quest was met on at most this many days. */
export const MOVE_LOWER_AT = 2;

export const CALORIE_STEP = 100;
/** The calorie target never rises above maintenance minus this (a deficit of at least 250). */
export const MIN_DEFICIT = 250;
/** Raise the calorie target when the user stayed within it on at most this many days with meals. */
export const CALORIE_RAISE_AT = 2;

const WEEK = 7;
const DAY_MS = 86_400_000;

function dayNumber(startDate: string, date: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(sy, sm - 1, sd)) / DAY_MS) + 1;
}

/** Plan weeks fully reached by `today` (day 7 counts as week 1), never past the plan's own length. */
function reachedWeeks(plan: Plan, today: string): number {
  return Math.max(0, Math.min(Math.floor(dayNumber(plan.startDate, today) / WEEK), Math.floor(plan.days / WEEK)));
}

/**
 * The plan as it stood on `date`. Move quest minutes change from the day an adjustment took effect,
 * so past days keep the target they were scored against and old XP and streaks never move.
 */
export function planOn(plan: Plan, changes: readonly PlanChange[] | undefined, date: string): Plan {
  const moves = (changes ?? []).filter((c) => c.field === 'moveBaseMinutes');
  if (moves.length === 0) return plan;
  moves.sort((a, b) => a.date.localeCompare(b.date));
  let base = moves[0].from;
  for (const c of moves) if (c.date <= date) base = c.to;
  return base === (plan.moveBaseMinutes ?? DEFAULT_MOVE_BASE) ? plan : { ...plan, moveBaseMinutes: base };
}

/** Whether the move quest was met on one date, using that day's readiness and the plan as it stood then. */
function moveMet(entries: LogEntry[], plan: Plan): boolean {
  let checkin: LogEntry | undefined;
  for (const e of entries) if (e.type === 'checkin') checkin = e;
  const readiness = checkin && checkin.type === 'checkin' ? getReadiness(checkin.data) : 'medium';
  return scoreDay(entries, getQuests(readiness, plan)).questsDone.includes('move');
}

/**
 * Reviews the plan once per completed plan week (day 7, 14, 21...), using the 7 finished days before `today`
 * (clipped to the plan's start). Returns the plan and the changes made, each with the reason to show.
 *
 * - Move quest: met on 6+ days, +5 min (max 45). Met on 2 or fewer, -5 min (min 10).
 * - Calorie target, deficit mode only: within target on 2 or fewer of the days with meals, +100 kcal,
 *   never above maintenance minus 250 and never lowered. Habits and maintain modes keep their calories.
 * - Nothing changes with fewer than 4 days of logs. The week is still marked as reviewed.
 * - Sleep is left alone: telling someone who sleeps badly to aim for less sleep would be wrong, so it adds no value.
 *
 * Idempotent: the returned plan records how many weeks were reviewed (plan.adaptedWeeks), so running it again
 * for the same week returns the same plan and no changes. `history` lets earlier days be judged at the
 * move target they actually had.
 */
export function adaptPlan(
  profile: Profile,
  plan: Plan,
  log: readonly LogEntry[],
  today: string,
  history?: readonly PlanChange[],
): { plan: Plan; changes: PlanChange[] } {
  const weeks = reachedWeeks(plan, today);
  if (weeks <= (plan.adaptedWeeks ?? 0)) return { plan, changes: [] };

  let next: Plan = { ...plan, adaptedWeeks: weeks };
  const changes: PlanChange[] = [];

  const dates: string[] = [];
  for (let i = WEEK; i >= 1; i--) {
    const d = shiftDate(today, -i);
    if (d >= plan.startDate) dates.push(d);
  }
  const perDay = dates.map((date) => ({ date, entries: log.filter((e) => e.date === date) }));
  const logged = perDay.filter((d) => d.entries.length > 0);
  if (logged.length < MIN_LOGGED_DAYS) return { plan: next, changes };

  // Move quest.
  const base = plan.moveBaseMinutes ?? DEFAULT_MOVE_BASE;
  const met = perDay.filter((d) => moveMet(d.entries, planOn(plan, history, d.date))).length;
  const n = perDay.length;
  let newBase = base;
  let moveReason = '';
  if (met >= MOVE_RAISE_AT) {
    newBase = Math.min(MOVE_MAX, base + MOVE_STEP);
    moveReason = `You hit your move quest on ${met} of ${n} days.`;
  } else if (met <= MOVE_LOWER_AT) {
    newBase = Math.max(MOVE_MIN, base - MOVE_STEP);
    moveReason = `You hit your move quest on ${met} of ${n} days, so it eases to keep it doable.`;
  }
  if (newBase !== base) {
    next = { ...next, moveBaseMinutes: newBase };
    changes.push({ date: today, field: 'moveBaseMinutes', from: base, to: newBase, reason: moveReason });
  }

  // Calorie target (deficit mode only).
  if (plan.mode === 'deficit') {
    const kcalDays = perDay
      .filter((d) => d.entries.some((e) => e.type === 'meal'))
      .map((d) => d.entries.reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0));
    if (kcalDays.length >= MIN_LOGGED_DAYS) {
      const within = kcalDays.filter((k) => k <= plan.calorieTarget).length;
      const ceiling = maintenanceKcal(profile) - MIN_DEFICIT;
      const raised = Math.min(plan.calorieTarget + CALORIE_STEP, ceiling);
      // Only ever raises, and never ends below the target calcPlan gave in the first place.
      if (within <= CALORIE_RAISE_AT && raised > plan.calorieTarget && raised >= calcPlan(profile).calorieTarget) {
        next = { ...next, calorieTarget: raised };
        changes.push({
          date: today, field: 'calorieTarget', from: plan.calorieTarget, to: raised,
          reason: `You stayed within ${plan.calorieTarget.toLocaleString('en-US')} kcal on ${within} of ${kcalDays.length} days, so the target moves up to be more achievable.`,
        });
      }
    }
  }

  return { plan: next, changes };
}

const META: Record<PlanChange['field'], { label: string; unit: string }> = {
  moveBaseMinutes: { label: 'Move quest', unit: 'min' },
  calorieTarget: { label: 'Calorie target', unit: 'kcal' },
};

/** Label and unit for a changed field, for the Progress card. */
export function changeMeta(field: PlanChange['field']): { label: string; unit: string } {
  return META[field];
}

/** One line of plain text for the coach, e.g. "Move quest 20 to 25 min. You hit your move quest on 6 of 7 days." */
export function describeChange(c: PlanChange): string {
  const { label, unit } = META[c.field];
  return `${label} ${c.from.toLocaleString('en-US')} to ${c.to.toLocaleString('en-US')} ${unit}. ${c.reason}`;
}
