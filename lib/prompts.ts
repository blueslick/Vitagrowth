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
// The meal scan returns ingredients and full-meal numbers too (T39, T40), which takes
// Sonnet longer than 8 s on a photo, so it gets its own budget (retry included).
export const MEAL_SCAN_TIMEOUT_MS = 25000;

// ---- Meal scan -----------------------------------------------------------------
export type Portion = 'small' | 'regular' | 'large';
export const PORTIONS: readonly Portion[] = ['small', 'regular', 'large'];

export const MEAL_SCAN_SYSTEM = `You estimate the nutrition of one meal from a photo or a short text description.
Reply with JSON only, no other text, in exactly this shape:
{"is_food": true, "name": "short dish name", "kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "confidence": "low|medium|high", "portion_visible": 1, "full_meal": null, "ingredients": [{"name": "rice", "amount": "1 cup", "kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0}]}
Rules:
- Estimate the whole portion shown, as one typical serving unless the photo clearly shows more.
- If the user gives a portion size, ingredients, amounts or cooking method, use them over what the photo suggests, and include hidden calories they mention (oil, sauces, drinks).
- Round kcal to the nearest 10 and grams to the nearest whole number.
- kcal must be within 10% of 4*protein_g + 4*carbs_g + 9*fat_g.
- portion_visible is 0.1 to 1: the share of the full meal that is on the plate now. Use 1 for a whole meal. Use less when the photo or text shows a half or small portion, or says part was already eaten.
- full_meal is null unless portion_visible is 0.85 or less. Then it is {"kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0} for the whole meal before any was eaten, and the top-level numbers stay for what is on the plate now.
- ingredients lists up to 6 main items on the plate now, with rough amounts like "1 cup" or "2 slices", and their kcal add up to about the top-level kcal.
- If the image or text is not food or drink, reply {"is_food": false}.
- Never add advice or comments.`;

export interface MealNumbers {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

// One line of the "What's in it" breakdown. Display only, never saved.
export interface MealIngredient extends MealNumbers {
  name: string;
  amount?: string;
}

export interface MealEstimate extends MealNumbers {
  name: string;
  confidence: 'low' | 'medium' | 'high';
  // T39: share of the full meal that is on the plate (0.1 to 1). Left out when Claude gave none.
  portion_visible?: number;
  // T39: the whole meal before any was eaten. Only set when portion_visible <= PARTIAL_MAX.
  full_meal?: MealNumbers;
  // T40: up to MAX_INGREDIENTS items for what is on the plate.
  ingredients?: MealIngredient[];
}

export type MealScanResult = MealEstimate | { error: 'not_food' };

// At or below this share, the meal counts as partly eaten and the screen offers both numbers.
export const PARTIAL_MAX = 0.85;
const MAX_INGREDIENTS = 8;
const MAX_MEAL_KCAL = 2500; // a meal at or above this fails the check
const MAX_INGREDIENT_KCAL = 1500;
const MAX_MACRO_G = 400;
const MAX_INGREDIENT_G = 250;

// Four finite numbers inside the limits, rounded to whole numbers, or null.
function readNumbers(v: unknown, maxKcal: number, maxG: number): MealNumbers | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const vals = [o.kcal, o.protein_g, o.carbs_g, o.fat_g];
  if (!vals.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return null;
  const [kcal, protein_g, carbs_g, fat_g] = (vals as number[]).map(Math.round);
  if (kcal >= maxKcal || protein_g > maxG || carbs_g > maxG || fat_g > maxG) return null;
  return { kcal, protein_g, carbs_g, fat_g };
}

// Bad items are dropped, long lists are cut to MAX_INGREDIENTS, no usable items gives undefined.
function readIngredients(v: unknown): MealIngredient[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const items: MealIngredient[] = [];
  for (const raw of v) {
    if (items.length >= MAX_INGREDIENTS) break;
    const nums = readNumbers(raw, MAX_INGREDIENT_KCAL, MAX_INGREDIENT_G);
    const r = raw as Record<string, unknown> | null;
    if (!nums || !r || typeof r.name !== 'string' || r.name.trim() === '') continue;
    const amount = typeof r.amount === 'string' ? r.amount.trim().slice(0, 30) : '';
    items.push({ name: r.name.trim().slice(0, 40), ...(amount ? { amount } : {}), ...nums });
  }
  return items.length > 0 ? items : undefined;
}

// Bounded to 0.1..1 and rounded to 2 places; anything that is not a positive number is ignored.
function readPortion(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return undefined;
  return Math.round(Math.min(1, Math.max(0.1, v)) * 100) / 100;
}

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
  if ((d.kcal as number) >= MAX_MEAL_KCAL) return null;
  if (typeof d.name !== 'string' || d.name.trim() === '') return null;

  const confidence =
    d.confidence === 'low' || d.confidence === 'medium' || d.confidence === 'high'
      ? d.confidence
      : 'low';

  const estimate: MealEstimate = {
    name: d.name.trim(),
    kcal: Math.round(d.kcal as number),
    protein_g: Math.round(d.protein_g as number),
    carbs_g: Math.round(d.carbs_g as number),
    fat_g: Math.round(d.fat_g as number),
    confidence,
  };

  // New fields are optional: a reply without them (or with bad ones) still works.
  const portion = readPortion(d.portion_visible);
  if (portion !== undefined) {
    estimate.portion_visible = portion;
    if (portion <= PARTIAL_MAX && estimate.kcal > 0) {
      // Claude's full-meal numbers must be clearly bigger than the plate. If they are
      // missing or not, code scales the plate by 1 / portion instead.
      let full = readNumbers(d.full_meal, MAX_MEAL_KCAL, MAX_MACRO_G);
      if (full && full.kcal < estimate.kcal * 1.1) full = null;
      if (!full) {
        full = readNumbers(
          {
            kcal: estimate.kcal / portion,
            protein_g: estimate.protein_g / portion,
            carbs_g: estimate.carbs_g / portion,
            fat_g: estimate.fat_g / portion,
          },
          MAX_MEAL_KCAL,
          MAX_MACRO_G,
        );
      }
      if (full) estimate.full_meal = full;
    }
  }
  const ingredients = readIngredients(d.ingredients);
  if (ingredients) estimate.ingredients = ingredients;
  return estimate;
}

// ---- Coach -----------------------------------------------------------------------
export const COACH_SYSTEM = `You are the coach inside a fitness app. You write short, warm, practical messages.
You receive JSON with the user's first name, their goal, the thing that usually makes them stop, today's readiness (low, medium or high), today's three quests, and a summary of recent days.
The app has already decided the readiness and the quests. Never change them, never invent numbers, and never set calorie or weight targets yourself.
For mode "morning", write 2 sentences: acknowledge how they are today, then point at the easiest quest to start with.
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
