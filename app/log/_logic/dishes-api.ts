// Calls POST /api/meal-dishes (T41, Dan). Same reply shape as the route.
import type { SharedDishEstimate } from '@/lib/prompts';

export interface DishesInput { images?: string[]; text?: string }
export type DishesReply =
  | { dishes: SharedDishEstimate[]; people: number | null }
  | { error: 'not_food' }
  | { error: 'scan_failed' };

export async function requestDishes(input: DishesInput): Promise<DishesReply> {
  const res = await fetch('/api/meal-dishes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`meal-dishes returned ${res.status}`);
  return (await res.json()) as DishesReply;
}
