import assert from "node:assert/strict";
import { test } from "node:test";
import type { AppState, LogEntry, Plan, SquadFriend } from "../lib/types";
import {
  lastWeekTop, makeFriends, isValidCode, newSquadCode, rankSquad, squadBoard, weekDates, weeklyPlanScore,
} from "../lib/rules/leaderboard.ts";

// Week of Monday 2026-12-07 to Sunday 2026-12-13 (Singapore dates). 2026-12-08 is a Tuesday.
const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";
const SUN = "2026-12-13";
const PREV_SUN = "2026-12-06";

const plan: Plan = { mode: "deficit", calorieTarget: 1450, sleepTargetHours: 7, startDate: "2026-11-01", days: 30 };
const state = (log: LogEntry[]): Pick<AppState, "log" | "plan"> => ({ log, plan });

// High readiness: Move 30 min, Eat 3 meals, Mind (check-in). All three quests done.
const fullDay = (date: string): LogEntry[] => [
  { id: `${date}-c`, date, type: "checkin", data: { mood: 4, energy: "high", sleepHours: 8 } },
  { id: `${date}-a`, date, type: "activity", data: { kind: "walk", minutes: 30, effort: "easy" } },
  ...[0, 1, 2].map((i) => ({
    id: `${date}-m${i}`, date, type: "meal" as const,
    data: { name: "Meal", kcal: 400, protein_g: 20, carbs_g: 50, fat_g: 15, source: "manual" as const, edited: false },
  })),
];

test("the week runs Monday to Sunday, from either end of it", () => {
  assert.deepEqual(weekDates(SUN), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  assert.deepEqual(weekDates(MON)[0], MON);
  assert.deepEqual(weekDates(PREV_SUN)[0], "2026-11-30");
});

test("no logs at all scores 0 on any day", () => {
  assert.equal(weeklyPlanScore(state([]), MON), 0);
  assert.equal(weeklyPlanScore(state([]), TUE), 0);
});

test("a fully logged Monday is 100% on Monday, and 50% on Tuesday with Tuesday still empty", () => {
  const log = fullDay(MON);
  assert.equal(weeklyPlanScore(state(log), MON), 100);
  assert.equal(weeklyPlanScore(state(log), TUE), 50);   // 3 of 6 quests
});

test("a past day with no log counts as 0 and still lowers the score", () => {
  // Monday done, Tuesday and Wednesday never logged: 3 of 9.
  assert.equal(weeklyPlanScore(state(fullDay(MON)), WED), 33);
});

test("future days are not counted", () => {
  // Wednesday is logged but today is Tuesday: Wednesday must not add to the score.
  const log = [...fullDay(MON), ...fullDay(WED)];
  assert.equal(weeklyPlanScore(state(log), TUE), 50);
});

test("a partly done day counts only the quests it completed", () => {
  // Check-in only on a medium day: Mind done, Move and Eat not. 1 of 3 on Monday.
  const log: LogEntry[] = [{ id: "c", date: MON, type: "checkin", data: { mood: 3, energy: "ok", sleepHours: 7 } }];
  assert.equal(weeklyPlanScore(state(log), MON), 33);
});

test("quests are judged by that day's readiness (a low day needs breathing for Mind)", () => {
  // Low energy: Move 10 min, Eat 2 meals, Mind needs 2 minutes of breathing. Breathing not logged: 2 of 3.
  const log: LogEntry[] = [
    { id: "c", date: MON, type: "checkin", data: { mood: 3, energy: "low", sleepHours: 7 } },
    { id: "a", date: MON, type: "activity", data: { kind: "walk", minutes: 10, effort: "easy" } },
    { id: "m1", date: MON, type: "meal", data: { name: "M", kcal: 400, protein_g: 1, carbs_g: 1, fat_g: 1, source: "manual", edited: false } },
    { id: "m2", date: MON, type: "meal", data: { name: "M", kcal: 400, protein_g: 1, carbs_g: 1, fat_g: 1, source: "manual", edited: false } },
  ];
  assert.equal(weeklyPlanScore(state(log), MON), 67);
});

test("week boundary: last week's days do not count, and a full past week counts once it is over", () => {
  const lastWeek = fullDay(PREV_SUN);
  assert.equal(weeklyPlanScore(state(lastWeek), MON), 0);       // Sunday belongs to the week before
  // Scored as its own week (Mon 30 Nov to Sun 6 Dec): only the Sunday is logged, so 3 of 21 quests.
  assert.equal(weeklyPlanScore(state(lastWeek), PREV_SUN), 14);
  // Full Monday to Sunday: seven days of log, three quests each.
  const week = weekDates(SUN).flatMap((d) => fullDay(d));
  assert.equal(weeklyPlanScore(state(week), SUN), 100);
  // Only Monday to Wednesday logged, scored on Sunday: 9 of 21.
  const partial = [MON, TUE, WED].flatMap((d) => fullDay(d));
  assert.equal(weeklyPlanScore(state(partial), SUN), 43);
});

const friend = (name: string, weeklyScore: number, streak: number, lastWeekScore = 0): SquadFriend =>
  ({ name, initial: name[0], colour: "#000000", weeklyScore, streak, lastWeekScore });

test("rankSquad sorts by weekly score first", () => {
  const ranked = rankSquad([
    { name: "B", weeklyScore: 40, streak: 9 },
    { name: "A", weeklyScore: 80, streak: 0 },
    { name: "C", weeklyScore: 60, streak: 0 },
  ]);
  assert.deepEqual(ranked.map((m) => [m.name, m.rank]), [["A", 1], ["C", 2], ["B", 3]]);
});

test("rankSquad breaks a tie on weekly score by streak, higher first", () => {
  const ranked = rankSquad([
    { name: "Low streak", weeklyScore: 50, streak: 2 },
    { name: "High streak", weeklyScore: 50, streak: 7 },
  ]);
  assert.deepEqual(ranked.map((m) => m.name), ["High streak", "Low streak"]);
});

test("rankSquad breaks a tie on score and streak by name, A to Z, so every rank is different", () => {
  const ranked = rankSquad([
    { name: "Zoe", weeklyScore: 50, streak: 3 },
    { name: "Amir", weeklyScore: 50, streak: 3 },
    { name: "Mei", weeklyScore: 50, streak: 3 },
  ]);
  assert.deepEqual(ranked.map((m) => [m.name, m.rank]), [["Amir", 1], ["Mei", 2], ["Zoe", 3]]);
});

test("squadBoard puts you in the right place: 3rd of 5 on a Tuesday with Monday done", () => {
  const friends = [
    friend("Jun", 97, 21), friend("Priya", 88, 9), friend("Sam", 41, 4), friend("Ren", 9, 1),
  ];
  const rows = squadBoard({ youName: "Maya", streak: 6, state: state(fullDay(MON)), friends, asOf: TUE });
  assert.deepEqual(rows.map((r) => [r.name, r.rank, r.isYou]), [
    ["Jun", 1, false], ["Priya", 2, false], ["Maya", 3, true], ["Sam", 4, false], ["Ren", 5, false],
  ]);
  assert.equal(rows[2].weeklyScore, 50);
});

test("squadBoard uses your streak as the tie-break against friends", () => {
  // Nothing logged on Monday: you are 0%. A friend also on 0% with a shorter streak ranks below you.
  const tied = squadBoard({ youName: "Maya", streak: 6, state: state([]), friends: [friend("Jun", 0, 2)], asOf: MON });
  assert.deepEqual(tied.map((r) => r.name), ["Maya", "Jun"]);
  // A friend on 50% ranks above you at 0%.
  const behind = squadBoard({ youName: "Maya", streak: 6, state: state([]), friends: [friend("Jun", 50, 2)], asOf: MON });
  assert.deepEqual(behind.map((r) => r.name), ["Jun", "Maya"]);
});

test("lastWeekTop is the friend or you with the highest score last week", () => {
  const friends = [friend("Jun", 50, 1, 92), friend("Priya", 60, 1, 55)];
  const rows = squadBoard({ youName: "Maya", streak: 6, state: state([]), friends, asOf: MON });
  assert.equal(lastWeekTop(rows)?.name, "Jun");
  assert.equal(lastWeekTop([]), null);
});

test("makeFriends is fixed by the code, gives three or four friends, and keeps scores in range", () => {
  const a = makeFriends("SJ2K7P");
  assert.deepEqual(makeFriends("SJ2K7P"), a);
  assert.ok(a.length === 3 || a.length === 4);
  assert.equal(new Set(a.map((f) => f.name)).size, a.length);
  for (const f of a) {
    assert.ok(f.weeklyScore >= 35 && f.weeklyScore <= 95);
    assert.ok(f.streak >= 0 && f.streak <= 12);
    assert.ok(f.lastWeekScore >= 30 && f.lastWeekScore <= 95);
    assert.equal(f.initial, f.name[0]);
  }
});

test("invite codes are six characters, easy to read out, and validated", () => {
  assert.equal(newSquadCode(() => 0), "AAAAAA");
  assert.equal(newSquadCode(() => 0.999), "999999");   // last character of the alphabet is 9
  assert.equal(isValidCode("sj2k7p"), true);      // case and spaces are fine
  assert.equal(isValidCode(" SJ2K7P "), true);
  assert.equal(isValidCode("SJ0K7P"), false);     // zero is not used
  assert.equal(isValidCode("SJI1K7"), false);     // I and 1 are not used
  assert.equal(isValidCode("SHORT"), false);
});

test("each day is judged by the plan as it stood that day (adaptive move target)", () => {
  // Medium day, 20 min walk, 3 meals, check-in. Move base raised to 30 from Tuesday, so Tuesday's walk falls short.
  const day = (date: string): LogEntry[] => [
    { id: `${date}-c`, date, type: "checkin", data: { mood: 3, energy: "ok", sleepHours: 7 } },
    { id: `${date}-a`, date, type: "activity", data: { kind: "walk", minutes: 20, effort: "easy" } },
    ...[0, 1, 2].map((i) => ({
      id: `${date}-m${i}`, date, type: "meal" as const,
      data: { name: "Meal", kcal: 400, protein_g: 20, carbs_g: 50, fat_g: 15, source: "manual" as const, edited: false },
    })),
  ];
  const s = {
    log: [...day(MON), ...day(TUE)],
    plan: { ...plan, moveBaseMinutes: 30 },
    planChanges: [{ date: TUE, field: "moveBaseMinutes" as const, from: 20, to: 30, reason: "test" }],
  };
  assert.equal(weeklyPlanScore(s, TUE), 83);   // Monday 3 of 3, Tuesday 2 of 3
});
