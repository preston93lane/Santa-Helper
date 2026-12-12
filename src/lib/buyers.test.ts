import { test } from "node:test";
import assert from "node:assert/strict";
import { buyerOf, buyersText, clampQty, manySummary } from "./buyers.ts";
import type { Gift } from "./types.ts";

const base: Gift = {
  id: "p",
  recipient_id: "r",
  game_id: null,
  occasion_label: "Christmas",
  occasion_date: null,
  title: "Bath bombs",
  url: null,
  notes: null,
  price: 5,
  status: "idea",
  added_by_recipient: false,
  created_by: "me",
  purchased_by: null,
  created_at: "",
};
const names = { me: "Preston", mom: "Mom" };
const child = (id: string, by: string, quantity = 1): Gift => ({ ...base, id, status: "needs_wrapping", parent_id: "p", purchased_by: by, quantity });

test("buyerOf names you, a co-planner, or falls back to who added it", () => {
  assert.equal(buyerOf({ purchased_by: "me", created_by: null, added_by_recipient: false }, names, "me"), "you");
  assert.equal(buyerOf({ purchased_by: "mom", created_by: "me", added_by_recipient: false }, names, "me"), "Mom");
  assert.equal(buyerOf({ purchased_by: null, created_by: "mom", added_by_recipient: false }, names, "me"), "Mom");
  assert.equal(buyerOf({ purchased_by: null, created_by: null, added_by_recipient: true }, names, "me"), null);
  assert.equal(buyerOf({ purchased_by: "x", created_by: null, added_by_recipient: false }, names, "me"), "Someone");
});

test("manySummary counts buyers and what is left", () => {
  const parent = { ...base, want_many: true, want_count: 4 };
  const gifts = [parent, child("a", "mom", 2), child("b", "me"), { ...base, id: "other" }];
  const s = manySummary(parent, gifts, names, "me");
  assert.equal(s.bought, 3);
  assert.equal(s.left, 1);
  assert.equal(s.full, false);
  assert.equal(buyersText(s.buyers), "you, Mom 2");
  const full = manySummary(parent, [...gifts, child("c", "mom")], names, "me");
  assert.equal(full.full, true);
  assert.equal(full.left, 0);
});

test("manySummary with any number is never full", () => {
  const parent = { ...base, want_many: true, want_count: null };
  const s = manySummary(parent, [child("a", "mom", 9)], names, "me");
  assert.equal(s.left, null);
  assert.equal(s.full, false);
  assert.equal(s.bought, 9);
});

test("clampQty keeps to 1..99 and what is left", () => {
  assert.equal(clampQty(3, null), 3);
  assert.equal(clampQty(3, 2), 2);
  assert.equal(clampQty(0, null), 1);
  assert.equal(clampQty(NaN, null), 1);
  assert.equal(clampQty(500, null), 99);
  assert.equal(clampQty(1, 0), 0);
});

test("checksFor: Bought, then Wrapped once bought, then Given once wrapped", async () => {
  const { checksFor } = await import("./status.ts");
  const idea = checksFor("idea");
  assert.deepEqual(idea.map((c) => [c.label, c.checked, c.to, c.disabled]), [
    ["Bought", false, "needs_wrapping", false],
    ["Wrapped", false, "under_tree", true],
  ]);
  const bought = checksFor("needs_wrapping");
  assert.deepEqual(bought.map((c) => [c.checked, c.to, c.disabled]), [
    [true, "idea", false],
    [false, "under_tree", false],
  ]);
  // something already on the way shows Arrived even without a link
  const ordered = checksFor("needs_delivery");
  assert.deepEqual(ordered.map((c) => [c.label, c.checked, c.to, c.disabled]), [
    ["Bought", true, "idea", false],
    ["Arrived", false, "needs_wrapping", false],
    ["Wrapped", false, "under_tree", true],
  ]);
  const tree = checksFor("under_tree");
  assert.equal(tree.length, 3);
  assert.equal(tree[0].disabled, true); // un-wrap before un-buying
  assert.deepEqual([tree[1].to, tree[2].to], ["needs_wrapping", "given"]);
  assert.equal(checksFor("given")[1].disabled, true);
});

test("checksFor online: Bought, then Arrived, then Wrapped", async () => {
  const { checksFor } = await import("./status.ts");
  const row = (s: Parameters<typeof checksFor>[0]) => checksFor(s, true).map((c) => [c.label, c.checked, c.to, c.disabled]);
  assert.deepEqual(row("idea"), [
    ["Bought", false, "needs_delivery", false],
    ["Arrived", false, "needs_wrapping", true],
    ["Wrapped", false, "under_tree", true],
  ]);
  assert.deepEqual(row("needs_delivery"), [
    ["Bought", true, "idea", false],
    ["Arrived", false, "needs_wrapping", false],
    ["Wrapped", false, "under_tree", true],
  ]);
  assert.deepEqual(row("needs_wrapping"), [
    ["Bought", true, "idea", true], // clear Arrived before un-buying
    ["Arrived", true, "needs_delivery", false],
    ["Wrapped", false, "under_tree", false],
  ]);
  assert.deepEqual(row("under_tree"), [
    ["Bought", true, "idea", true],
    ["Arrived", true, "needs_delivery", true],
    ["Wrapped", true, "needs_wrapping", false],
    ["Given", false, "given", false],
  ]);
});
