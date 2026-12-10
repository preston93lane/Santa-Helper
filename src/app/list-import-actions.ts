"use server";

import { revalidatePath } from "next/cache";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { isAmazonHost, isStoreHost, looksBlocked, parseAmazonList, parseGenericPage, type ListItem } from "@/lib/import/lists";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_BYTES = 3_000_000;

/** Fetch a store page, following redirects only to other store pages */
async function fetchStorePage(start: string): Promise<{ html: string; url: string } | { error: string }> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return { error: "That doesn’t look like a link." };
    }
    if (u.protocol !== "https:" && u.protocol !== "http:") return { error: "That doesn’t look like a link." };
    if (!isStoreHost(u.hostname)) return { error: "We can read lists from Amazon and other big stores. For other sites, paste the list as text instead." };
    u.protocol = "https:";
    const res = await fetch(u, {
      redirect: "manual",
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    }).catch(() => null);
    if (!res) return { error: "The store didn’t answer. Try again, or paste the list as text." };
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, u).toString();
      continue;
    }
    if (!res.ok) return { error: res.status === 404 ? "That list wasn’t found. Is it set to public or shared?" : "The store wouldn’t show us that list. Paste it as text instead." };
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return { error: "That page is too big to read." };
    return { html: new TextDecoder().decode(buf), url: u.toString() };
  }
  return { error: "That link kept redirecting." };
}

/** Reads every item on a shared list link (Amazon wish lists and registries, or another store's list page) */
export async function readListLink(raw: string): Promise<{ name: string | null; items: ListItem[]; error?: string }> {
  const link = raw.trim().match(/https?:\/\/\S+/i)?.[0] ?? (raw.trim() ? `https://${raw.trim()}` : "");
  if (!link) return { name: null, items: [], error: "Paste a link to the list." };
  const first = await fetchStorePage(link);
  if ("error" in first) return { name: null, items: [], error: first.error };
  const blocked = "Amazon asked for a robot check, so we couldn’t read it from here. Try again in a minute, or use Paste text instead.";
  if (looksBlocked(first.html)) return { name: null, items: [], error: blocked };

  const host = new URL(first.url).hostname;
  if (isAmazonHost(host)) {
    const page = parseAmazonList(first.html, first.url);
    const items = [...page.items];
    let next = page.nextUrl;
    // Amazon shows about 10 items at a time; follow "show more" for the rest
    for (let i = 0; next && i < 20 && items.length < 200; i++) {
      const more = await fetchStorePage(next);
      if ("error" in more || looksBlocked(more.html)) break;
      const p = parseAmazonList(more.html, more.url);
      if (!p.items.length) break;
      items.push(...p.items);
      next = p.nextUrl;
    }
    if (!items.length) {
      return { name: page.name, items, error: "We couldn’t find items on that page. Make sure the list is set to Public or Shared in Amazon, then try again." };
    }
    return { name: page.name, items: items.slice(0, 200) };
  }
  const page = parseGenericPage(first.html, first.url);
  if (!page.items.length) {
    return { name: page.name, items: [], error: "That store doesn’t let us read its lists. Open the list, copy the items, and use Paste text instead." };
  }
  return page;
}

/** Only the fields we keep, trimmed to size */
function clean(items: ListItem[]): ListItem[] {
  return (Array.isArray(items) ? items : [])
    .slice(0, 200)
    .map((i) => {
      const title = String(i?.title ?? "").trim().slice(0, 200);
      const url = typeof i?.url === "string" && /^https?:\/\//i.test(i.url) ? i.url.slice(0, 2000) : null;
      const notes = String(i?.notes ?? "").trim().slice(0, 1000) || null;
      const price = Number(i?.price);
      const qty = Math.min(Math.max(Math.floor(Number(i?.qty) || 1), 1), 99);
      return { title, url, notes, price: Number.isFinite(price) && price > 0 && price < 1_000_000 ? Math.round(price * 100) / 100 : null, qty };
    })
    .filter((i) => i.title);
}

async function signedIn() {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  return { supabase, userId };
}

/** Adds the reviewed items to a person's ideas. More than one wanted turns on "more than one is welcome". */
export async function importListToPerson(recipientId: string, raw: ListItem[]): Promise<{ added: number; error?: string }> {
  const { supabase, userId } = await signedIn();
  if (!userId) return { added: 0, error: "Sign in again, then try once more." };
  const items = clean(raw);
  if (!items.length) return { added: 0, error: "Nothing to add." };
  const { error } = await supabase.from("gifts").insert(
    items.map((i) => ({
      recipient_id: recipientId,
      title: i.title,
      url: i.url,
      notes: i.notes,
      price: i.price,
      status: "idea" as const,
      occasion_date: null,
      want_many: i.qty > 1,
      want_count: i.qty > 1 ? i.qty : null,
    })),
  );
  if (error) return { added: 0, error: error.message };
  revalidatePath(`/people/${recipientId}`);
  revalidatePath("/", "layout");
  return { added: items.length };
}

/** Adds the reviewed items to your own wish list */
export async function importListToMine(raw: ListItem[]): Promise<{ added: number; error?: string }> {
  const { supabase, userId } = await signedIn();
  if (!userId) return { added: 0, error: "Sign in again, then try once more." };
  const items = clean(raw);
  if (!items.length) return { added: 0, error: "Nothing to add." };
  const { error } = await supabase
    .from("my_wishes")
    .insert(items.map((i) => ({ title: i.title, url: i.url, notes: i.notes, price: i.price, quantity: i.qty })));
  if (error) return { added: 0, error: error.message };
  revalidatePath("/me");
  return { added: items.length };
}

/** Someone you texted sends their whole list back through their link (no sign-in) */
export async function importListToWishLink(token: string, raw: ListItem[]): Promise<{ added: number; error?: string }> {
  const items = clean(raw);
  if (!items.length) return { added: 0, error: "Nothing to add." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_wishes", { p_token: token, p_items: items });
  if (error) return { added: 0, error: error.message };
  revalidatePath(`/l/${token}`);
  return { added: Number(data ?? 0) };
}
