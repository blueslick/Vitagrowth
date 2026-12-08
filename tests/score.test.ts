import assert from "node:assert/strict";
import { test } from "node:test";
import type { LogEntry, Quest } from "../lib/types";
import { scoreDay } from "../lib/rules/score.ts";

// Local fixtures intentionally do not depend on getQuests / T13.
// Fixtures use the shared LogEntry and Quest contract.
const lowQuests: Quest[] = [
  { id: "move", title: "Move", unit: "minutes", target: 10 },
  { id: "eat", title: "Eat", unit: "meals", target: 2 },
  { id: "mind", title: "Mind", unit: "checkin", target: 1, needsBreathing: true },
];
const base = { id: "fixture", date: "2026-12-08" };
const checkin: LogEntry = { ...base, type: "checkin", data: { mood: 2, energy: "low", sleepHours: 5 } };
const walk = (minutes: number): LogEntry => ({
  ...base, type: "activity", data: { kind: "walk", minutes, effort: "easy" },
});
const meal = (): LogEntry => ({
  ...base, type: "meal",
  data: { name: "Meal", kcal: 400, protein_g: 20, carbs_g: 50, fat_g: 15, source: "manual", edited: false },
});
const breathing = (seconds = 120): LogEntry => ({
  ...base, type: "breathing", data: { seconds },
});
const fullDay = (): LogEntry[] => [
  checkin, walk(10), meal(), meal(), breathing(),
];

test("empty entries earn nothing and do not qualify for a streak", () => {
  const expected = { xp: 0, questsDone: [], streakCounts: false };
  assert.deepEqual(scoreDay([], lowQuests), expected);
  assert.deepEqual(scoreDay([], []), expected);
});

test("low day check-in and ten-minute walk earn 40 XP, Move only", () => {
  assert.deepEqual(scoreDay([checkin, walk(10)], lowQuests), {
    xp: 40, questsDone: ["move"], streakCounts: true,
  });
});

test("adding two meals and completed breathing earns 80 XP and all quests", () => {
  assert.deepEqual(scoreDay(fullDay(), lowQuests), {
    xp: 80, questsDone: ["move", "eat", "mind"], streakCounts: true,
  });
});

test("split walks complete Move only when their sum reaches its target", () => {
  assert.deepEqual(scoreDay([checkin, walk(4), walk(5)], lowQuests), {
    xp: 10, questsDone: [], streakCounts: false,
  });
  assert.deepEqual(scoreDay([checkin, walk(4), walk(6)], lowQuests), {
    xp: 40, questsDone: ["move"], streakCounts: true,
  });
  assert.equal(scoreDay([checkin, walk(10), walk(10)], lowQuests).xp, 40);
});

test("duplicate check-ins award check-in XP only once", () => {
  assert.deepEqual(scoreDay([checkin, ...fullDay()], lowQuests), {
    xp: 80, questsDone: ["move", "eat", "mind"], streakCounts: true,
  });
});

test("the fourth meal adds no XP beyond the three-meal cap", () => {
  const threeMeals = [...fullDay(), meal()];
  assert.deepEqual(scoreDay(threeMeals, lowQuests), {
    xp: 90, questsDone: ["move", "eat", "mind"], streakCounts: true,
  });
  assert.deepEqual(scoreDay([...threeMeals, meal()], lowQuests),
    scoreDay(threeMeals, lowQuests));
});

test("an unfinished or short breathing session cannot complete Mind", () => {
  for (const session of [breathing(0), breathing(60), breathing(119)]) {
    assert.deepEqual(scoreDay([checkin, walk(10), meal(), meal(), session], lowQuests), {
      xp: 60, questsDone: ["move", "eat"], streakCounts: true,
    });
  }
  assert.deepEqual(scoreDay([checkin, breathing(60), breathing(60)], lowQuests), {
    xp: 10, questsDone: [], streakCounts: false,
  });
});

test("Eat uses the quest meal count independently of the XP cap", () => {
  const quests: Quest[] = [{ id: "eat", title: "Eat", unit: "meals", target: 4 }];
  assert.deepEqual(scoreDay([checkin, meal(), meal(), meal()], quests), {
    xp: 40, questsDone: [], streakCounts: false,
  });
  assert.deepEqual(scoreDay([checkin, meal(), meal(), meal(), meal()], quests), {
    xp: 40, questsDone: ["eat"], streakCounts: true,
  });
});

test("Move uses the supplied target and a partial quest list earns no all-quest bonus", () => {
  const quests: Quest[] = [{ id: "move", title: "Move", unit: "minutes", target: 20 }];
  assert.equal(scoreDay([checkin, walk(10)], quests).xp, 10);
  assert.deepEqual(scoreDay([checkin, walk(20)], quests), {
    xp: 40, questsDone: ["move"], streakCounts: true,
  });
});

test("Mind needs only a check-in when breathing is not required", () => {
  assert.deepEqual(scoreDay([checkin], [{ id: "mind", title: "Mind", unit: "checkin", target: 1, needsBreathing: false }]), {
    xp: 10, questsDone: ["mind"], streakCounts: true,
  });
});

test("without a check-in completed Move and Eat do not qualify for a streak", () => {
  assert.deepEqual(scoreDay([walk(10), meal(), meal(), breathing()], lowQuests), {
    xp: 50, questsDone: ["move", "eat"], streakCounts: false,
  });
});

test("no assigned quests means no quest awards or streak qualification", () => {
  assert.deepEqual(scoreDay(fullDay(), []), {
    xp: 30, questsDone: [], streakCounts: false,
  });
});

test("scoring is repeatable and leaves frozen inputs unchanged", () => {
  const entries = fullDay();
  const quests = structuredClone(lowQuests);
  const before = structuredClone({ entries, quests });
  entries.forEach(Object.freeze);
  quests.forEach(Object.freeze);
  Object.freeze(entries);
  Object.freeze(quests);
  const first = scoreDay(entries, quests);
  first.questsDone.push("external change");
  assert.deepEqual(scoreDay(entries, quests), {
    xp: 80, questsDone: ["move", "eat", "mind"], streakCounts: true,
  });
  assert.deepEqual({ entries, quests }, before);
});
