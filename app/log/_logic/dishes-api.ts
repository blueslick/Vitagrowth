// Gets one estimate per item for the "Several things" screen (T41, T44, Dan).
// With photos: one quick POST /api/meal-scan per photo, all at the same time, so the
// wait is about one normal scan instead of one long multi-photo call.
// Text only: one POST /api/meal-dishes call, which splits the note into items.
import type { SharedDishEstimate } from '@/lib/prompts';

export interface DishesInput { images?: string[]; text?: string }
export type DishesReply =
  | { dishes: SharedDishEstimate[]; people: number | null }
  | { error: 'not_food' }
  | { error: 'scan_failed' };

type ScanReply =
  | (Omit<SharedDishEstimate, 'ingredients' | 'confidence'> & { confidence?: SharedDishEstimate['confidence'] })
  | { error: 'not_food' }
  | { error: 'scan_failed' };

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return (await res.json()) as T;
}

// "4 people sharing" -> 4. Anything else -> null, and the screen uses its default.
function peopleFrom(text: string | undefined): number | null {
  const m = text?.match(/\b(\d{1,2})\s*(people|persons|pax|of us)\b/i);
  return m ? Number(m[1]) : null;
}

export async function requestDishes(input: DishesInput): Promise<DishesReply> {
  const images = input.images ?? [];
  if (images.length === 0) {
    return postJson<DishesReply>('/api/meal-dishes', { text: input.text });
  }

  const replies = await Promise.all(
    images.map((imageBase64) =>
      postJson<ScanReply>('/api/meal-scan', { imageBase64 }).catch(
        (): ScanReply => ({ error: 'scan_failed' }),
      ),
    ),
  );
  const dishes: SharedDishEstimate[] = [];
  for (const r of replies) {
    if ('error' in r) continue;
    dishes.push({
      name: r.name,
      kcal: r.kcal,
      protein_g: r.protein_g,
      carbs_g: r.carbs_g,
      fat_g: r.fat_g,
      confidence: r.confidence ?? 'low',
    });
  }
  if (dishes.length > 0) return { dishes, people: peopleFrom(input.text) };
  if (replies.every((r) => 'error' in r && r.error === 'not_food')) return { error: 'not_food' };
  return { error: 'scan_failed' };
}
