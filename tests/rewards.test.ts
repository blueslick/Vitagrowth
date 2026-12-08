import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BANNERS, DEFAULT_BANNER_ID, equippedBanner, nextBanner, unlockedBanners, xpAtLevel,
} from "../lib/rules/rewards.ts";

// The level formula from lib/store.ts, copied here so the tests can check xpAtLevel against it.
const levelOf = (xp: number) => Math.floor(xp / 100) + 1;

test("Seedling is the default banner and is unlocked from level 1", () => {
  assert.equal(DEFAULT_BANNER_ID, "seedling");
  assert.equal(BANNERS[0].id, "seedling");
  assert.equal(BANNERS[0].level, 1);
  assert.deepEqual(unlockedBanners(1).map((b) => b.id), ["seedling"]);
});

test("one banner every 10 levels from level 10 to 50, in order", () => {
  assert.deepEqual(BANNERS.map((b) => [b.id, b.level]), [
    ["seedling", 1], ["sprout", 10], ["bloom", 20], ["grove", 30], ["canopy", 40], ["evergreen", 50],
  ]);
});

test("banner ids and names are unique", () => {
  assert.equal(new Set(BANNERS.map((b) => b.id)).size, BANNERS.length);
  assert.equal(new Set(BANNERS.map((b) => b.name)).size, BANNERS.length);
});

test("unlockedBanners adds a banner exactly at its level", () => {
  assert.deepEqual(unlockedBanners(5).map((b) => b.id), ["seedling"]);
  assert.deepEqual(unlockedBanners(9).map((b) => b.id), ["seedling"]);
  assert.deepEqual(unlockedBanners(10).map((b) => b.id), ["seedling", "sprout"]);
  assert.deepEqual(unlockedBanners(19).map((b) => b.id), ["seedling", "sprout"]);
  assert.deepEqual(unlockedBanners(20).map((b) => b.id), ["seedling", "sprout", "bloom"]);
  assert.equal(unlockedBanners(50).length, BANNERS.length);
  assert.equal(unlockedBanners(99).length, BANNERS.length);
});

test("unlockedBanners treats levels below 1 as level 1", () => {
  assert.deepEqual(unlockedBanners(0).map((b) => b.id), ["seedling"]);
});

test("xpAtLevel is the lowest XP that gives that level", () => {
  for (const level of [1, 2, 5, 10, 20, 50]) {
    assert.equal(levelOf(xpAtLevel(level)), level);
    if (level > 1) assert.equal(levelOf(xpAtLevel(level) - 1), level - 1);
  }
  assert.equal(xpAtLevel(5), 400);
  assert.equal(xpAtLevel(10), 900);
});

test("nextBanner for Maya at level 5 and 440 XP is Sprout at level 10, 460 XP to go", () => {
  const next = nextBanner(5, 440);
  assert.ok(next);
  assert.equal(next.banner.id, "sprout");
  assert.equal(next.level, 10);
  assert.equal(next.xpToGo, 460);
});

test("nextBanner skips banners that are already unlocked", () => {
  const next = nextBanner(12, 1150);
  assert.equal(next?.banner.id, "bloom");
  assert.equal(next?.level, 20);
  assert.equal(next?.xpToGo, 1900 - 1150);
});

test("nextBanner is null once every banner is unlocked", () => {
  assert.equal(nextBanner(50, 4900), null);
  assert.equal(nextBanner(60, 5900), null);
});

test("nextBanner xpToGo is never negative", () => {
  assert.equal(nextBanner(9, 950)?.xpToGo, 0);
});

test("equippedBanner returns the saved banner when it is unlocked", () => {
  assert.equal(equippedBanner(10, "sprout").id, "sprout");
  assert.equal(equippedBanner(5, "seedling").id, "seedling");
});

test("equippedBanner falls back to Seedling when the saved banner is locked", () => {
  assert.equal(equippedBanner(5, "sprout").id, "seedling");
  assert.equal(equippedBanner(9, "bloom").id, "seedling");
});

test("equippedBanner falls back to Seedling for old data or an unknown id", () => {
  assert.equal(equippedBanner(5).id, "seedling");
  assert.equal(equippedBanner(5, null).id, "seedling");
  assert.equal(equippedBanner(5, "").id, "seedling");
  assert.equal(equippedBanner(60, "not-a-banner").id, "seedling");
});

test("every banner has a gradient, ink colour and motif", () => {
  for (const b of BANNERS) {
    assert.match(b.from, /^#[0-9A-F]{6}$/i);
    assert.match(b.to, /^#[0-9A-F]{6}$/i);
    assert.match(b.ink, /^#[0-9A-F]{6}$/i);
    assert.ok(["leaf", "stem", "bloom", "trees", "canopy", "pine"].includes(b.motif));
  }
});
