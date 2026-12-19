import type { Gift } from "./types";

/** Who marked a gift bought, as a short name ("you", "Mom"). Older gifts fall back to who added them. */
export function buyerOf(g: Pick<Gift, "purchased_by" | "created_by" | "added_by_recipient">, names: Record<string, string>, me: string) {
  const id = g.purchased_by ?? (g.added_by_recipient ? null : g.created_by);
  if (!id) return null;
  return id === me ? "you" : (names[id] ?? "Someone");
}

/**
 * A gift someone else bought: you only need to know it's taken, not whether it arrived or got wrapped,
 * so it has no status steps for you and stays out of your to-arrive / to-wrap / under-the-tree counts.
 */
export function boughtByOther(g: Pick<Gift, "status" | "purchased_by" | "created_by" | "added_by_recipient">, me: string) {
  if (g.status === "idea") return false;
  const id = g.purchased_by ?? (g.added_by_recipient ? null : g.created_by);
  return Boolean(id) && id !== me;
}

export type ManySummary = {
  bought: number; // how many bought so far, all buyers together
  wanted: number | null; // null = any number
  left: number | null; // null = any number
  full: boolean; // all the wanted ones are bought
  buyers: { name: string; count: number }[]; // you first, then by most bought
};

/** For a "more than one is welcome" idea: how many are bought and by whom */
export function manySummary(parent: Gift, gifts: Gift[], names: Record<string, string>, me: string): ManySummary {
  const per = new Map<string, number>();
  let bought = 0;
  for (const c of gifts) {
    if (c.parent_id !== parent.id) continue;
    const q = c.quantity ?? 1;
    bought += q;
    const who = buyerOf(c, names, me) ?? "Someone";
    per.set(who, (per.get(who) ?? 0) + q);
  }
  const wanted = parent.want_count ?? null;
  const left = wanted == null ? null : Math.max(wanted - bought, 0);
  const buyers = [...per].map(([name, count]) => ({ name, count })).sort((a, b) => (a.name === "you" ? -1 : b.name === "you" ? 1 : b.count - a.count));
  return { bought, wanted, left, full: left === 0, buyers };
}

/** "Mom 2, you 1" */
export function buyersText(buyers: ManySummary["buyers"]) {
  return buyers.map((b) => (b.count > 1 ? `${b.name} ${b.count}` : b.name)).join(", ");
}

/** How many can still be bought in one go, given the ask */
export function clampQty(asked: number, left: number | null) {
  const q = Number.isFinite(asked) ? Math.min(Math.max(Math.floor(asked), 1), 99) : 1;
  return left == null ? q : Math.min(q, left);
}
