// Reads whole shopping lists (Amazon wish lists and registries, other stores' list pages, pasted
// text or links, CSV exports) into items you can review and add in one go.
import { parse, type HTMLElement } from "node-html-parser";
import { htmlToText, toIdea } from "./notes.ts";

export type ListItem = {
  title: string;
  url: string | null;
  notes: string | null;
  price: number | null;
  /** how many are wanted (1 = just one) */
  qty: number;
};

export type ParsedList = { name: string | null; items: ListItem[]; nextUrl: string | null };

const clampQty = (n: number) => (Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), 99) : 1);
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const decode = (s: string) => htmlToText(s).trim();

// ---------- links ----------

/** Stores whose list pages we try to read. Anything else is refused, so the reader can't be pointed at random sites. */
const STORE_HOSTS = [
  "amazon.com", "amazon.ca", "amazon.co.uk", "amazon.de", "amazon.com.au", "amazon.com.mx", "amazon.fr", "amazon.it", "amazon.es", "amazon.nl", "amazon.in",
  "a.co", "amzn.to", "amzn.com", "amzn.eu",
  "target.com", "walmart.com", "etsy.com", "bestbuy.com", "kohls.com", "macys.com", "crateandbarrel.com", "potterybarn.com",
  "williams-sonoma.com", "bedbathandbeyond.com", "costco.com", "lego.com", "barnesandnoble.com", "rei.com", "nordstrom.com",
  "babylist.com", "myregistry.com", "zola.com", "giftster.com", "elfster.com", "wishlistr.com", "theknot.com",
];

export function isStoreHost(host: string) {
  const h = host.toLowerCase().replace(/\.$/, "");
  return STORE_HOSTS.some((s) => h === s || h.endsWith(`.${s}`));
}

export const isAmazonHost = (host: string) => /(^|\.)amazon\.[a-z.]+$|(^|\.)(a\.co|amzn\.to|amzn\.com|amzn\.eu)$/i.test(host);

/** "https://www.amazon.com/Lush-Bath-Bomb-Sakura/dp/B07..." -> "Lush Bath Bomb Sakura" */
export function titleFromUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  const dp = parts.findIndex((p) => p === "dp" || p === "gp");
  const candidates = dp > 0 ? [parts[dp - 1]] : [...parts].reverse();
  for (const c of candidates) {
    const slug = decodeURIComponent(c).replace(/\.(html?|aspx?|php)$/i, "");
    // a readable slug has words, not just ids
    if (/[a-z]{3,}.*[-_+].*[a-z]{2,}/i.test(slug) && !/^[A-Z0-9]{8,}$/.test(slug)) {
      const words = slug.split(/[-_+]+/).filter((w) => w && !/^\d{5,}$/.test(w) && !/^[A-Z0-9]{10}$/.test(w));
      if (words.length >= 2) return words.join(" ").slice(0, 200);
    }
  }
  return null;
}

/** Amazon product links carry tracking and list ids; keep just the product */
export function cleanUrl(raw: string, base?: string): string | null {
  let u: URL;
  try {
    u = new URL(raw, base);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  if (isAmazonHost(u.hostname)) {
    const asin = u.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i)?.[1];
    if (asin) return `https://${u.hostname}/dp/${asin.toUpperCase()}`;
  }
  return u.toString().slice(0, 2000);
}

// ---------- quantities in text ----------

/** Finds "x3", "3x", "qty 3", "Quantity: 3", "(3)", "need 3" and returns the text without it */
export function takeQty(text: string): { qty: number | null; rest: string } {
  const pats = [
    /\b(?:qty|quantity|needs?|wants?|requested)\s*[:=]?\s*(\d{1,2})\b/i,
    /(?:^|\s)[x×]\s?(\d{1,2})\b/i,
    /\b(\d{1,2})\s?[x×](?=\s|$)/i,
    /\((\d{1,2})\)\s*$/,
  ];
  for (const p of pats) {
    const m = text.match(p);
    if (m) {
      const rest = squash(text.replace(m[0], " ").replace(/\bhas\s*[:=]?\s*\d+\b/i, " ").replace(/^[-–—:,|\s]+|[-–—:,|\s]+$/g, ""));
      return { qty: clampQty(Number(m[1])), rest };
    }
  }
  return { qty: null, rest: text };
}

const fromIdea = (i: { title: string; url: string | null; notes: string | null; price: number | null }): ListItem => {
  const t = takeQty(i.title);
  const n = i.notes ? takeQty(i.notes) : { qty: null, rest: "" };
  let title = t.rest || i.title;
  const url = i.url ? cleanUrl(i.url) : null;
  // a bare link titled by its site name: use the product name from the link when there is one
  if (i.url && (title === hostOf(i.url) || !title)) title = titleFromUrl(i.url) ?? title;
  return { title: title.slice(0, 200), url, notes: n.rest ? n.rest.slice(0, 1000) : null, price: i.price, qty: t.qty ?? n.qty ?? 1 };
};

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Pasted text: a list, notes, or a column of links. Lines like "Quantity: 2" or "Comment: size M" join the item above. */
export function parsePastedList(text: string): ListItem[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: ListItem[] = [];
  let pendingTitle: string | null = null;
  const flushTitle = () => {
    if (pendingTitle) {
      const idea = toIdea(pendingTitle);
      if (idea) out.push(fromIdea(idea));
    }
    pendingTitle = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushTitle();
      continue;
    }
    const last = out[out.length - 1];
    // detail lines for the item just above
    const detail = line.match(/^(?:comment|note|notes|size|color|colour|details?)\s*[:\-]\s*(.+)$/i);
    const qtyOnly = line.match(/^(?:qty|quantity|needs?|wants?|requested)\s*[:=]?\s*(\d{1,2})\b.*$/i);
    if ((detail || qtyOnly) && (pendingTitle || last)) {
      flushTitle();
      const item = out[out.length - 1];
      if (detail) {
        const label = /^(size|color|colour)/i.test(line) ? `${line.split(/[:\-]/)[0].trim()}: ` : "";
        item.notes = [item.notes, label + detail[1].trim()].filter(Boolean).join("; ").slice(0, 1000);
      } else item.qty = clampQty(Number(qtyOnly![1]));
      continue;
    }
    // a link right under a name belongs to that name
    const onlyUrl = /^https?:\/\/\S+$/i.test(line);
    if (onlyUrl && pendingTitle) {
      const idea = toIdea(pendingTitle);
      pendingTitle = null;
      if (idea) out.push(fromIdea({ ...idea, url: line }));
      continue;
    }
    flushTitle();
    if (onlyUrl) {
      const idea = toIdea(line);
      if (idea) out.push(fromIdea(idea));
    } else pendingTitle = line;
  }
  flushTitle();
  return out.slice(0, 200);
}

// ---------- CSV ----------

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === "," || c === "\t") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** A CSV export (Amazon list exporters, spreadsheets): finds the name, link, quantity, notes and price columns by their headers */
export function parseCsvList(text: string): ListItem[] {
  const rows = csvRows(text);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.toLowerCase().trim());
  const col = (...names: RegExp[]) => head.findIndex((h) => names.some((n) => n.test(h)));
  const ti = col(/^(title|name|item|product|item name|product name)$/, /title|name|item/);
  const ui = col(/^(url|link|product url|item url|product link)$/, /url|link/);
  const qi = col(/^(qty|quantity|requested|wanted|desired)$/, /requested|quantity|qty|wanted/);
  const ni = col(/^(notes?|comments?|details?)$/, /note|comment/);
  const pi = col(/^(price|cost)$/, /price|cost/);
  if (ti < 0 && ui < 0) return [];
  return rows
    .slice(1)
    .map((r): ListItem | null => {
      const raw = ui >= 0 ? r[ui]?.trim() : "";
      const url = raw ? cleanUrl(raw) : null;
      const title = squash(ti >= 0 ? r[ti] : "") || (url ? (titleFromUrl(raw) ?? hostOf(url)) : "");
      if (!title) return null;
      const price = pi >= 0 ? Number(String(r[pi] ?? "").replace(/[^0-9.]/g, "")) : NaN;
      return {
        title: title.slice(0, 200),
        url,
        notes: ni >= 0 && r[ni]?.trim() ? squash(r[ni]).slice(0, 1000) : null,
        price: Number.isFinite(price) && price > 0 ? price : null,
        qty: qi >= 0 ? clampQty(Number(r[qi])) : 1,
      };
    })
    .filter((x): x is ListItem => x != null)
    .slice(0, 200);
}

// ---------- web pages ----------

const num = (s: string | undefined | null) => {
  const n = Number(String(s ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** An Amazon wish list, registry or idea list page (the first page, plus where the next page is) */
export function parseAmazonList(html: string, pageUrl: string): ParsedList {
  const root = parse(html);
  const name = squash(root.querySelector("#profile-list-name, #listTitle, h2.list-title, .wl-list-title")?.text) || null;
  const nodes = root.querySelectorAll("li.g-item-sortable, li[data-itemid], li[data-id][data-price]");
  const seen = new Set<HTMLElement>();
  const items: ListItem[] = [];
  for (const li of nodes) {
    if (seen.has(li)) continue;
    seen.add(li);
    const a = li.querySelector('a[id^="itemName_"]') ?? li.querySelector('[id^="itemName_"] a') ?? li.querySelector('[id^="itemName_"]');
    const title = squash(a?.getAttribute("title") || a?.text);
    if (!title) continue;
    const href = a?.getAttribute("href") ?? li.querySelector("a[href*='/dp/']")?.getAttribute("href") ?? null;
    const requested = num(li.querySelector('[id^="itemRequested_"]')?.text);
    const purchased = num(li.querySelector('[id^="itemPurchased_"]')?.text) ?? 0;
    const comment = squash(li.querySelector('[id^="itemComment_"]')?.text) || null;
    const price = num(li.getAttribute("data-price")) ?? num(li.querySelector("[data-price]")?.getAttribute("data-price")) ?? num(li.querySelector(".a-price .a-offscreen")?.text);
    // how many are still wanted: asked for, less what was already bought on Amazon
    const left = requested != null ? Math.max(requested - purchased, 1) : 1;
    items.push({ title: decode(title).slice(0, 200), url: href ? cleanUrl(decode(href), pageUrl) : null, notes: comment ? decode(comment).slice(0, 1000) : null, price, qty: clampQty(left) });
  }
  const more = root.querySelector('input[name="showMoreUrl"]')?.getAttribute("value");
  const ended = Boolean(root.querySelector("#endOfListMarker"));
  return { name, items, nextUrl: more && !ended ? cleanNext(decode(more), pageUrl) : null };
}

function cleanNext(more: string, base: string) {
  try {
    return new URL(more, base).toString();
  } catch {
    return null;
  }
}

/** Any other store page: product lists described in JSON-LD, else the page's own product */
export function parseGenericPage(html: string, pageUrl: string): ParsedList {
  const root = parse(html);
  const items: ListItem[] = [];
  const add = (p: Record<string, unknown>) => {
    const title = squash(String(p.name ?? ""));
    if (!title) return;
    const offers = (Array.isArray(p.offers) ? p.offers[0] : p.offers) as Record<string, unknown> | undefined;
    const url = typeof p.url === "string" ? cleanUrl(p.url, pageUrl) : null;
    items.push({ title: decode(title).slice(0, 200), url, notes: null, price: num(String(offers?.price ?? offers?.lowPrice ?? "")), qty: 1 });
  };
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    const o = node as Record<string, unknown>;
    const type = String(o["@type"] ?? "");
    if (/ItemList/i.test(type)) {
      for (const el of (o.itemListElement as unknown[]) ?? []) {
        const e = el as Record<string, unknown>;
        const thing = (e.item ?? e) as Record<string, unknown>;
        if (thing && typeof thing === "object") {
          if (thing.name) add(thing);
          else if (typeof e.url === "string") items.push({ title: titleFromUrl(e.url) ?? hostOf(e.url), url: cleanUrl(e.url), notes: null, price: null, qty: 1 });
        }
      }
      return;
    }
    if (/Product/i.test(type)) return add(o);
    if (o["@graph"]) walk(o["@graph"]);
  };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      walk(JSON.parse(s.text));
    } catch {
      /* not JSON */
    }
  }
  const name = squash(root.querySelector('meta[property="og:title"]')?.getAttribute("content") ?? root.querySelector("title")?.text) || null;
  if (!items.length) {
    // a single product page: one item
    const ogType = root.querySelector('meta[property="og:type"]')?.getAttribute("content") ?? "";
    if (name && /product/i.test(ogType)) items.push({ title: decode(name).slice(0, 200), url: cleanUrl(pageUrl), notes: null, price: null, qty: 1 });
  }
  return { name: name ? decode(name) : null, items: items.slice(0, 200), nextUrl: null };
}

/** True when the store sent a robot check instead of the list */
export function looksBlocked(html: string) {
  return /captcha|api-services-support@amazon\.com|Robot Check|To discuss automated access/i.test(html.slice(0, 20000)) && !/itemName_/.test(html);
}

/** An uploaded file: a saved list page, a CSV export, or text */
export function parseListFile(name: string, text: string): ListItem[] {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "csv" || ext === "tsv") return parseCsvList(text);
  if (ext === "html" || ext === "htm" || /^\s*<(!doctype|html)/i.test(text)) {
    if (/itemName_/.test(text)) return parseAmazonList(text, "https://www.amazon.com/").items;
    const g = parseGenericPage(text, "https://example.com/");
    if (g.items.length) return g.items;
    return parsePastedList(htmlToText(text));
  }
  if (ext === "json") {
    try {
      const j = JSON.parse(text) as unknown;
      const arr = (Array.isArray(j) ? j : ((j as Record<string, unknown>).items as unknown[])) ?? [];
      return arr
        .map((x): ListItem | null => {
          const o = x as Record<string, unknown>;
          const title = squash(String(o.title ?? o.name ?? ""));
          if (!title) return null;
          const url = typeof (o.url ?? o.link) === "string" ? cleanUrl(String(o.url ?? o.link)) : null;
          return { title: title.slice(0, 200), url, notes: o.notes || o.comment ? squash(String(o.notes ?? o.comment)).slice(0, 1000) : null, price: num(String(o.price ?? "")), qty: clampQty(Number(o.quantity ?? o.qty ?? o.requested ?? 1)) };
        })
        .filter((x): x is ListItem => x != null)
        .slice(0, 200);
    } catch {
      return [];
    }
  }
  return parsePastedList(text);
}
