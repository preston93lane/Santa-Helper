import { test } from "node:test";
import assert from "node:assert/strict";
import { giftInOccasion, type Occasion } from "./occasions.ts";
import type { Gift } from "./types.ts";

const xmas: Occasion = { key: "Christmas|2026-12-25", label: "Christmas", date: "2026-12-25", kind: "christmas", daysAway: 13 };
const bday: Occasion = { key: "Emma’s birthday|2027-03-02", label: "Emma’s birthday", date: "2027-03-02", kind: "birthday", daysAway: 80 };
const gift = (g: Partial<Gift>) => ({ id: "g", recipient_id: "r", game_id: null, occasion_label: "Christmas", occasion_date: "2026-12-25", status: "idea", ...g }) as Gift;

test("running ideas (no date) show under every occasion", () => {
  const g = gift({ occasion_date: null, carried_from: "Christmas" });
  assert.equal(giftInOccasion(g, xmas, "2026-12-12"), true);
  assert.equal(giftInOccasion(g, bday, "2026-12-12"), true);
});

test("an idea dated for one occasion stays there while it's coming up", () => {
  const g = gift({});
  assert.equal(giftInOccasion(g, xmas, "2026-12-12"), true);
  assert.equal(giftInOccasion(g, bday, "2026-12-12"), false);
});

test("ideas left over after their day carry to the next occasion", () => {
  const g = gift({ occasion_date: "2025-12-25" });
  assert.equal(giftInOccasion(g, bday, "2026-12-12"), true);
});

test("bought gifts stay with their own occasion", () => {
  const g = gift({ occasion_date: "2025-12-25", status: "under_tree" });
  assert.equal(giftInOccasion(g, bday, "2026-12-12"), false);
});
