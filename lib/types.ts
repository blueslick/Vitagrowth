// Shared types (Track B, Keat). Everyone imports from here; do not redefine.
export type Sex = 'female' | 'male';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';
export type Goal = 'lose_weight' | 'get_fitter' | 'feel_better';
export type Obstacle = 'bored' | 'tired' | 'busy' | 'motivation';
export type Readiness = 'low' | 'medium' | 'high';
export type Energy = 'low' | 'ok' | 'high';

export interface Profile {
  name: string; age: number; sex: Sex;
  heightCm: number; weightKg: number;
  activity: Activity; goal: Goal; days: 30 | 60 | 90;
  usualSleepHours: number; obstacle: Obstacle;
}

export interface Plan {
  mode: 'deficit' | 'maintain' | 'habits';
  calorieTarget: number; sleepTargetHours: number;
  startDate: string; days: number;   // dates are 'YYYY-MM-DD'
}

export interface Checkin { mood: 1 | 2 | 3 | 4 | 5; energy: Energy; sleepHours: number; }
export interface Meal {
  name: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number;
  source: 'photo' | 'text' | 'manual'; edited: boolean;
}
export interface ActivityLog {
  kind: 'walk' | 'run' | 'gym' | 'cycle' | 'other';
  minutes: number; effort: 'easy' | 'medium' | 'hard';
  sport?: string;                       // only when kind is 'other': what the activity was, e.g. 'Badminton'
}

export type LogEntry = { id: string; date: string } & (
  | { type: 'checkin'; data: Checkin }
  | { type: 'meal'; data: Meal }
  | { type: 'activity'; data: ActivityLog }
  | { type: 'breathing'; data: { seconds: number } }
);

export interface Quest {
  id: 'move' | 'eat' | 'mind';
  title: string;
  target: number;                       // minutes, meals, or 1 for the check-in
  unit: 'minutes' | 'meals' | 'checkin';
  needsBreathing?: boolean;
}

// Everything the app keeps in the browser under one storage key.
export interface AppState {
  profile: Profile;
  plan: Plan;
  log: LogEntry[];
}
