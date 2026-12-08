// Input limits shared by the logging screens. The 2500 kcal cap matches the check in
// lib/prompts.ts (parseMealReply), so a manual entry cannot go past what Claude may return.
export const MAX_MEAL_KCAL = 2500;
export const MAX_MACRO_G = 500;
export const MAX_NAME_LENGTH = 80;
export const MIN_ACTIVITY_MINUTES = 1;
export const MAX_ACTIVITY_MINUTES = 300;
export const MAX_SPORT_LENGTH = 40;

// Parses a whole number from a text input. Returns null when it is not a whole number in range.
export function parseWhole(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= min && n <= max ? n : null;
}
