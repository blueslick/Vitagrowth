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
let cachedState: AppState | null = null;

function read(): AppState | null {
  if (typeof window === 'undefined') return null;
  let raw = window.localStorage.getItem(KEY);
  if (!raw) {
    raw = JSON.stringify(makeSeed());
    window.localStorage.setItem(KEY, raw);
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try { cachedState = JSON.parse(raw) as AppState; }
    catch { cachedRaw = JSON.stringify(makeSeed()); window.localStorage.setItem(KEY, cachedRaw); cachedState = JSON.parse(cachedRaw); }
  }
  return cachedState;
}

function write(state: AppState) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

/** null on the server and during the first client render. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    read,
    () => null,
  );
}

export function getState(): AppState | null { return read(); }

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

/** Reload the seeded Maya demo. */
export function resetDemo() { write(makeSeed()); }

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
