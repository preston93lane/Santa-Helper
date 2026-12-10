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

/** The one-tap next moves offered for each status */
export function nextMoves(s: GiftStatus): { to: GiftStatus; label: string }[] {
  switch (s) {
    case "idea":
      return [
        { to: "needs_delivery", label: "Ordered" },
        { to: "needs_wrapping", label: "Bought" },
      ];
    case "needs_delivery":
      return [{ to: "needs_wrapping", label: "Arrived" }];
    case "needs_wrapping":
      return [{ to: "under_tree", label: "Wrapped" }];
    case "under_tree":
      return [{ to: "given", label: "Given" }];
    default:
      return [];
  }
}

export const isBought = (s: GiftStatus) => s !== "idea";
