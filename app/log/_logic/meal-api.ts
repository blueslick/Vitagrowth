// Calls POST /api/meal-scan (Workspace A / Dan). Until that route is on main,
// USE_LOCAL_STUB stays true and requests are answered by the stub below.
// To switch: set USE_LOCAL_STUB = false. Nothing else changes.
import type { Meal } from '@/lib/types';

export type MealEstimate = Pick<Meal, 'name' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'> & {
  confidence?: 'low' | 'medium' | 'high';
};
export type MealScanReply = MealEstimate | { error: 'not_food' } | { error: 'manual' };
export interface MealScanInput { imageBase64?: string; text?: string }

const USE_LOCAL_STUB = true;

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
// "rock" -> not_food, "manual" -> manual fallback. Anything else gets a fixed estimate.
async function stubMealScan(input: MealScanInput): Promise<MealScanReply> {
  await new Promise((r) => setTimeout(r, 400));
  const text = (input.text ?? '').trim();
  if (!input.imageBase64 && text === '') return { error: 'not_food' };
  const lower = text.toLowerCase();
  if (lower.includes('rock')) return { error: 'not_food' };
  if (lower.includes('manual')) return { error: 'manual' };
  return {
    name: text || 'Photo meal',
    kcal: 520,
    protein_g: 28,
    carbs_g: 55,
    fat_g: 18,
    confidence: 'low',
  };
}
