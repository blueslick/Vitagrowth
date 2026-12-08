// Browser store (Track B, Keat). One storage key, seeded on first load.
// Screens call useAppState() / addEntry() / resetDemo(). Components never touch this.
'use client';
import { useSyncExternalStore } from 'react';
import type { AppState, LogEntry, PlanChange, Squad } from './types';
import { makeSeed } from './seed';
import { shiftDate, todayStr } from './dates';
import { adaptPlan, describeChange, getQuests, getReadiness, planOn, scoreDay } from './rules';
import { isValidCode, makeSquad, newSquadCode, normaliseCode, squadNameFor } from './rules/leaderboard';
import type { Quest, Readiness } from './types';

const KEY = 'fitness-coach-v1';
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: StoredState | null = null;

/** Result of pressing End day for one date. Stored once, so a double tap or a reload cannot apply it twice. */
export interface DayEnd {
  date: string;
  xp: number;          // scoreDay XP for that day
  streakCounts: boolean;
  streak: number;      // streak total at the moment the day was ended
  message: string;     // evening wrap text (fallback until the coach replies)
}

/**
 * The stored object: the contract AppState plus the End day ledger (Home only), the equipped profile banner (T37)
 * and the squad (T47). squad is optional so data saved before squads existed still loads: missing and null both mean no squad.
 */
export type StoredState = AppState & { ended?: Record<string, DayEnd>; banner?: string; squad?: Squad | null };

// Three cases for the storage key:
//   missing  = never set up: seed Maya (the stage demo starts here)
//   'null'   = reset: no state at all, so the app sends the user to onboarding
//   a state  = normal use
function read(): StoredState | null {
  if (typeof window === 'undefined') return null;
  let raw = window.localStorage.getItem(KEY);
  if (raw === null) {
    raw = JSON.stringify(makeSeed());
    window.localStorage.setItem(KEY, raw);
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try { cachedState = JSON.parse(raw) as StoredState | null; }
    catch { cachedRaw = JSON.stringify(makeSeed()); window.localStorage.setItem(KEY, cachedRaw); cachedState = JSON.parse(cachedRaw); }
  }
  return cachedState;
}

function write(state: StoredState | null) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** null on the server, during the first client render, and after a reset (no profile yet). */
export function useAppState(): StoredState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** false on the server and during hydration, true once the browser has read storage. Tells "not read yet" from "reset". */
export function useStoreReady(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function getState(): StoredState | null { return read(); }

/**
 * Merges a patch into the state. After a reset there is no state yet, so the patch must carry
 * profile and plan (onboarding does), and the log starts empty.
 */
export function setState(patch: Partial<AppState>) {
  const cur = read();
  // A new plan (onboarding) starts a new history: the old plan's adaptive changes no longer apply (T42).
  const fresh = patch.plan && !('planChanges' in patch) ? { planChanges: undefined } : {};
  write({ log: [], ...cur, ...patch, ...fresh } as StoredState);
}

/**
 * Adds one log entry (id and date filled in if missing). Meal/activity/check-in screens call this.
 * Returns false and writes nothing when there is no state (after a reset), so the caller can tell.
 */
export function addEntry(entry: Omit<LogEntry, 'id' | 'date'> & { id?: string; date?: string }): boolean {
  const cur = read();
  if (!cur) return false;
  const full = { ...entry, id: entry.id ?? `e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: entry.date ?? todayStr() } as LogEntry;
  write({ ...cur, log: [...cur.log, full] });
  return true;
}

/**
 * Clears all stored app state: profile, plan, log, End day ledger, and the session's cached coach messages.
 * Does not re-seed Maya. Writes JSON null rather than removing the key, because a missing key means "never set up".
 */
export function resetDemo() {
  write(null);
  clearCoachCache();
}

/** Loads the seeded Maya demo (six past days, streak, XP, plan): exactly what a first visit gets. Clears the coach cache like resetDemo. */
export function loadDemo() {
  write(makeSeed());
  clearCoachCache();
}

// ---- squad (T47): private, opt-in. Friends are simulated (see lib/rules/leaderboard.ts). ----

/** Creates a squad with a new invite code and simulated friends. Returns false with no profile or a blank name. */
export function createSquad(name: string): boolean {
  const cur = read();
  const clean = name.trim().slice(0, 30);
  if (!cur || !clean) return false;
  const code = newSquadCode();
  write({ ...cur, squad: makeSquad(clean, code, new Date().toISOString()) });
  return true;
}

/** Joins a squad by invite code (simulated: any valid code gets a squad with fixed friends). False if the code is malformed. */
export function joinSquad(code: string): boolean {
  const cur = read();
  if (!cur || !isValidCode(code)) return false;
  const c = normaliseCode(code);
  write({ ...cur, squad: makeSquad(squadNameFor(c), c, new Date().toISOString()) });
  return true;
}

/** Leaves the current squad. Nothing is kept for it. */
export function leaveSquad(): void {
  const cur = read();
  if (!cur) return;
  write({ ...cur, squad: null });
}

// Morning coach messages are cached per tab under 'coach:morning:' (see app/_home/coach.ts).
function clearCoachCache() {
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k?.startsWith('coach:morning:')) window.sessionStorage.removeItem(k);
    }
  } catch { /* storage blocked: nothing was cached */ }
}

/**
 * End today, once. Scores today's entries with scoreDay and records the result in the ledger.
 * Synchronous read-then-write, so a second call in the same tick (double click) sees the record and returns null.
 * Returns the new record, or null if today was already ended or there is no state.
 */
export function endToday(fallbackMessage: string): DayEnd | null {
  const cur = read();
  if (!cur) return null;
  const date = todayStr();
  if (cur.ended?.[date]) return null;
  const s = scoreDay(entriesOn(cur, date), questsOn(cur, date));
  const rec: DayEnd = { date, xp: s.xp, streakCounts: s.streakCounts, streak: getProgress(cur).streak, message: fallbackMessage };
  write({ ...cur, ended: { ...(cur.ended ?? {}), [date]: rec } });
  return rec;
}

/** Saves the profile banner the user equipped (T37). The rules fall back to Seedling if it is not unlocked. */
export function setBanner(id: string) {
  const cur = read();
  if (!cur) return;
  write({ ...cur, banner: id });
}

/** Replaces the evening wrap text for an already-ended day (called once the coach replies). */
export function setEndMessage(date: string, message: string) {
  const cur = read();
  const rec = cur?.ended?.[date];
  if (!cur || !rec) return;
  write({ ...cur, ended: { ...cur.ended, [date]: { ...rec, message } } });
}

// ---- derived values, built only from the contract functions in lib/rules ----

export function entriesOn(state: AppState, date: string): LogEntry[] {
  return state.log.filter((e) => e.date === date);
}

/** Readiness for a date from its latest check-in, or null if none yet. */
export function readinessOn(state: AppState, date: string): Readiness | null {
  const c = entriesOn(state, date).filter((e) => e.type === 'checkin').pop();
  return c && c.type === 'checkin' ? getReadiness(c.data) : null;
}

/** Today's quests: from today's check-in, or the medium set before the check-in. Past days use the move target they had then. */
export function questsOn(state: AppState, date: string): Quest[] {
  return getQuests(readinessOn(state, date) ?? 'medium', planOn(state.plan, state.planChanges, date));
}

// ---- adaptive plan (T42) ----

const MAX_CHANGES = 40;

/**
 * Runs adaptPlan for today and saves the result. Safe to call on every Home load: it writes only when a
 * plan week was newly reviewed, and a second call for the same week finds nothing to do.
 * Returns the changes made (empty when none).
 */
export function applyAdaptation(): PlanChange[] {
  const cur = read();
  if (!cur) return [];
  const res = adaptPlan(cur.profile, cur.plan, cur.log, todayStr(), cur.planChanges);
  if (res.plan === cur.plan) return [];
  const planChanges = [...(cur.planChanges ?? []), ...res.changes].slice(-MAX_CHANGES);
  write({ ...cur, plan: res.plan, planChanges });
  return res.changes;
}

/** The most recent adaptive changes (all made on the latest change day), or [] if none or older than `withinDays`. */
export function latestChanges(state: AppState, today: string, withinDays = 7): PlanChange[] {
  const all = state.planChanges ?? [];
  if (all.length === 0) return [];
  const date = all[all.length - 1].date;
  if (date < shiftDate(today, -(withinDays - 1))) return [];
  return all.filter((c) => c.date === date);
}

/** Plain-text line for the coach about this week's plan change, or undefined. The coach may mention it, never set numbers. */
export function planChangeText(state: AppState, today: string): string | undefined {
  const c = latestChanges(state, today);
  return c.length ? c.map(describeChange).join(' ') : undefined;
}

/** The End day record for a date, if it has been ended. */
export function dayEndOn(state: StoredState, date: string): DayEnd | null {
  return state.ended?.[date] ?? null;
}

/** Raw progress numbers for one date, for the quest cards. Counts only; done-ness comes from scoreDay. */
export function questProgressOn(state: AppState, date: string): { move: number; meals: number; checkin: boolean; sleepHours: number | null } {
  const es = entriesOn(state, date);
  let move = 0, meals = 0, checkin = false, sleepHours: number | null = null;
  for (const e of es) {
    if (e.type === 'activity') move += e.data.minutes;
    if (e.type === 'meal') meals += 1;
    if (e.type === 'checkin') { checkin = true; sleepHours = e.data.sleepHours; }
  }
  return { move, meals, checkin, sleepHours };
}

export interface Progress { xp: number; level: number; streak: number; questsDone: string[]; kcalToday: number }

export function getProgress(state: AppState): Progress {
  const today = todayStr();
  const dates = Array.from(new Set(state.log.map((e) => e.date))).sort();
  let xp = 0;
  const counts = new Map<string, boolean>();
  let questsDone: string[] = [];
  for (const d of dates) {
    const s = scoreDay(entriesOn(state, d), questsOn(state, d));
    xp += s.xp;
    counts.set(d, s.streakCounts);
    if (d === today) questsDone = s.questsDone;
  }
  // Streak: consecutive counting days ending today, or yesterday if today does not count yet.
  let cursor = counts.get(today) ? today : shiftDate(today, -1);
  let streak = 0;
  while (counts.get(cursor)) { streak++; cursor = shiftDate(cursor, -1); }
  const kcalToday = entriesOn(state, today).reduce((s, e) => (e.type === 'meal' ? s + e.data.kcal : s), 0);
  return { xp, level: Math.floor(xp / 100) + 1, streak, questsDone, kcalToday };
}
