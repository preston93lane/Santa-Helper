import { money } from "./money";

export type MyWish = { id: string; title: string; url: string | null; notes: string | null; price: number | null; quantity?: number };

/** Someone's own list, published to people who have their number */
export type PublishedList = { name: string; items: MyWish[] };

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
  return `Here’s my wish list!\n\n${lines.join("\n")}${more}\n\nIt stays up to date here: ${link}`;
}
