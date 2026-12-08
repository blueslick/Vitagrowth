// Browser store (Track B, Keat). One storage key, seeded on first load.
// Screens call useAppState() / addEntry() / resetDemo(). Components never touch this.
'use client';
import { useSyncExternalStore } from 'react';
import type { AppState, LogEntry } from './types';
import { makeSeed } from './seed';
import { shiftDate, todayStr } from './dates';
import { getQuests, getReadiness, scoreDay } from './rules';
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

/** The stored object: the contract AppState plus the End day ledger (Home only). */
export type StoredState = AppState & { ended?: Record<string, DayEnd> };

function read(): StoredState | null {
  if (typeof window === 'undefined') return null;
  let raw = window.localStorage.getItem(KEY);
  if (!raw) {
    raw = JSON.stringify(makeSeed());
    window.localStorage.setItem(KEY, raw);
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try { cachedState = JSON.parse(raw) as StoredState; }
    catch { cachedRaw = JSON.stringify(makeSeed()); window.localStorage.setItem(KEY, cachedRaw); cachedState = JSON.parse(cachedRaw); }
  }
  return cachedState;
}

function write(state: StoredState) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

/** null on the server and during the first client render. */
export function useAppState(): StoredState | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    read,
    () => null,
  );
}

export function getState(): StoredState | null { return read(); }

export function setState(patch: Partial<AppState>) {
  const cur = read();
  if (cur) write({ ...cur, ...patch });
}

/** Adds one log entry (id and date filled in if missing). Meal/activity/check-in screens call this. */
export function addEntry(entry: Omit<LogEntry, 'id' | 'date'> & { id?: string; date?: string }) {
  const cur = read();
  if (!cur) return;
  const full = { ...entry, id: entry.id ?? `e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: entry.date ?? todayStr() } as LogEntry;
  write({ ...cur, log: [...cur.log, full] });
}

/** Reload the seeded Maya demo. This also clears the End day ledger. */
export function resetDemo() { write(makeSeed()); }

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

/** Today's quests: from today's check-in, or the medium set before the check-in. */
export function questsOn(state: AppState, date: string): Quest[] {
  return getQuests(readinessOn(state, date) ?? 'medium', state.plan);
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
