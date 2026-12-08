// Squad leaderboard rules (T47). Code decides every number here. Claude never does.
//
// Weekly plan score (what a squad ranks on), in one line: quests done ÷ quests due, Monday to today.
//   - Each day has the same quests as Home for that day (getQuests, set by the day's readiness): Move, Eat, Mind.
//   - The week runs Monday to Sunday in Singapore dates (the device clock, as everywhere in the app).
//   - Counted days: Monday up to and including the day being scored. Future days are not counted.
//   - A counted day with no log scores 0 of its quests, so it still counts against the week.
//   - Score = quests completed on counted days / (quests per day x counted days), rounded to a whole percent.
//   - Example: Monday fully logged, Tuesday not logged yet: 3 of 6 quests = 50%.
//
// Friends are simulated. Their numbers are stored in the squad and never recomputed here.
import type { AppState, Squad, SquadFriend } from '../types';
import { getQuests } from './quests.ts';
import { getReadiness } from './readiness.ts';
import { scoreDay } from './score.ts';
import { planOn } from './adapt.ts';
import { shiftDate } from '../dates.ts';

/** Monday to Sunday of the week that contains `date` (YYYY-MM-DD). */
export function weekDates(date: string): string[] {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();            // 0 = Sunday
  const monday = shiftDate(date, -((dow + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
}

type ScoreState = Pick<AppState, 'log' | 'plan' | 'planChanges'>;

/**
 * Quests completed on one date, scored against that day's quests: readiness from its last check-in (else medium)
 * and the plan as it stood on that date (T42 adaptive changes), the same as Home.
 */
function questsDoneOn(state: ScoreState, date: string): number {
  const entries = state.log.filter((e) => e.date === date);
  let readiness: ReturnType<typeof getReadiness> = 'medium';
  for (const e of entries) {
    if (e.type === 'checkin') readiness = getReadiness(e.data);
  }
  return scoreDay(entries, getQuests(readiness, planOn(state.plan, state.planChanges, date))).questsDone.length;
}

/**
 * Weekly plan score for the week containing `asOf`, counting Monday up to and including `asOf`.
 * Pass last Sunday as `asOf` to get a full past week. Whole percent, 0 to 100.
 */
export function weeklyPlanScore(state: ScoreState, asOf: string): number {
  const counted = weekDates(asOf).filter((d) => d <= asOf);
  const questsPerDay = getQuests('medium', state.plan).length;
  const done = counted.reduce((sum, d) => sum + questsDoneOn(state, d), 0);
  return Math.round((done / (questsPerDay * counted.length)) * 100);
}

export interface RankInput { name: string; weeklyScore: number; streak: number }

/**
 * Ranks members by weekly score, then streak (higher first), then name (A to Z).
 * The name is the last tie-break, so every member gets a different rank: 1, 2, 3, ...
 */
export function rankSquad<T extends RankInput>(members: T[]): (T & { rank: number })[] {
  return [...members]
    .sort((a, b) =>
      b.weeklyScore - a.weeklyScore
      || b.streak - a.streak
      || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((m, i) => ({ ...m, rank: i + 1 }));
}

export interface BoardRow extends RankInput {
  lastWeekScore: number;
  isYou: boolean;
  rank: number;
}

/** The squad as shown on screen: you plus the stored friends, ranked on this week's score. */
export function squadBoard(opts: {
  youName: string;
  streak: number;          // your current streak (getProgress), used as the tie-break
  state: ScoreState;
  friends: SquadFriend[];
  asOf: string;            // today, YYYY-MM-DD
}): BoardRow[] {
  const lastSunday = shiftDate(weekDates(opts.asOf)[0], -1);
  const you = {
    name: opts.youName,
    weeklyScore: weeklyPlanScore(opts.state, opts.asOf),
    streak: opts.streak,
    lastWeekScore: weeklyPlanScore(opts.state, lastSunday),
    isYou: true,
  };
  const others = opts.friends.map((f) => ({
    name: f.name, weeklyScore: f.weeklyScore, streak: f.streak, lastWeekScore: f.lastWeekScore, isYou: false,
  }));
  return rankSquad([you, ...others]);
}

/** Last week's top member (by last week's score, then name), or null for an empty board. */
export function lastWeekTop(rows: BoardRow[]): BoardRow | null {
  let top: BoardRow | null = null;
  for (const r of rows) {
    if (!top || r.lastWeekScore > top.lastWeekScore
      || (r.lastWeekScore === top.lastWeekScore && r.name < top.name)) top = r;
  }
  return top;
}

// ---- squad codes and simulated friends ----

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0 or 1: easy to read out
const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
export function normaliseCode(code: string): string { return code.trim().toUpperCase(); }
export function isValidCode(code: string): boolean { return CODE_RE.test(normaliseCode(code)); }

/** A new six-character invite code. */
export function newSquadCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

// FNV-1a hash of the code, then mulberry32: the same code always gives the same friends.
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FRIEND_NAMES = ['Jun', 'Priya', 'Sam', 'Aisha', 'Ren', 'Lucas', 'Mei', 'Ravi', 'Hana', 'Tom'];
const FRIEND_COLOURS = ['#3A6F92', '#AD5A3E', '#9C6D0F', '#7B5EA7', '#2F7F7A', '#8A4F6B'];
const SQUAD_NAMES = ['Desk Walkers', 'Early Birds', 'Sunday Runners', 'Lunch Break Crew', 'Evening Stretchers'];

/** Name for a squad joined by code. Simulated: the code only picks one name from a fixed list. */
export function squadNameFor(code: string): string {
  return SQUAD_NAMES[hash(normaliseCode(code)) % SQUAD_NAMES.length];
}

/**
 * Three or four simulated friends for a squad, fixed by its code.
 * Weekly scores are a believable spread (35 to 95%); streaks 0 to 12.
 */
export function makeFriends(code: string): SquadFriend[] {
  const r = seeded(hash(normaliseCode(code)));
  const names = [...FRIEND_NAMES];
  for (let i = names.length - 1; i > 0; i--) {   // seeded shuffle
    const j = Math.floor(r() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  const count = 3 + (r() < 0.5 ? 1 : 0);
  return names.slice(0, count).map((name, i) => ({
    name,
    initial: name[0].toUpperCase(),
    colour: FRIEND_COLOURS[i % FRIEND_COLOURS.length],
    weeklyScore: 35 + Math.floor(r() * 61),
    streak: Math.floor(r() * 13),
    lastWeekScore: 30 + Math.floor(r() * 66),
  }));
}

/** A new squad: name, invite code, and its simulated friends. */
export function makeSquad(name: string, code: string, joinedAt: string): Squad {
  return { name, code, joinedAt, friends: makeFriends(code) };
}
