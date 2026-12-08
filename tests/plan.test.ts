import assert from "node:assert/strict";
import { test } from "node:test";
import type { Profile } from "../lib/types";
import { calcPlan } from "../lib/rules/plan.ts";
import { todayStr } from "../lib/dates.ts";

// Build a profile from the spec defaults, overriding only what a case needs.
const profile = (over: Partial<Profile> = {}): Profile => ({
  name: "Test", age: 28, sex: "female", heightCm: 165, weightKg: 70,
  activity: "light", goal: "lose_weight", days: 30, usualSleepHours: 7,
  obstacle: "tired", ...over,
});

// Test log 1
test("test 1: female 28, 165 cm, 70 kg, light, lose weight gives 1,450 kcal in deficit mode", () => {
  const plan = calcPlan(profile());
  assert.equal(plan.calorieTarget, 1450);
  assert.equal(plan.mode, "deficit");
});

// Test log 2
test("test 2: male 35, 180 cm, 85 kg, sedentary, lose weight gives 1,650 kcal in deficit mode", () => {
  const plan = calcPlan(profile({
    age: 35, sex: "male", heightCm: 180, weightKg: 85, activity: "sedentary",
  }));
  assert.equal(plan.calorieTarget, 1650);
  assert.equal(plan.mode, "deficit");
});

// Test log 3
test("test 3: female 45, 150 cm, 48 kg, sedentary, lose weight is lifted to the 1,200 floor", () => {
  const plan = calcPlan(profile({
    age: 45, heightCm: 150, weightKg: 48, activity: "sedentary",
  }));
  assert.equal(plan.calorieTarget, 1200);
  assert.equal(plan.mode, "deficit");
});

// Test log 4
test("test 4: female 16, 160 cm, 55 kg, moderate, lose weight gives 2,050 kcal in habits mode", () => {
  const plan = calcPlan(profile({
    age: 16, heightCm: 160, weightKg: 55, activity: "moderate",
  }));
  assert.equal(plan.calorieTarget, 2050);
  assert.equal(plan.mode, "habits");
});

// Mode by age and goal
test("age 18 is an adult, so the deficit applies; age 17 gets no subtraction", () => {
  const adult = calcPlan(profile({ age: 18 }));
  assert.equal(adult.mode, "deficit");
  assert.equal(adult.calorieTarget, 1550); // 1,480.25 x 1.375 = 2,035.3, less 500, rounds to 1,550

  const minor = calcPlan(profile({ age: 17 }));
  assert.equal(minor.mode, "habits");
  assert.equal(minor.calorieTarget, 2050); // 1,485.25 x 1.375 = 2,042.2, rounds to 2,050
});

test("under 18 is habits mode whatever the goal, with no subtraction", () => {
  const minor = profile({ age: 16, heightCm: 160, weightKg: 55, activity: "moderate" });
  for (const goal of ["lose_weight", "get_fitter", "feel_better"] as const) {
    assert.equal(calcPlan({ ...minor, goal }).mode, "habits");
    assert.equal(calcPlan({ ...minor, goal }).calorieTarget, 2050);
  }
});

test("adults with a goal other than lose weight are in maintain mode with no subtraction", () => {
  for (const goal of ["get_fitter", "feel_better"] as const) {
    const plan = calcPlan(profile({ goal }));
    assert.equal(plan.mode, "maintain");
    assert.equal(plan.calorieTarget, 1950); // 1,966.6 rounds to 1,950
  }
});

// Floor
test("the male floor is 1,500 kcal, not the female 1,200", () => {
  const plan = calcPlan(profile({
    age: 60, sex: "male", heightCm: 160, weightKg: 50, activity: "sedentary",
  }));
  assert.equal(plan.calorieTarget, 1500);
});

test("the floor applies to maintain and habits modes too", () => {
  // Maintain: 876.5 x 1.2 = 1,051.8, rounds to 1,050, so the 1,200 floor applies.
  const maintain = profile({
    age: 60, heightCm: 150, weightKg: 40, activity: "sedentary", goal: "get_fitter",
  });
  assert.equal(calcPlan(maintain).mode, "maintain");
  assert.equal(calcPlan(maintain).calorieTarget, 1200);

  // Habits: 934 x 1.2 = 1,120.8, rounds to 1,100, so the floor applies.
  const habits = profile({
    age: 16, heightCm: 140, weightKg: 30, activity: "sedentary", goal: "get_fitter",
  });
  assert.equal(calcPlan(habits).mode, "habits");
  assert.equal(calcPlan(habits).calorieTarget, 1200);
});

test("a target above the floor is not raised", () => {
  const plan = calcPlan(profile({ age: 35, sex: "male", heightCm: 180, weightKg: 85, activity: "moderate" }));
  assert.equal(plan.calorieTarget, 2300); // 2,797.8 less 500 = 2,297.8, rounds to 2,300
});

// Activity multipliers
test("each activity level uses its own multiplier", () => {
  const base = { age: 28, sex: "female", heightCm: 165, weightKg: 70, goal: "get_fitter" } as const;
  // BMR 1,430.25 (age 28 female, 165 cm, 70 kg)
  assert.equal(calcPlan(profile({ ...base, activity: "sedentary" })).calorieTarget, 1700); // x1.2 = 1,716.3
  assert.equal(calcPlan(profile({ ...base, activity: "light" })).calorieTarget, 1950); // x1.375 = 1,966.6
  assert.equal(calcPlan(profile({ ...base, activity: "moderate" })).calorieTarget, 2200); // x1.55 = 2,216.9
  assert.equal(calcPlan(profile({ ...base, activity: "very" })).calorieTarget, 2450); // x1.725 = 2,467.2
});

// Sleep target
test("under 18 the sleep target is 8 hours whatever the usual sleep", () => {
  assert.equal(calcPlan(profile({ age: 16, usualSleepHours: 5 })).sleepTargetHours, 8);
  assert.equal(calcPlan(profile({ age: 16, usualSleepHours: 10 })).sleepTargetHours, 8);
});

test("adults get their usual sleep raised to at least 7 and capped at 9", () => {
  const sleep = (usualSleepHours: number) => calcPlan(profile({ usualSleepHours })).sleepTargetHours;
  assert.equal(sleep(4), 7);
  assert.equal(sleep(6.9), 7);
  assert.equal(sleep(7), 7);
  assert.equal(sleep(8), 8);
  assert.equal(sleep(9), 9);
  assert.equal(sleep(9.5), 9);
  assert.equal(sleep(10), 9);
});

// Plan fields
test("the plan carries the profile's length and today's start date", () => {
  for (const days of [30, 60, 90] as const) {
    const plan = calcPlan(profile({ days }));
    assert.equal(plan.days, days);
  }
  assert.equal(calcPlan(profile()).startDate, todayStr());
});

test("calcPlan is pure: repeat calls agree and the profile is not changed", () => {
  const input = profile();
  const before = structuredClone(input);
  assert.deepEqual(calcPlan(input), calcPlan(input));
  assert.deepEqual(input, before);
});
