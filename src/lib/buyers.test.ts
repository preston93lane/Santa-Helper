import { test } from "node:test";
import assert from "node:assert/strict";
import { boughtByOther, buyerOf, buyersText, clampQty, manySummary } from "./buyers.ts";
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

test("one tap moves a gift to its next step, and back one", async () => {
  const { nextStep, prevStep } = await import("./status.ts");
  assert.deepEqual(nextStep("idea"), { label: "Bought", to: "needs_delivery" });
  assert.deepEqual(nextStep("needs_delivery"), { label: "Arrived", to: "needs_wrapping" });
  assert.deepEqual(nextStep("needs_wrapping"), { label: "Wrapped", to: "under_tree" });
  assert.deepEqual(nextStep("under_tree"), { label: "Given", to: "given" });
  assert.equal(nextStep("given"), null);
  assert.equal(prevStep("idea"), null);
  assert.equal(prevStep("needs_delivery"), "idea");
  assert.equal(prevStep("needs_wrapping"), "needs_delivery");
  assert.equal(prevStep("under_tree"), "needs_wrapping");
  assert.equal(prevStep("given"), "under_tree");
});

test("boughtByOther is only for gifts someone else bought", () => {
  assert.equal(boughtByOther({ ...base, status: "idea", purchased_by: "mom" }, "me"), false);
  assert.equal(boughtByOther({ ...base, status: "needs_wrapping", purchased_by: "me" }, "me"), false);
  assert.equal(boughtByOther({ ...base, status: "needs_wrapping", purchased_by: "mom" }, "me"), true);
  assert.equal(boughtByOther({ ...base, status: "under_tree", purchased_by: null, created_by: "mom" }, "me"), true);
  assert.equal(boughtByOther({ ...base, status: "under_tree", purchased_by: null, created_by: null, added_by_recipient: true }, "me"), false);
});
