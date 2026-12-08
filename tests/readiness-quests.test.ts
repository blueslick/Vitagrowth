import assert from "node:assert/strict";
import { test } from "node:test";
import type { Checkin, LogEntry, Plan, Quest, Readiness } from "../lib/types";
import { getReadiness } from "../lib/rules/readiness.ts";
import { getQuests } from "../lib/rules/quests.ts";
import { scoreDay } from "../lib/rules/score.ts";
import * as rules from "../lib/rules/index.ts";

const checkin = (over: Partial<Checkin> = {}): Checkin => ({
  mood: 4, energy: "ok", sleepHours: 7, ...over,
});

const plan: Plan = {
  mode: "deficit", calorieTarget: 1450, sleepTargetHours: 8,
  startDate: "2026-12-02", days: 30,
};

const LOW_QUESTS: Quest[] = [
  { id: "move", title: "Move for 10 minutes", target: 10, unit: "minutes" },
  { id: "eat", title: "Log 2 meals", target: 2, unit: "meals" },
  { id: "mind", title: "Check in and breathe for 2 minutes", target: 1, unit: "checkin", needsBreathing: true },
];
const MEDIUM_QUESTS: Quest[] = [
  { id: "move", title: "Move for 20 minutes", target: 20, unit: "minutes" },
  { id: "eat", title: "Log 3 meals", target: 3, unit: "meals" },
  { id: "mind", title: "Check in", target: 1, unit: "checkin" },
];
const HIGH_QUESTS: Quest[] = [
  { id: "move", title: "Move for 30 minutes", target: 30, unit: "minutes" },
  { id: "eat", title: "Log 3 meals", target: 3, unit: "meals" },
  { id: "mind", title: "Check in", target: 1, unit: "checkin" },
];

// Readiness: test log 5 and 6
test("test 5: sleep 5, mood 4, energy high is low readiness", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 5, mood: 4, energy: "high" })), "low");
});

test("test 6: sleep 8, mood 4, energy ok is high readiness", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 8, mood: 4, energy: "ok" })), "high");
});

// Readiness: boundaries and edge cases
test("low: sleep under 6 hours, even by a fraction", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 5.9 })), "low");
  assert.equal(getReadiness(checkin({ sleepHours: 0 })), "low");
});

test("sleep of exactly 6 hours is not low on its own", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 6, mood: 3, energy: "ok" })), "medium");
});

test("low: mood 2 or below, but mood 3 is not low on its own", () => {
  assert.equal(getReadiness(checkin({ mood: 2 })), "low");
  assert.equal(getReadiness(checkin({ mood: 1 })), "low");
  assert.equal(getReadiness(checkin({ mood: 3, sleepHours: 8, energy: "ok" })), "medium");
});

test("low: energy low, whatever sleep and mood say", () => {
  assert.equal(getReadiness(checkin({ energy: "low", sleepHours: 9, mood: 5 })), "low");
});

test("low is checked first, so one bad signal beats good ones", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 5.5, mood: 5, energy: "high" })), "low");
});

test("high needs sleep of 7 or more, not 6.9", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 7, mood: 4, energy: "ok" })), "high");
  assert.equal(getReadiness(checkin({ sleepHours: 6.9, mood: 4, energy: "ok" })), "medium");
});

test("high needs mood 4 or above, not 3", () => {
  assert.equal(getReadiness(checkin({ mood: 4 })), "high");
  assert.equal(getReadiness(checkin({ mood: 3 })), "medium");
});

test("high accepts energy ok or high", () => {
  assert.equal(getReadiness(checkin({ energy: "ok" })), "high");
  assert.equal(getReadiness(checkin({ energy: "high" })), "high");
});

test("medium is everything else: sleep 6.5 with mood 5 and high energy is medium, not high", () => {
  assert.equal(getReadiness(checkin({ sleepHours: 6.5, mood: 5, energy: "high" })), "medium");
});

// Quests: one exact table per readiness
test("low readiness gives 10 minutes move, 2 meals, and check-in with breathing", () => {
  assert.deepEqual(getQuests("low", plan), LOW_QUESTS);
});

test("medium readiness gives 20 minutes move, 3 meals, and check-in", () => {
  assert.deepEqual(getQuests("medium", plan), MEDIUM_QUESTS);
});

test("high readiness gives 30 minutes move, 3 meals, and check-in", () => {
  assert.deepEqual(getQuests("high", plan), HIGH_QUESTS);
});

test("only the low-readiness Mind quest needs breathing", () => {
  for (const readiness of ["medium", "high"] as const) {
    const mind = getQuests(readiness, plan).find((q) => q.id === "mind");
    assert.equal(mind?.needsBreathing, undefined, readiness);
  }
  const lowMind = getQuests("low", plan).find((q) => q.id === "mind");
  assert.equal(lowMind?.needsBreathing, true);
});

test("the quest list always has move, eat, mind in that order", () => {
  for (const readiness of ["low", "medium", "high"] as const) {
    assert.deepEqual(getQuests(readiness, plan).map((q) => q.id), ["move", "eat", "mind"]);
  }
});

test("getQuests output does not depend on the plan argument", () => {
  const other: Plan = { ...plan, mode: "habits", calorieTarget: 2050, days: 90 };
  for (const readiness of ["low", "medium", "high"] as const) {
    assert.deepEqual(getQuests(readiness, other), getQuests(readiness, plan));
  }
});

// Spec flow: check-in through readiness into quests
test("test 5 end to end: the check-in produces the low-readiness quests", () => {
  const readiness: Readiness = getReadiness(checkin({ sleepHours: 5, mood: 4, energy: "high" }));
  assert.deepEqual(getQuests(readiness, plan), LOW_QUESTS);
});

test("test 7: a low day with a check-in and a 10-minute walk counts toward the streak", () => {
  const base = { id: "fixture", date: "2026-12-08" };
  const entries: LogEntry[] = [
    { ...base, type: "checkin", data: { mood: 2, energy: "low", sleepHours: 5 } },
    { ...base, type: "activity", data: { kind: "walk", minutes: 10, effort: "easy" } },
  ];
  const result = scoreDay(entries, getQuests("low", plan));
  assert.deepEqual(result.questsDone, ["move"]);
  assert.equal(result.streakCounts, true);
});

// Public entry point
test("lib/rules/index.ts exposes the four rules", () => {
  assert.equal(typeof rules.calcPlan, "function");
  assert.equal(typeof rules.getReadiness, "function");
  assert.equal(typeof rules.getQuests, "function");
  assert.equal(typeof rules.scoreDay, "function");
  assert.equal(rules.getReadiness, getReadiness);
  assert.equal(rules.getQuests, getQuests);
});
