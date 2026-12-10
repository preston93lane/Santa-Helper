import { money } from "./money";

export type MyWish = { id: string; title: string; url: string | null; notes: string | null; price: number | null };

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
    const bits = [w.title, w.price != null ? money(w.price) : null, w.notes].filter(Boolean).join(", ");
    return `• ${bits}${w.url ? `\n  ${w.url}` : ""}`;
  });
  const more = items.length > shown.length ? `\n…and ${items.length - shown.length} more on the link.` : "";
  return `Here’s my wish list!\n\n${lines.join("\n")}${more}\n\nIt stays up to date here: ${link}`;
}
