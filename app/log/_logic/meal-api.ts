// Calls POST /api/meal-scan (T06, Dan). The route is on main, so the real call is used.
// Set USE_LOCAL_STUB = true to test the screens offline; the stub below has the same reply shape.
import type { Meal } from '@/lib/types';
import type { MealIngredient, MealNumbers, Portion } from '@/lib/prompts';

export type MealEstimate = Pick<Meal, 'name' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'> & {
  confidence?: 'low' | 'medium' | 'high';
  // T39: share of the full meal on the plate (0.1-1) and the whole-meal numbers when it looks partly eaten.
  portion_visible?: number;
  full_meal?: MealNumbers;
  // T40: display only, never saved.
  ingredients?: MealIngredient[];
};
export type MealScanReply = MealEstimate | { error: 'not_food' } | { error: 'manual' };
export interface MealScanInput { imageBase64?: string; text?: string; portion?: Portion }

const USE_LOCAL_STUB = false;

export async function requestMealScan(input: MealScanInput): Promise<MealScanReply> {
  if (USE_LOCAL_STUB) return stubMealScan(input);
  const res = await fetch('/api/meal-scan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`meal-scan returned ${res.status}`);
  return (await res.json()) as MealScanReply;
}

// Local stand-in with the same reply shape. Test words in text:
// "rock" -> not_food, "manual" -> manual fallback, "half" -> partly eaten with a full-meal estimate.
// Anything else gets a fixed estimate.
async function stubMealScan(input: MealScanInput): Promise<MealScanReply> {
  await new Promise((r) => setTimeout(r, 400));
  const text = (input.text ?? '').trim();
  if (!input.imageBase64 && text === '') return { error: 'not_food' };
  const lower = text.toLowerCase();
  if (lower.includes('rock')) return { error: 'not_food' };
  if (lower.includes('manual')) return { error: 'manual' };
  const ingredients: MealIngredient[] = [
    { name: 'Rice', amount: '1 cup', kcal: 240, protein_g: 5, carbs_g: 52, fat_g: 1 },
    { name: 'Chicken', amount: '100 g', kcal: 230, protein_g: 24, carbs_g: 0, fat_g: 14 },
    { name: 'Cucumber', amount: '4 slices', kcal: 10, protein_g: 0, carbs_g: 2, fat_g: 0 },
  ];
  const half = lower.includes('half');
  return {
    name: text || 'Photo meal',
    kcal: half ? 260 : 520,
    protein_g: half ? 14 : 28,
    carbs_g: half ? 28 : 55,
    fat_g: half ? 9 : 18,
    confidence: 'low',
    portion_visible: half ? 0.5 : 1,
    ...(half ? { full_meal: { kcal: 520, protein_g: 28, carbs_g: 55, fat_g: 18 } } : {}),
    ingredients,
  };
}
