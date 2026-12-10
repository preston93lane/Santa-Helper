import type { GiftStatus } from "./types";

export const STATUS_LABEL: Record<GiftStatus, string> = {
  idea: "Idea",
  needs_delivery: "Needs delivery",
  needs_wrapping: "Needs wrapping",
  under_tree: "Under the tree",
  given: "Given",
};

export const STATUS_SHORT: Record<GiftStatus, string> = {
  idea: "Ideas",
  needs_delivery: "Delivery",
  needs_wrapping: "Wrapping",
  under_tree: "Tree",
  given: "Given",
};

/** Tailwind classes for a status pill */
export const STATUS_PILL: Record<GiftStatus, string> = {
  idea: "bg-sage text-body",
  needs_delivery: "bg-delivery-bg text-delivery",
  needs_wrapping: "bg-wrap-bg text-wrap",
  under_tree: "bg-tree-bg text-tree",
  given: "bg-lime-pale text-accent",
};

export const STATUS_ORDER: GiftStatus[] = ["idea", "needs_delivery", "needs_wrapping", "under_tree", "given"];

/** Step index for the 5-segment progress bar (idea = 1 ... under tree = 5) */
export function stepOf(s: GiftStatus) {
  return { idea: 1, needs_delivery: 2, needs_wrapping: 3, under_tree: 4, given: 5 }[s];
}

export type Check = { label: string; checked: boolean; to: GiftStatus; disabled: boolean };

/**
 * The check boxes on a gift row: Bought, then Wrapped (only once bought), then Given (only once wrapped).
 * Ticking a box moves the gift to that step; unticking moves it back one.
 * Older "ordered, on the way" gifts count as bought but not yet wrapped.
 */
export function checksFor(s: GiftStatus): Check[] {
  const bought = s !== "idea";
  const wrapped = s === "under_tree" || s === "given";
  const given = s === "given";
  const out: Check[] = [
    { label: "Bought", checked: bought, to: bought ? "idea" : "needs_wrapping", disabled: wrapped },
    { label: "Wrapped", checked: wrapped, to: wrapped ? "needs_wrapping" : "under_tree", disabled: !bought || given },
  ];
  if (wrapped) out.push({ label: "Given", checked: given, to: given ? "under_tree" : "given", disabled: false });
  return out;
}

export const isBought = (s: GiftStatus) => s !== "idea";
