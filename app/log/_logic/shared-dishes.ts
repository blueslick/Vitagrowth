// Portion logic for the Shared dishes screen (T41, Dan). Pure functions, no imports, so
// `node --test` can run them. Code decides every number here; Claude only estimates each dish.

export interface DishFigures {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}
export interface SharedDish extends DishFigures {
  name: string;
}

export const DEFAULT_PEOPLE = 2;
export const MAX_PEOPLE = 20;
// Portions move in quarters of a dish. The recommendation never goes below one quarter,
// because the 0.1 floor rounds up to the smallest quarter that can be shown.
export const PORTION_STEP = 0.25;
export const MIN_SHARE = 0.1;
export const MAX_SHARE = 1;
// This meal should take at most about this much of today's remaining calories.
export const MEAL_SHARE_OF_REMAINING = 0.4;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// A usable headcount: a whole number from 1 to 20, otherwise the default of 2.
export function cleanPeople(people: unknown): number {
  if (typeof people !== 'number' || !Number.isInteger(people)) return DEFAULT_PEOPLE;
  return people >= 1 && people <= MAX_PEOPLE ? people : DEFAULT_PEOPLE;
}

// Nearest quarter, between one quarter and a whole dish.
function toQuarter(share: number): number {
  return clamp(Math.round(share / PORTION_STEP) * PORTION_STEP, PORTION_STEP, MAX_SHARE);
}

// The user's portion of each dish: an equal share (1 / people), scaled down for every dish
// by the same factor when the meal would take more than about 40% of the calories left today.
// Each share stays between 0.1 and 1 of a dish, then rounds to a quarter (so about, not exact).
export function recommendPortions(
  dishes: readonly Pick<SharedDish, 'kcal'>[],
  people: number | null | undefined,
  remainingKcal: number,
): number[] {
  const equal = 1 / cleanPeople(people);
  const mealKcal = dishes.reduce((s, d) => s + Math.max(0, d.kcal), 0) * equal;
  const remaining = Number.isFinite(remainingKcal) ? Math.max(0, remainingKcal) : 0;
  const budget = MEAL_SHARE_OF_REMAINING * remaining;
  const scale = mealKcal > budget && mealKcal > 0 ? budget / mealKcal : 1;
  const share = toQuarter(clamp(equal * scale, MIN_SHARE, MAX_SHARE));
  return dishes.map(() => share);
}

// Moves a portion one quarter up or down, between 0 (skip this dish) and a whole dish.
export function stepPortion(portion: number, direction: 1 | -1): number {
  const next = Math.round(portion / PORTION_STEP) * PORTION_STEP + direction * PORTION_STEP;
  return clamp(next, 0, MAX_SHARE);
}

// Figures for one portion of a dish, as whole numbers.
export function scaleDish(dish: DishFigures, portion: number): DishFigures {
  return {
    kcal: Math.round(dish.kcal * portion),
    protein_g: Math.round(dish.protein_g * portion),
    carbs_g: Math.round(dish.carbs_g * portion),
    fat_g: Math.round(dish.fat_g * portion),
  };
}

// Totals of the rounded per-dish figures, so the numbers on screen add up.
export function totalsFor(dishes: readonly DishFigures[], portions: readonly number[]): DishFigures {
  const total: DishFigures = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  dishes.forEach((dish, i) => {
    const s = scaleDish(dish, portions[i] ?? 0);
    total.kcal += s.kcal;
    total.protein_g += s.protein_g;
    total.carbs_g += s.carbs_g;
    total.fat_g += s.fat_g;
  });
  return total;
}

// "1/4", "1/2", "3/4" and "1" (a whole dish). 0 means the dish is skipped.
export function formatPortion(portion: number): string {
  const quarters = Math.round(clamp(portion, 0, MAX_SHARE) / PORTION_STEP);
  return ['0', '1/4', '1/2', '3/4', '1'][quarters];
}

export function portionsDiffer(a: readonly number[], b: readonly number[]): boolean {
  return a.length !== b.length || a.some((p, i) => p !== b[i]);
}

// One meal name for the log: "Shared: 1/4 Sambal kangkong, 1/2 Steamed fish". Dishes at 0 are left out.
// Cut to maxLength with an ellipsis so it passes the meal name limit.
export function buildMealName(
  dishes: readonly Pick<SharedDish, 'name'>[],
  portions: readonly number[],
  maxLength = 80,
): string {
  const parts = dishes
    .map((d, i) => ({ name: d.name.trim(), portion: portions[i] ?? 0 }))
    .filter((d) => d.portion > 0 && d.name !== '')
    .map((d) => `${formatPortion(d.portion)} ${d.name}`);
  const name = `Shared: ${parts.join(', ')}`;
  return name.length <= maxLength ? name : `${name.slice(0, maxLength - 1).trimEnd()}…`;
}

// ---- Meal time (T44) ----
// lib/types.ts has no slot field, so the slot goes in front of each saved meal's name: "Lunch: Chicken rice".
export const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

// The slot to preselect for an hour of the day (0-23): breakfast until 10:59, lunch until 14:59,
// a snack until 16:59, dinner until 21:59, then a snack again.
export function defaultSlot(hour: number): MealSlot {
  if (hour >= 5 && hour < 11) return 'Breakfast';
  if (hour >= 11 && hour < 15) return 'Lunch';
  if (hour >= 15 && hour < 17) return 'Snack';
  if (hour >= 17 && hour < 22) return 'Dinner';
  return 'Snack';
}

// "Lunch: Chicken rice", cut to maxLength with an ellipsis. A shared dish passes its portion,
// for example "Dinner: 1/4 Steamed fish"; leave it empty for a whole item.
export function slotMealName(slot: MealSlot, name: string, portionLabel = '', maxLength = 80): string {
  const full = `${slot}: ${portionLabel ? `${portionLabel} ` : ''}${name.trim()}`;
  return full.length <= maxLength ? full : `${full.slice(0, maxLength - 1).trimEnd()}…`;
}
