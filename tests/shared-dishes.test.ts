import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildMealName,
  cleanPeople,
  defaultSlot,
  formatPortion,
  portionsDiffer,
  recommendPortions,
  scaleDish,
  slotMealName,
  stepPortion,
  totalsFor,
} from "../app/log/_logic/shared-dishes.ts";
import { parseDishesReply } from "../lib/prompts.ts";

const dish = (kcal: number, name = "Dish") => ({
  name, kcal, protein_g: Math.round(kcal / 20), carbs_g: Math.round(kcal / 10), fat_g: Math.round(kcal / 30),
});
const table = [dish(400, "Sambal kangkong"), dish(600, "Sweet and sour pork"), dish(300, "Steamed fish")];

test("equal share: 4 people with plenty of calories left gives a quarter of each dish", () => {
  assert.deepEqual(recommendPortions(table, 4, 2000), [0.25, 0.25, 0.25]);
});

test("equal share: 2 people gives half of each dish", () => {
  assert.deepEqual(recommendPortions(table, 2, 3000), [0.5, 0.5, 0.5]);
});

test("people unknown, zero or invalid falls back to 2", () => {
  assert.equal(cleanPeople(null), 2);
  assert.equal(cleanPeople(undefined), 2);
  assert.equal(cleanPeople(0), 2);
  assert.equal(cleanPeople(-3), 2);
  assert.equal(cleanPeople(2.5), 2);
  assert.equal(cleanPeople(99), 2);
  assert.equal(cleanPeople(5), 5);
  assert.deepEqual(recommendPortions(table, null, 3000), [0.5, 0.5, 0.5]);
});

test("one person eating alone gets a whole dish when the day allows it", () => {
  assert.deepEqual(recommendPortions([dish(300)], 1, 2000), [1]);
});

test("trims the shares when the meal would pass about 40% of what is left", () => {
  // The table is 1300 kcal; 2 people would take half = 650 kcal.
  // 1000 left: budget 400, so the share drops from 0.5 to about 0.31 -> 0.25.
  assert.deepEqual(recommendPortions(table, 2, 1000), [0.25, 0.25, 0.25]);
  // 1700 left: budget 680 covers 650, so the equal share stays at 0.5.
  assert.deepEqual(recommendPortions(table, 2, 1700), [0.5, 0.5, 0.5]);
  // 1 person with 1000 left: budget 400 of 1300 -> 0.31 -> 0.25 (never the whole table).
  assert.deepEqual(recommendPortions(table, 1, 1000), [0.25, 0.25, 0.25]);
});

test("never goes below a quarter, even with nothing or less than nothing left", () => {
  assert.deepEqual(recommendPortions(table, 2, 0), [0.25, 0.25, 0.25]);
  assert.deepEqual(recommendPortions(table, 2, -300), [0.25, 0.25, 0.25]);
  assert.deepEqual(recommendPortions(table, 2, Number.NaN), [0.25, 0.25, 0.25]);
});

test("never goes above a whole dish", () => {
  for (const p of recommendPortions([dish(100), dish(100)], 1, 100000)) assert.ok(p <= 1);
});

test("many people still show at least a quarter, never 0", () => {
  assert.deepEqual(recommendPortions(table, 20, 3000), [0.25, 0.25, 0.25]);
});

test("no dishes gives no portions; zero kcal dishes are not trimmed", () => {
  assert.deepEqual(recommendPortions([], 2, 1000), []);
  assert.deepEqual(recommendPortions([dish(0)], 2, 0), [0.5]);
});

test("every recommended portion is a quarter step", () => {
  for (const people of [1, 2, 3, 4, 5, 6, 8, 12]) {
    for (const remaining of [0, 200, 500, 900, 1400, 2200]) {
      for (const p of recommendPortions(table, people, remaining)) {
        assert.equal((p * 4) % 1, 0, `${people} people, ${remaining} left -> ${p}`);
        assert.ok(p >= 0.25 && p <= 1);
      }
    }
  }
});

test("stepPortion moves one quarter and stops at 0 and 1", () => {
  assert.equal(stepPortion(0.5, 1), 0.75);
  assert.equal(stepPortion(0.5, -1), 0.25);
  assert.equal(stepPortion(0.25, -1), 0);
  assert.equal(stepPortion(0, -1), 0);
  assert.equal(stepPortion(1, 1), 1);
});

test("scaleDish and totalsFor use whole numbers that add up", () => {
  assert.deepEqual(scaleDish(dish(450), 0.25), { kcal: 113, protein_g: 6, carbs_g: 11, fat_g: 4 });
  const totals = totalsFor(table, [0.25, 0.5, 0]);
  const parts = [scaleDish(table[0], 0.25), scaleDish(table[1], 0.5)];
  assert.equal(totals.kcal, parts[0].kcal + parts[1].kcal);
  assert.equal(totals.protein_g, parts[0].protein_g + parts[1].protein_g);
  assert.deepEqual(totalsFor([], []), { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
});

test("changing a portion changes the total at once", () => {
  const before = totalsFor(table, [0.25, 0.25, 0.25]).kcal;
  const after = totalsFor(table, [0.5, 0.25, 0.25]).kcal;
  assert.equal(after - before, 100);
});

test("formatPortion shows quarters", () => {
  assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(formatPortion), ["0", "1/4", "1/2", "3/4", "1"]);
});

test("portionsDiffer compares lists", () => {
  assert.equal(portionsDiffer([0.25, 0.5], [0.25, 0.5]), false);
  assert.equal(portionsDiffer([0.25, 0.5], [0.25, 0.75]), true);
  assert.equal(portionsDiffer([0.25], [0.25, 0.25]), true);
});

test("buildMealName lists the dishes with portions and leaves out skipped dishes", () => {
  assert.equal(buildMealName(table, [0.25, 0.5, 0]), "Shared: 1/4 Sambal kangkong, 1/2 Sweet and sour pork");
});

test("buildMealName is cut to the meal name limit", () => {
  const long = [dish(100, "A very long dish name number one"), dish(100, "A very long dish name number two"), dish(100, "A very long dish name number three")];
  const name = buildMealName(long, [0.25, 0.25, 0.25]);
  assert.ok(name.length <= 80 && name.length >= 78, `length ${name.length}`);
  assert.ok(name.endsWith("…"));
});

// ---- parseDishesReply (the strict check on Claude's dishes reply) ----
const okDish = { name: " Steamed fish ", kcal: 312.4, protein_g: 40, carbs_g: 2, fat_g: 15, confidence: "high" };
const reply = (o: unknown) => JSON.stringify(o);

test("parseDishesReply accepts a good reply and rounds and trims it", () => {
  const r = parseDishesReply(reply({ is_food: true, people: 4, dishes: [okDish] }));
  assert.deepEqual(r, {
    dishes: [{ name: "Steamed fish", kcal: 312, protein_g: 40, carbs_g: 2, fat_g: 15, confidence: "high" }],
    people: 4,
  });
});

test("parseDishesReply reads a reply with text and stray braces around the JSON", () => {
  const r = parseDishesReply(`Here {you go}: ${reply({ is_food: true, people: null, dishes: [okDish] })} done {`);
  assert.ok(r && "dishes" in r && r.dishes.length === 1 && r.people === null);
});

test("parseDishesReply handles not_food and rejects replies that fail a check", () => {
  assert.deepEqual(parseDishesReply(reply({ is_food: false })), { error: "not_food" });
  assert.equal(parseDishesReply("not json"), null);
  assert.equal(parseDishesReply(reply({ is_food: true, people: 2, dishes: [] })), null);
  assert.equal(parseDishesReply(reply({ is_food: true, people: 2 })), null);
  assert.equal(parseDishesReply(reply({ is_food: true, dishes: [{ ...okDish, kcal: 2500 }] })), null);
  assert.equal(parseDishesReply(reply({ is_food: true, dishes: [{ ...okDish, kcal: -1 }] })), null);
  assert.equal(parseDishesReply(reply({ is_food: true, dishes: [{ ...okDish, name: " " }] })), null);
  // One bad dish rejects the whole reply.
  assert.equal(parseDishesReply(reply({ is_food: true, dishes: [okDish, { ...okDish, fat_g: "x" }] })), null);
  // More than 8 dishes is rejected.
  assert.equal(parseDishesReply(reply({ is_food: true, dishes: Array(9).fill(okDish) })), null);
});

test("parseDishesReply drops a bad headcount and defaults a bad confidence", () => {
  for (const people of [0, 21, 2.5, "4", null]) {
    const r = parseDishesReply(reply({ is_food: true, people, dishes: [{ ...okDish, confidence: "sure" }] }));
    assert.ok(r && "dishes" in r);
    assert.equal(r.people, null);
    assert.equal(r.dishes[0].confidence, "low");
  }
});

test("parseDishesReply keeps up to 6 clean ingredients and drops a bad list", () => {
  const good = parseDishesReply(reply({ is_food: true, dishes: [{ ...okDish, ingredients: [" rice ", "", 4, "chicken"] }] }));
  assert.ok(good && "dishes" in good);
  assert.deepEqual(good.dishes[0].ingredients, ["rice", "chicken"]);
  const bad = parseDishesReply(reply({ is_food: true, dishes: [{ ...okDish, ingredients: "rice" }] }));
  assert.ok(bad && "dishes" in bad);
  assert.equal("ingredients" in bad.dishes[0], false);
});

test("defaultSlot follows the time of day", () => {
  assert.deepEqual([6, 10, 11, 14, 15, 16, 17, 21, 22, 23, 2].map(defaultSlot),
    ["Breakfast", "Breakfast", "Lunch", "Lunch", "Snack", "Snack", "Dinner", "Dinner", "Snack", "Snack", "Snack"]);
});

test("slotMealName puts the slot first, then the portion, and stays within the limit", () => {
  assert.equal(slotMealName("Lunch", " Chicken rice "), "Lunch: Chicken rice");
  assert.equal(slotMealName("Dinner", "Steamed fish", "1/4"), "Dinner: 1/4 Steamed fish");
  const long = slotMealName("Snack", "x".repeat(200));
  assert.equal(long.length <= 80 && long.endsWith("…"), true);
});
