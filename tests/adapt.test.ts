// T42: adaptive plan. Every rule, its bounds, idempotence, too little data and non-deficit modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { LogEntry, Plan, PlanChange, Profile } from "../lib/types";
import { adaptPlan, describeChange, planOn } from "../lib/rules/adapt.ts";
import { calcPlan } from "../lib/rules/plan.ts";
import { getQuests } from "../lib/rules/quests.ts";

// Maya: maintenance 1,950, calcPlan target 1,450, so the calorie ceiling is 1,950 - 250 = 1,700.
const maya: Profile = {
  name: "Maya", age: 28, sex: "female", heightCm: 165, weightKg: 70,
  activity: "light", goal: "lose_weight", days: 60, usualSleepHours: 7, obstacle: "tired",
};

const START = "2026-12-03";
const DAY14 = "2026-12-16"; // day 14: the review window is 9 to 15 December (7 days)
const WINDOW = ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"];

const basePlan = (over: Partial<Plan> = {}): Plan => ({
  ...calcPlan(maya), startDate: START, days: 60, ...over,
});

interface DaySpec { move?: number; kcal?: number[] }

// One check-in per day (mood 3, energy ok, 7 h = a medium day), plus the given activity and meals.
function logFor(dates: string[], specs: (DaySpec | null)[]): LogEntry[] {
  const log: LogEntry[] = [];
  dates.forEach((date, i) => {
    const s = specs[i];
    if (!s) return;
    log.push({ id: `${date}-c`, date, type: "checkin", data: { mood: 3, energy: "ok", sleepHours: 7 } });
    if (s.move) log.push({ id: `${date}-a`, date, type: "activity", data: { kind: "walk", minutes: s.move, effort: "easy" } });
    (s.kcal ?? []).forEach((kcal, j) =>
      log.push({ id: `${date}-m${j}`, date, type: "meal",
        data: { name: "Meal", kcal, protein_g: 10, carbs_g: 10, fat_g: 10, source: "text", edited: false } }));
  });
  return log;
}

const active = (n: number): (DaySpec | null)[] =>
  WINDOW.map((_, i) => (i < n ? { move: 30, kcal: [500] } : { kcal: [500] }));

// ---- when it runs ----

test("nothing happens before day 7", () => {
  const plan = basePlan({ startDate: "2026-12-10" }); // 2026-12-15 is day 6
  const res = adaptPlan(maya, plan, logFor(WINDOW, active(7)), "2026-12-15");
  assert.equal(res.plan, plan);
  assert.deepEqual(res.changes, []);
});

test("day 7 reviews the first week using only the finished days from the plan's start", () => {
  const plan = basePlan({ startDate: "2026-12-09" });
  const log = logFor(WINDOW, active(7));
  const res = adaptPlan(maya, plan, log, "2026-12-15"); // day 7: window is 9 to 14 December, 6 days
  assert.equal(res.plan.adaptedWeeks, 1);
  assert.equal(res.plan.moveBaseMinutes, 25);
  assert.match(res.changes[0].reason, /6 of 6 days/);
});

test("the plan stops adapting after its last full week", () => {
  const plan = basePlan({ days: 30, adaptedWeeks: 4 });
  const res = adaptPlan(maya, plan, logFor(WINDOW, active(7)), "2026-12-31"); // day 29 of 30
  assert.equal(res.plan, plan);
});

test("a late open reviews once, for the latest week only", () => {
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, active(7)), DAY14);
  assert.equal(res.plan.adaptedWeeks, 2);
  // Day 17 with nothing reviewed yet: weeks 1 and 2 are both reached, but only one review runs, on 12 to 18 December.
  const lateWindow = ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
  const later = adaptPlan(maya, basePlan({ adaptedWeeks: 0 }), logFor(lateWindow, lateWindow.map(() => ({ move: 30, kcal: [500] }))), "2026-12-19");
  assert.equal(later.plan.adaptedWeeks, 2);
  assert.equal(later.changes.filter((c) => c.field === "moveBaseMinutes").length, 1);
});

// ---- move quest ----

test("move quest met on 7 of 7 days goes 20 to 25, with the reason", () => {
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, active(7)), DAY14);
  assert.equal(res.plan.moveBaseMinutes, 25);
  assert.deepEqual(res.changes.find((c) => c.field === "moveBaseMinutes"), {
    date: DAY14, field: "moveBaseMinutes", from: 20, to: 25, reason: "You hit your move quest on 7 of 7 days.",
  });
});

test("met on 6 of 7 days still raises it; 5 of 7 does not", () => {
  assert.equal(adaptPlan(maya, basePlan(), logFor(WINDOW, active(6)), DAY14).plan.moveBaseMinutes, 25);
  const five = adaptPlan(maya, basePlan(), logFor(WINDOW, active(5)), DAY14);
  assert.equal(five.plan.moveBaseMinutes, undefined);
  assert.equal(five.changes.length, 0);
});

test("the move base stops at 45 minutes", () => {
  const plan = basePlan({ moveBaseMinutes: 45 });
  const log = logFor(WINDOW, WINDOW.map(() => ({ move: 90, kcal: [500] })));
  const res = adaptPlan(maya, plan, log, DAY14);
  assert.equal(res.plan.moveBaseMinutes, 45);
  assert.equal(res.changes.length, 0);
  assert.equal(res.plan.adaptedWeeks, 2); // still marked as reviewed
});

test("met on 2 of 7 days eases it 20 to 15; 3 of 7 does not", () => {
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, active(2)), DAY14);
  assert.equal(res.plan.moveBaseMinutes, 15);
  const c = res.changes.find((x) => x.field === "moveBaseMinutes")!;
  assert.equal(c.from, 20);
  assert.equal(c.to, 15);
  assert.match(c.reason, /2 of 7 days/);
  assert.equal(adaptPlan(maya, basePlan(), logFor(WINDOW, active(3)), DAY14).plan.moveBaseMinutes, undefined);
});

test("the move base never goes below 10 minutes", () => {
  const plan = basePlan({ moveBaseMinutes: 10 });
  const res = adaptPlan(maya, plan, logFor(WINDOW, active(0)), DAY14);
  assert.equal(res.plan.moveBaseMinutes, 10);
  assert.equal(res.changes.length, 0);
});

test("a day counts as met against the readiness that day, not a fixed 20", () => {
  // A low day (poor sleep) needs only 10 minutes, so 10 minutes meets it.
  const log = logFor(WINDOW, WINDOW.map(() => ({ move: 10 }))).map((e) =>
    e.type === "checkin" ? { ...e, data: { ...e.data, sleepHours: 5 } } : e);
  const res = adaptPlan(maya, basePlan(), log, DAY14);
  assert.equal(res.plan.moveBaseMinutes, 25);
});

// ---- too little data ----

test("fewer than 4 logged days changes nothing, but the week is marked reviewed", () => {
  const specs = WINDOW.map((_, i) => (i < 3 ? { move: 30, kcal: [500] } : null));
  const plan = basePlan();
  const res = adaptPlan(maya, plan, logFor(WINDOW, specs), DAY14);
  assert.deepEqual(res.changes, []);
  assert.equal(res.plan.adaptedWeeks, 2);
  assert.equal(res.plan.moveBaseMinutes, undefined);
  assert.equal(res.plan.calorieTarget, plan.calorieTarget);
});

test("exactly 4 logged days is enough", () => {
  const specs = WINDOW.map((_, i) => (i < 4 ? { move: 5, kcal: [500] } : null));
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, specs), DAY14);
  assert.equal(res.plan.moveBaseMinutes, 15); // 0 of 7 met
});

test("an empty log changes nothing", () => {
  const res = adaptPlan(maya, basePlan(), [], DAY14);
  assert.deepEqual(res.changes, []);
});

// ---- calorie target ----

const overDays = (within: number): (DaySpec | null)[] =>
  WINDOW.map((_, i) => ({ move: 25, kcal: [i < within ? 1000 : 1600] })); // 1,000 within 1,450; 1,600 over

test("within the calorie target on 2 of 7 days raises it by 100", () => {
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, overDays(2)), DAY14);
  assert.equal(res.plan.calorieTarget, 1550);
  const c = res.changes.find((x) => x.field === "calorieTarget")!;
  assert.deepEqual([c.from, c.to], [1450, 1550]);
  assert.match(c.reason, /within 1,450 kcal on 2 of 7 days/);
});

test("within the target on 3 of 7 days leaves it alone", () => {
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, overDays(3)), DAY14);
  assert.equal(res.plan.calorieTarget, 1450);
});

test("the calorie target never rises above maintenance minus 250", () => {
  const near = adaptPlan(maya, basePlan({ calorieTarget: 1650 }), logFor(WINDOW, overDays(0).map((d) => ({ ...d, kcal: [1900] }))), DAY14);
  assert.equal(near.plan.calorieTarget, 1700); // 1,650 + 100 is capped at 1,700
  const atCeiling = adaptPlan(maya, basePlan({ calorieTarget: 1700 }), logFor(WINDOW, overDays(0).map((d) => ({ ...d, kcal: [1900] }))), DAY14);
  assert.equal(atCeiling.plan.calorieTarget, 1700);
  assert.ok(!atCeiling.changes.some((c) => c.field === "calorieTarget"));
});

test("the calorie target is never lowered, even when every day is well under it", () => {
  const plan = basePlan();
  const res = adaptPlan(maya, plan, logFor(WINDOW, WINDOW.map(() => ({ move: 25, kcal: [300] }))), DAY14);
  assert.equal(res.plan.calorieTarget, plan.calorieTarget);
});

test("a calorie floor plan is not raised past the ceiling below it", () => {
  const small: Profile = { ...maya, age: 45, heightCm: 150, weightKg: 48, activity: "sedentary" };
  const plan = { ...calcPlan(small), startDate: START, days: 60 };
  assert.equal(plan.calorieTarget, 1200); // floor
  const res = adaptPlan(small, plan, logFor(WINDOW, WINDOW.map(() => ({ move: 25, kcal: [1500] }))), DAY14);
  assert.equal(res.plan.calorieTarget, 1200); // maintenance 1,400 - 250 = 1,150 is below the floor
});

test("calories need 4 days with meals", () => {
  const specs = WINDOW.map((_, i) => ({ move: 25, kcal: i < 3 ? [1600] : [] }));
  const res = adaptPlan(maya, basePlan(), logFor(WINDOW, specs), DAY14);
  assert.equal(res.plan.calorieTarget, 1450);
});

test("maintain and habits modes never change calories", () => {
  const over = logFor(WINDOW, WINDOW.map(() => ({ move: 25, kcal: [4000] })));
  const keep = adaptPlan({ ...maya, goal: "get_fitter" }, basePlan({ mode: "maintain", calorieTarget: 1950 }), over, DAY14);
  assert.equal(keep.plan.calorieTarget, 1950);
  const teen: Profile = { ...maya, age: 16, heightCm: 160, weightKg: 55, activity: "moderate" };
  const habits = adaptPlan(teen, { ...calcPlan(teen), startDate: START, days: 60 }, over, DAY14);
  assert.equal(habits.plan.mode, "habits");
  assert.equal(habits.plan.calorieTarget, 2050);
  assert.ok(!habits.changes.some((c) => c.field === "calorieTarget"));
});

test("habits mode still adapts the move quest, and sleep stays put", () => {
  const teen: Profile = { ...maya, age: 16, heightCm: 160, weightKg: 55, activity: "moderate" };
  const plan = { ...calcPlan(teen), startDate: START, days: 60 };
  const res = adaptPlan(teen, plan, logFor(WINDOW, active(7)), DAY14);
  assert.equal(res.plan.moveBaseMinutes, 25);
  assert.equal(res.plan.sleepTargetHours, 8);
});

test("the sleep target never changes", () => {
  const log = logFor(WINDOW, active(7)).map((e) => (e.type === "checkin" ? { ...e, data: { ...e.data, sleepHours: 5 } } : e));
  const res = adaptPlan(maya, basePlan(), log, DAY14);
  assert.equal(res.plan.sleepTargetHours, basePlan().sleepTargetHours);
});

// ---- idempotence and purity ----

test("running it twice for the same week changes nothing the second time", () => {
  const log = logFor(WINDOW, overDays(1));
  const first = adaptPlan(maya, basePlan(), log, DAY14);
  assert.ok(first.changes.length > 0);
  const second = adaptPlan(maya, first.plan, log, DAY14, first.changes);
  assert.equal(second.plan, first.plan);
  assert.deepEqual(second.changes, []);
  // Later the same week is still the same week.
  const laterThatWeek = adaptPlan(maya, first.plan, log, "2026-12-20", first.changes);
  assert.equal(laterThatWeek.plan, first.plan);
});

test("the next week can change it again, one step at a time", () => {
  const w1 = adaptPlan(maya, basePlan(), logFor(WINDOW, active(7)), DAY14);
  const week2 = ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"];
  // Move base is now 25: 30 minutes still meets it.
  const w2 = adaptPlan(maya, w1.plan, logFor(week2, week2.map(() => ({ move: 30, kcal: [500] }))), "2026-12-23", w1.changes);
  assert.equal(w2.plan.moveBaseMinutes, 30);
  assert.equal(w2.plan.adaptedWeeks, 3);
});

test("it does not modify its inputs", () => {
  const plan = basePlan();
  const log = logFor(WINDOW, active(7));
  const frozenPlan = JSON.stringify(plan);
  const frozenLog = JSON.stringify(log);
  adaptPlan(maya, Object.freeze({ ...plan }), Object.freeze(log), DAY14);
  assert.equal(JSON.stringify(plan), frozenPlan);
  assert.equal(JSON.stringify(log), frozenLog);
});

test("a Maya-shaped first week (active 4 of 6 days, under her calorie target) changes nothing", () => {
  const dates = WINDOW.slice(0, 6);
  const specs: (DaySpec | null)[] = [{ move: 30 }, {}, { move: 30 }, {}, { move: 30 }, { move: 30 }].map((s) => ({ ...s, kcal: [1300] }));
  const plan = basePlan({ startDate: "2026-12-09", days: 30 });
  const res = adaptPlan(maya, plan, logFor(dates, specs), "2026-12-15");
  assert.deepEqual(res.changes, []);
  assert.equal(res.plan.adaptedWeeks, 1);
  assert.equal(res.plan.calorieTarget, 1450);
});

// ---- getQuests and planOn ----

test("getQuests without moveBaseMinutes is the original 30 / 20 / 10", () => {
  const move = (r: "low" | "medium" | "high", plan: Plan) => getQuests(r, plan)[0].target;
  const p = basePlan();
  assert.deepEqual([move("high", p), move("medium", p), move("low", p)], [30, 20, 10]);
  const p20 = basePlan({ moveBaseMinutes: 20 });
  assert.deepEqual([move("high", p20), move("medium", p20), move("low", p20)], [30, 20, 10]);
});

test("getQuests uses moveBaseMinutes: medium is the base, high adds 10, low stays 10", () => {
  const p = basePlan({ moveBaseMinutes: 25 });
  const q = (r: "low" | "medium" | "high") => getQuests(r, p)[0];
  assert.equal(q("medium").target, 25);
  assert.equal(q("medium").title, "Move for 25 minutes");
  assert.equal(q("high").target, 35);
  assert.equal(q("low").target, 10);
  assert.equal(getQuests("low", basePlan({ moveBaseMinutes: 10 }))[0].target, 10);
});

test("planOn keeps past days at the move target they had, so old scores do not move", () => {
  const history: PlanChange[] = [
    { date: "2026-12-09", field: "moveBaseMinutes", from: 20, to: 25, reason: "x" },
    { date: "2026-12-16", field: "moveBaseMinutes", from: 25, to: 30, reason: "x" },
  ];
  const plan = basePlan({ moveBaseMinutes: 30 });
  const base = (d: string) => planOn(plan, history, d).moveBaseMinutes ?? 20;
  assert.equal(base("2026-12-05"), 20);
  assert.equal(base("2026-12-09"), 25);
  assert.equal(base("2026-12-15"), 25);
  assert.equal(base("2026-12-16"), 30);
  assert.equal(base("2026-12-30"), 30);
  assert.equal(planOn(plan, [], "2026-12-05"), plan);
  assert.equal(planOn(plan, undefined, "2026-12-05"), plan);
});

test("describeChange gives the coach one plain line", () => {
  assert.equal(
    describeChange({ date: DAY14, field: "moveBaseMinutes", from: 20, to: 25, reason: "You hit your move quest on 6 of 7 days." }),
    "Move quest 20 to 25 min. You hit your move quest on 6 of 7 days.",
  );
  assert.match(
    describeChange({ date: DAY14, field: "calorieTarget", from: 1450, to: 1550, reason: "r." }),
    /^Calorie target 1,450 to 1,550 kcal\./,
  );
});
