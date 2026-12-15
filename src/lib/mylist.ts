import { money } from "./money";

export type MyWish = { id: string; title: string; url: string | null; notes: string | null; price: number | null; quantity?: number };

/**
 * A list that shows on one of your people: their own list (published to their number, or sent to you),
 * or what someone added themselves through a wish-list text (passed on to you, or theirs on a forward link).
 */
export type PublishedList = { key: string; name: string; via: "phone" | "link" | "forward" | "self"; items: MyWish[] };

/** What a /w/ link shows: someone's own list, or one passed on */
export type SharedList = { kind: "own" | "forward"; name: string; from?: string; mine: boolean; items: MyWish[] };

/** Lists in order, each without things an earlier list already has (the same thing copied across) */
export function withoutRepeats(lists: PublishedList[]) {
  const seen = new Set<string>();
  return lists.map((l) => ({
    ...l,
    items: l.items.filter((w) => {
      const k = w.title.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
  }));
}

/** Is this wish already among the gifts you track for them? (same link, or same name) */
export function alreadyPlanned(w: Pick<MyWish, "title" | "url">, gifts: { title: string; url: string | null }[]) {
  const t = w.title.trim().toLowerCase();
  return gifts.some((g) => (w.url && g.url === w.url) || g.title.trim().toLowerCase() === t);
}

export function siteOf(u: string | null) {
  if (!u) return null;
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
}

/** The ready-to-send text for "what do you want?" */
export function formatMyList(items: MyWish[], link: string) {
  const shown = items.slice(0, 15);
  const lines = shown.map((w) => {
    const bits = [w.title, (w.quantity ?? 1) > 1 ? `x${w.quantity}` : null, w.price != null ? money(w.price) : null, w.notes].filter(Boolean).join(", ");
    return `• ${bits}${w.url ? `\n  ${w.url}` : ""}`;
  });
  const more = items.length > shown.length ? `\n…and ${items.length - shown.length} more on the link.` : "";
  return `Here’s my wish list!\n\n${lines.join("\n")}${more}\n\nIt stays up to date here, and if you use Santa Helper you can keep it in the app: ${link}`;
}

/** The invite: get Santa Helper, with your list waiting in it */
export function formatInvite(link: string) {
  return `Hi! I’m using Santa Helper to keep track of gift lists and ideas this year. Join with the link below. It’s free, and you can add my wish list to your app in one tap so you always see what I want.\n\n${link}`;
}

/** Passing on someone's list */
export function formatForward(name: string, link: string) {
  return `Here’s ${name}’s wish list. It stays up to date, and you can keep it in Santa Helper (free) so you can track what you get: ${link}`;
}
