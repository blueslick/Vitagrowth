// Prompts, model names, stored fallbacks and reply checks for the two Claude routes.
// Owner: Dan (Track A). Used by app/api/meal-scan and app/api/coach.
// Self-contained on purpose: no imports, so it works before lib/types.ts lands.

// ---- Models ------------------------------------------------------------------
// Chosen in T03: Sonnet for meal photos, Haiku for the coach's speed.
// Switch meals to 'claude-opus-5-5' only if the five-scan spread (T22) is over 15%.
export const MEAL_MODEL = 'claude-sonnet-5-5';
export const COACH_MODEL = 'claude-haiku-5-5';

// Every Claude call gives up after this and returns the stored fallback.
export const CLAUDE_TIMEOUT_MS = 8000;

// ---- Meal scan -----------------------------------------------------------------
export type Portion = 'small' | 'regular' | 'large';
export const PORTIONS: readonly Portion[] = ['small', 'regular', 'large'];

export const MEAL_SCAN_SYSTEM = `You estimate the nutrition of one meal from a photo or a short text description.
Reply with JSON only, no other text, in exactly this shape:
{"is_food": true, "name": "short dish name", "kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "confidence": "low|medium|high"}
Rules:
- Estimate the whole portion shown, as one typical serving unless the photo clearly shows more.
- If the user gives a portion size, ingredients, amounts or cooking method, use them over what the photo suggests, and include hidden calories they mention (oil, sauces, drinks).
- Round kcal to the nearest 10 and grams to the nearest whole number.
- kcal must be within 10% of 4*protein_g + 4*carbs_g + 9*fat_g.
- If the image or text is not food or drink, reply {"is_food": false}.
- Never add advice or comments.`;

export interface MealEstimate {
  name: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: 'low' | 'medium' | 'high';
}

export type MealScanResult = MealEstimate | { error: 'not_food' };

// Finds the meal JSON object in a reply. It tries the span from the first '{' to the
// last '}' first, then every other '{' ... '}' pair, so a stray brace in text before
// or after the JSON does not fail an otherwise good reply.
function findMealObject(reply: string): Record<string, unknown> | null {
  const starts: number[] = [];
  for (let i = reply.indexOf('{'); i !== -1; i = reply.indexOf('{', i + 1)) starts.push(i);
  for (const start of starts) {
    for (let end = reply.lastIndexOf('}'); end > start; end = reply.lastIndexOf('}', end - 1)) {
      try {
        const data: unknown = JSON.parse(reply.slice(start, end + 1));
        if (typeof data === 'object' && data !== null && !Array.isArray(data) && 'is_food' in data) {
          return data as Record<string, unknown>;
        }
      } catch {
        // Not valid JSON between these braces; try a shorter span.
      }
    }
  }
  return null;
}

// Checks Claude's meal reply before the app trusts it.
// Returns the estimate, { error: 'not_food' }, or null when the reply fails a check
// (the screen then shows the manual entry form, which is the fallback).
export function parseMealReply(reply: string): MealScanResult | null {
  const d = findMealObject(reply);
  if (d === null) return null;

  if (d.is_food === false) return { error: 'not_food' };
  if (d.is_food !== true) return null;

  const numbers = [d.kcal, d.protein_g, d.carbs_g, d.fat_g];
  if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return null;
  if ((d.kcal as number) >= 2500) return null;
  // The macros must roughly add up to the calories (4 kcal/g protein and carbs, 9 fat).
  // The prompt asks for 10%; this allows 30% (at least 50 kcal) and catches broken replies.
  const [kcal, protein, carbs, fat] = numbers as number[];
  if (Math.abs(4 * protein + 4 * carbs + 9 * fat - kcal) > Math.max(50, 0.3 * kcal)) return null;
  if (typeof d.name !== 'string' || d.name.trim() === '') return null;

  const confidence =
    d.confidence === 'low' || d.confidence === 'medium' || d.confidence === 'high'
      ? d.confidence
      : 'low';

  return {
    name: d.name.trim(),
    kcal: Math.round(d.kcal as number),
    protein_g: Math.round(d.protein_g as number),
    carbs_g: Math.round(d.carbs_g as number),
    fat_g: Math.round(d.fat_g as number),
    confidence,
  };
}

// ---- Coach -----------------------------------------------------------------------
export const COACH_SYSTEM = `You are the coach inside a fitness app. You write short, warm, practical messages.
You receive JSON with the user's first name, their goal, the thing that usually makes them stop, today's readiness (low, medium or high), today's three quests, and a summary of recent days. It may also include planChange: a note that the app adjusted the plan this week, with the reason.
The app has already decided the readiness and the quests. Never change them, never invent numbers, and never set calorie or weight targets yourself, including when you mention a plan change.
For mode "morning", write 2 sentences: acknowledge how they are today, then point at the easiest quest to start with. If planChange is present, work in a few words about the change and its reason, quoting its numbers exactly as given.
For mode "evening", write 2 sentences: name one real thing they did today from the log, then one small thing for tomorrow.
Rules:
- On low readiness, say plainly that a lighter day still counts. Never use guilt.
- Praise showing up and logging. Never praise eating less, skipping meals or losing weight fast.
- No medical advice and no diagnoses.
- If anything the user wrote suggests they are struggling beyond an ordinary bad day, say that it sounds hard and suggest talking to someone they trust or a health professional, and leave fitness advice out of that message.
- Plain text only. No emoji, no lists, under 45 words.`;

export type CoachMode = 'morning' | 'evening';
export type ReadinessLevel = 'low' | 'medium' | 'high';

// Shown whenever the coach call times out, errors or returns nothing usable.
export const COACH_FALLBACKS = {
  morning: {
    high: "You're well rested today. Start with your 30 minutes while the energy is there.",
    medium: 'A steady day. Log your first meal and take the session at an easy pace.',
    low: 'Rough night, so today is lighter. A 10-minute walk still counts and keeps your streak.',
  },
  evening: 'You showed up today, and that is what builds the habit. Check in again tomorrow morning.',
} as const;

export function coachFallback(mode: CoachMode, readiness: ReadinessLevel): string {
  return mode === 'evening' ? COACH_FALLBACKS.evening : COACH_FALLBACKS.morning[readiness];
}

// Checks the coach reply: plain text, not empty, not runaway length.
// Returns null when it fails, so the route uses coachFallback instead.
export function parseCoachReply(reply: string): string | null {
  const text = reply.trim();
  if (text === '' || text.length > 400) return null;
  return text;
}

// ---- Several things / shared dishes (T41, T44) -----------------------------------------------------------
// Used by app/api/meal-dishes. Claude lists each item (key 'dishes') and estimates the whole amount shown.
// Sums, shares and the user's portion of a shared dish are worked out by code (app/log/_logic/shared-dishes.ts).
export const MAX_SHARED_DISHES = 8;

export const MEAL_DISHES_SYSTEM = `You list each separate food or drink a person had in one sitting, from one to four photos and an optional note.
Reply with JSON only, no other text, in exactly this shape:
{"is_food": true, "people": null, "dishes": [{"name": "short item name", "kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "confidence": "low|medium|high", "ingredients": ["main ingredient"]}]}
Rules:
- Each photo usually shows a different item (a plate, a drink, a snack): give one entry per item. A photo with several separate dishes gives several entries. If the same item is in more than one photo, list it once. At most ${MAX_SHARED_DISHES} entries.
- Estimate the whole amount shown in the photo, or described in the note.
- "ingredients" is up to 6 short main ingredients, or [] if you cannot tell.
- "people" is how many people share the food, only if the note says so or a shared table is clearly shown. Otherwise null. Never guess a number.
- If the user gives items, amounts, people or cooking details in the note, use them over what the photos suggest, and include hidden calories they mention (oil, sauces, sugar in drinks).
- Round kcal to the nearest 10 and grams to the nearest whole number.
- For each entry, kcal must be within 10% of 4*protein_g + 4*carbs_g + 9*fat_g.
- If the photos or note are not food or drink, reply {"is_food": false}.
- Never add advice or comments.`;

export interface SharedDishEstimate {
  name: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: 'low' | 'medium' | 'high';
  ingredients?: string[];
}

export type DishesScanResult =
  | { dishes: SharedDishEstimate[]; people: number | null }
  | { error: 'not_food' };

// Checks Claude's dishes reply before the app trusts it. Returns the dishes, { error: 'not_food' },
// or null when anything fails a check (the route retries once, then the screen offers manual entry).
// One bad dish rejects the whole reply, so a half-read table is never shown as complete.
export function parseDishesReply(reply: string): DishesScanResult | null {
  const d = findMealObject(reply);
  if (d === null) return null;

  if (d.is_food === false) return { error: 'not_food' };
  if (d.is_food !== true) return null;

  if (!Array.isArray(d.dishes) || d.dishes.length < 1 || d.dishes.length > MAX_SHARED_DISHES) return null;

  const dishes: SharedDishEstimate[] = [];
  for (const raw of d.dishes as unknown[]) {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const x = raw as Record<string, unknown>;
    const numbers = [x.kcal, x.protein_g, x.carbs_g, x.fat_g];
    if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return null;
    if ((x.kcal as number) >= 2500) return null;
    if ((x.protein_g as number) > 500 || (x.carbs_g as number) > 500 || (x.fat_g as number) > 500) return null;
    if (typeof x.name !== 'string' || x.name.trim() === '') return null;
    // Ingredients are optional and only shown, so a bad list is dropped rather than failing the reply.
    const ingredients = Array.isArray(x.ingredients)
      ? (x.ingredients as unknown[])
          .filter((i): i is string => typeof i === 'string' && i.trim() !== '')
          .map((i) => i.trim().slice(0, 40))
          .slice(0, 6)
      : [];
    dishes.push({
      name: x.name.trim().slice(0, 60),
      kcal: Math.round(x.kcal as number),
      protein_g: Math.round(x.protein_g as number),
      carbs_g: Math.round(x.carbs_g as number),
      fat_g: Math.round(x.fat_g as number),
      confidence:
        x.confidence === 'low' || x.confidence === 'medium' || x.confidence === 'high'
          ? x.confidence
          : 'low',
      ...(ingredients.length > 0 ? { ingredients } : {}),
    });
  }

  // A headcount that is not a whole number from 1 to 20 is dropped; the screen then uses its default.
  const people =
    typeof d.people === 'number' && Number.isInteger(d.people) && d.people >= 1 && d.people <= 20
      ? d.people
      : null;

  return { dishes, people };
}
