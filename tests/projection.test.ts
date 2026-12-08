import assert from "node:assert/strict";
import { test } from "node:test";
import type { Profile } from "../lib/types";
import { calcPlan, maintenanceKcal } from "../lib/rules/plan.ts";
import { expectedKgLost } from "../lib/rules/projection.ts";

// Same defaults as tests/plan.test.ts.
const profile = (over: Partial<Profile> = {}): Profile => ({
  name: "Test", age: 28, sex: "female", heightCm: 165, weightKg: 70,
  activity: "light", goal: "lose_weight", days: 30, usualSleepHours: 7,
  obstacle: "tired", ...over,
});

// Maya, the seeded demo (lib/seed.ts): female 28, 165 cm, 70 kg, light, lose weight, 30 days.
const maya = profile();

test("Maya: maintenance 1,950 and target 1,450, so the real deficit is 500", () => {
  assert.equal(maintenanceKcal(maya), 1950); // 1,966.6 rounded to the 50 kcal grid
  assert.equal(calcPlan(maya).calorieTarget, 1450);
});

test("Maya over 30 days expects 1.9 kg, the number the Your plan screen already showed", () => {
  assert.equal(expectedKgLost(maya, calcPlan(maya)), 1.9); // 500 x 30 / 7700 = 1.948
});

test("the same deficit over 60 days expects 3.9 kg", () => {
  const plan = calcPlan(profile({ days: 60 }));
  assert.equal(expectedKgLost(profile({ days: 60 }), plan), 3.9); // 500 x 60 / 7700 = 3.896
});

// Test log 3: female 45, 150 cm, 48 kg, sedentary, lose weight, lifted to the 1,200 floor.
test("floor case (test log 3): the real deficit is 50 kcal, so 0.2 kg, not the 1.9 a full 500 would give", () => {
  const floorProfile = profile({ age: 45, heightCm: 150, weightKg: 48, activity: "sedentary" });
  const plan = calcPlan(floorProfile);
  assert.equal(plan.calorieTarget, 1200);
  assert.equal(maintenanceKcal(floorProfile), 1250); // 1,237.8 rounded to the grid
  assert.equal(expectedKgLost(floorProfile, plan), 0.2); // 50 x 30 / 7700 = 0.195
});

test("a floor below maintenance is still a deficit, scaled by the days", () => {
  const floorProfile = profile({ age: 45, heightCm: 150, weightKg: 48, activity: "sedentary", days: 90 });
  // 50 x 90 / 7700 = 0.584
  assert.equal(expectedKgLost(floorProfile, calcPlan(floorProfile)), 0.6);
});

test("outside deficit mode the expected change is zero", () => {
  for (const over of [{ goal: "get_fitter" }, { goal: "feel_better" }, { age: 16 }] as const) {
    const p = profile(over);
    assert.equal(expectedKgLost(p, calcPlan(p)), 0);
  }
});

test("a floor above maintenance gives a negative (gain) number rather than a loss", () => {
  // Maintenance 1,050 (876.5 x 1.2 = 1,051.8), target lifted to the 1,200 floor.
  const p = profile({ age: 60, heightCm: 150, weightKg: 40, activity: "sedentary" });
  const plan = calcPlan(p);
  assert.equal(plan.calorieTarget, 1200);
  assert.equal(maintenanceKcal(p), 1050);
  assert.equal(expectedKgLost(p, plan), -0.6); // -150 x 30 / 7700 = -0.584
});

test("expectedKgLost is pure: repeat calls agree and the inputs are not changed", () => {
  const plan = calcPlan(maya);
  const before = structuredClone({ maya, plan });
  assert.equal(expectedKgLost(maya, plan), expectedKgLost(maya, plan));
  assert.deepEqual({ maya, plan }, before);
});
