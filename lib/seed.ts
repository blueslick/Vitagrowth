// Seeded demo user (Track B, Keat). Maya, six past days, today empty.
// Dates are generated relative to today. Say on stage that this history is seeded.
import type { AppState, LogEntry, Meal, Squad } from './types';
import { shiftDate, todayStr } from './dates';

// Maya's squad (T47): Maya plus four fixed, simulated friends. Maya's own weekly score is computed live
// from her log. On the seeded history with today not yet logged she scores 50% to 76% (Tuesday to Sunday),
// so she sits 3rd of 5: below Jun (top) and Priya, above Sam and Ren (barely started). On a Monday
// before she logs anything she is 0% and drops to 5th.
const MAYA_SQUAD: Squad = {
  name: 'My Squad',
  code: 'SJ2K7P',
  joinedAt: '2026-11-01T09:00:00.000Z',
  friends: [
    { name: 'Jun', initial: 'J', colour: '#3A6F92', weeklyScore: 97, streak: 21, lastWeekScore: 94 },
    { name: 'Priya', initial: 'P', colour: '#AD5A3E', weeklyScore: 88, streak: 9, lastWeekScore: 81 },
    { name: 'Sam', initial: 'S', colour: '#9C6D0F', weeklyScore: 41, streak: 4, lastWeekScore: 52 },
    { name: 'Ren', initial: 'R', colour: '#7B5EA7', weeklyScore: 9, streak: 1, lastWeekScore: 14 },
  ],
};

const MEALS: Meal[][] = [
  [
    { name: 'Porridge with banana', kcal: 330, protein_g: 11, carbs_g: 60, fat_g: 6 },
    { name: 'Chicken salad wrap', kcal: 480, protein_g: 32, carbs_g: 44, fat_g: 17 },
    { name: 'Veg stir-fry with rice', kcal: 560, protein_g: 18, carbs_g: 82, fat_g: 16 },
  ],
  [
    { name: 'Greek yoghurt and berries', kcal: 220, protein_g: 18, carbs_g: 26, fat_g: 5 },
    { name: 'Tuna sandwich', kcal: 450, protein_g: 30, carbs_g: 42, fat_g: 16 },
    { name: 'Dal and roti', kcal: 600, protein_g: 24, carbs_g: 88, fat_g: 16 },
  ],
  [
    { name: 'Scrambled eggs on toast', kcal: 380, protein_g: 22, carbs_g: 30, fat_g: 19 },
    { name: 'Chicken rice', kcal: 540, protein_g: 34, carbs_g: 68, fat_g: 14 },
    { name: 'Vegetable soup and bread', kcal: 420, protein_g: 14, carbs_g: 60, fat_g: 12 },
  ],
].map((day) => day.map((m) => ({ ...m, source: 'text' as const, edited: false })));

// Per past day (oldest first): activity minutes, or 0 for none. 4 of 6 days have activity.
const DAYS = [
  { mood: 3, energy: 'ok', sleep: 7, activity: { kind: 'walk', minutes: 30, effort: 'easy' } },
  { mood: 4, energy: 'ok', sleep: 7.5, activity: null },
  { mood: 3, energy: 'ok', sleep: 6.5, activity: { kind: 'gym', minutes: 30, effort: 'medium' } },
  { mood: 3, energy: 'ok', sleep: 7, activity: null },
  { mood: 4, energy: 'high', sleep: 8, activity: { kind: 'run', minutes: 30, effort: 'medium' } },
  { mood: 3, energy: 'ok', sleep: 7, activity: { kind: 'cycle', minutes: 30, effort: 'easy' } },
] as const;

export function makeSeed(): AppState & { squad: Squad } {
  const today = todayStr();
  const log: LogEntry[] = [];
  DAYS.forEach((d, i) => {
    const date = shiftDate(today, -(DAYS.length - i));
    log.push({ id: `seed-${date}-checkin`, date, type: 'checkin',
      data: { mood: d.mood as 3 | 4, energy: d.energy as 'ok' | 'high', sleepHours: d.sleep } });
    MEALS[i % MEALS.length].forEach((m, j) =>
      log.push({ id: `seed-${date}-meal${j}`, date, type: 'meal', data: m }));
    if (d.activity) {
      log.push({ id: `seed-${date}-activity`, date, type: 'activity', data: { ...d.activity } });
    }
  });
  return {
    profile: {
      name: 'Maya', age: 28, sex: 'female', heightCm: 165, weightKg: 70,
      activity: 'light', goal: 'lose_weight', days: 30, usualSleepHours: 7, obstacle: 'tired',
    },
    plan: {
      mode: 'deficit', calorieTarget: 1450, sleepTargetHours: 7,
      startDate: shiftDate(today, -6), days: 30,
    },
    log,
    squad: MAYA_SQUAD,
  };
}
