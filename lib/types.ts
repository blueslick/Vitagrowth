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
  // T42 adaptive plan. Both optional, so plans saved before T42 load unchanged.
  moveBaseMinutes?: number;          // minutes for the move quest on a medium day (default 20)
  adaptedWeeks?: number;             // plan weeks already reviewed by adaptPlan (default 0)
}

/** One adjustment made by adaptPlan. `date` is the day it took effect. Numbers are decided by code. */
export interface PlanChange {
  date: string;
  field: 'moveBaseMinutes' | 'calorieTarget';
  from: number; to: number;
  reason: string;                    // plain sentence shown to the user, e.g. "You hit your move quest on 6 of 7 days."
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
  planChanges?: PlanChange[];        // T42: history of adaptive changes, oldest first
}

// Squad (T47). Private and opt-in. Squads only see a weekly plan score and a streak, never calories, mood or weight.
// Friends are simulated for the hackathon: their numbers are stored here, fixed.
export interface SquadFriend {
  name: string;
  initial: string;          // avatar letter
  colour: string;           // avatar background
  weeklyScore: number;      // this week, whole percent 0 to 100
  streak: number;
  lastWeekScore: number;    // last week, whole percent 0 to 100
}

export interface Squad {
  name: string;
  code: string;             // invite code, six characters
  joinedAt: string;         // ISO time
  friends: SquadFriend[];
}
