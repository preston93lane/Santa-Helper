import type { GiftStatus } from "./types";

export const STATUS_LABEL: Record<GiftStatus, string> = {
  idea: "Idea",
  needs_delivery: "On the way",
  needs_wrapping: "Needs wrapping",
  under_tree: "Under the tree",
  given: "Given",
};

export const STATUS_SHORT: Record<GiftStatus, string> = {
  idea: "Ideas",
  needs_delivery: "On the way",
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

export type Move = { label: string; to: GiftStatus };

/**
 * Every gift goes Idea → Bought (on the way) → Arrived (needs wrapping) → Wrapped (under the tree) → Given,
 * one tap at a time. The row shows one button for the next step and a small back button for mis-taps.
 */
const NEXT: Record<GiftStatus, Move | null> = {
  idea: { label: "Bought", to: "needs_delivery" },
  needs_delivery: { label: "Arrived", to: "needs_wrapping" },
  needs_wrapping: { label: "Wrapped", to: "under_tree" },
  under_tree: { label: "Given", to: "given" },
  given: null,
};

export const nextStep = (s: GiftStatus) => NEXT[s];

export function prevStep(s: GiftStatus): GiftStatus | null {
  const i = STATUS_ORDER.indexOf(s);
  return i > 0 ? STATUS_ORDER[i - 1] : null;
}

export const isBought = (s: GiftStatus) => s !== "idea";
