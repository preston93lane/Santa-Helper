// Turns notes (Markdown/Obsidian, Apple Notes Markdown export, plain text, HTML, Google Keep Takeout JSON)
// into gift ideas grouped under a heading, usually a person's name.

export type ImportedIdea = { title: string; url: string | null; notes: string | null; price: number | null };
export type NoteSection = { heading: string; items: ImportedIdea[] };

const URL_RE = /https?:\/\/[^\s<>()\]]+[^\s<>()\].,;:!?'"]/i;
const BULLET_RE = /^\s*(?:[-*+•▪◦‣]|\d+[.)]|\[[ xX]\])\s+/;
const TASK_RE = /^\s*[-*+]\s+\[[ xX]\]\s+/;

export function fileKind(name: string): "md" | "txt" | "html" | "json" | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (["md", "markdown", "mdown"].includes(ext)) return "md";
  if (["txt", "text"].includes(ext)) return "txt";
  if (["html", "htm"].includes(ext)) return "html";
  if (ext === "json") return "json";
  return null;
}

const baseName = (name: string) => name.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").trim();

export function parseNoteFile(name: string, text: string): NoteSection[] {
  const kind = fileKind(name) ?? "txt";
  if (kind === "json") return parseKeepJson(name, text);
  const body = kind === "html" ? htmlToText(text) : text;
  return parseText(body, baseName(name));
}

export function htmlToText(html: string) {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<h[1-6][^>]*>/gi, "\n# ")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, txt) => `[${txt.replace(/<[^>]+>/g, "")}](${href})`)
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function parseKeepJson(name: string, text: string): NoteSection[] {
  try {
    const j = JSON.parse(text) as { title?: string; textContent?: string; listContent?: { text?: string }[] };
    const heading = j.title?.trim() || baseName(name);
    const sections = j.textContent ? parseText(j.textContent, heading) : [];
    const listItems = (j.listContent ?? []).map((l) => toIdea(l.text ?? "")).filter((x): x is ImportedIdea => !!x);
    if (listItems.length) {
      const s = sections.find((x) => x.heading === heading);
      if (s) s.items.push(...listItems);
      else sections.unshift({ heading, items: listItems });
    }
    return sections;
  } catch {
    return [];
  }
}

/** A short line ending in ":" or a Markdown heading starts a new person/group */
function headingOf(line: string): string | null {
  const t = line.trim();
  const md = t.match(/^#{1,6}\s+(.+)$/);
  if (md) return clean(md[1]);
  const bold = t.match(/^(?:\*\*|__)(.+?)(?:\*\*|__):?$/);
  if (bold && bold[1].length <= 40) return clean(bold[1]);
  if (!BULLET_RE.test(t) && t.endsWith(":") && t.length <= 40 && !URL_RE.test(t)) return clean(t.slice(0, -1));
  return null;
}

const clean = (s: string) =>
  s
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a) // [[wiki|alias]]
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function parseText(text: string, fallbackHeading: string): NoteSection[] {
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  // Obsidian / Markdown front matter
  if (lines[0]?.trim() === "---") {
    const end = lines.indexOf("---", 1);
    if (end > 0) lines = lines.slice(end + 1);
  }
  const sections: NoteSection[] = [];
  let current: NoteSection | null = null;
  let firstTextLine = true;
  let lastItem: ImportedIdea | null = null;

  for (const raw of lines) {
    if (!raw.trim() || /^\s*(---|\*\*\*|```)\s*$/.test(raw)) {
      lastItem = null;
      continue;
    }
    const h = headingOf(raw);
    // In Apple Notes the first line is the note title
    if (h || (firstTextLine && !BULLET_RE.test(raw) && !URL_RE.test(raw) && raw.trim().length <= 40)) {
      current = { heading: h ?? clean(raw), items: [] };
      sections.push(current);
      firstTextLine = false;
      lastItem = null;
      continue;
    }
    firstTextLine = false;
    // An indented line under an item adds detail to it
    if (lastItem && /^\s{2,}|\t/.test(raw) && !BULLET_RE.test(raw)) {
      lastItem.notes = [lastItem.notes, raw.trim()].filter(Boolean).join(" ").slice(0, 1000);
      continue;
    }
    if (/^\s{2,}/.test(raw) && BULLET_RE.test(raw) && lastItem) {
      // nested bullet: detail for the parent item, unless it's a link of its own
      const sub = toIdea(raw);
      if (sub && !sub.url) {
        lastItem.notes = [lastItem.notes, sub.title].filter(Boolean).join("; ").slice(0, 1000);
        continue;
      }
    }
    const idea = toIdea(raw);
    if (!idea) continue;
    if (!current) {
      current = { heading: fallbackHeading, items: [] };
      sections.push(current);
    }
    current.items.push(idea);
    lastItem = idea;
  }
  return sections.filter((s) => s.items.length);
}

export function toIdea(line: string): ImportedIdea | null {
  let t = line.replace(TASK_RE, "").replace(BULLET_RE, "").trim();
  if (!t) return null;
  let url: string | null = null;
  let title = "";

  const mdLink = t.match(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/i);
  if (mdLink) {
    url = mdLink[2];
    title = mdLink[1].trim();
    t = t.replace(mdLink[0], " ").trim();
  } else {
    const bare = t.match(URL_RE);
    if (bare) {
      url = bare[0];
      t = t.replace(bare[0], " ").trim();
    }
  }
  t = clean(t).replace(/^[-–—:|]+|[-–—:|]+$/g, "").trim();

  let price: number | null = null;
  const p = t.match(/\$\s?(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (p) {
    price = Number(p[1].replace(/,/g, ""));
    t = t.replace(p[0], " ").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").replace(/^[-–—:,|\s]+|[-–—:,|\s]+$/g, "").trim();
  }

  // "Title - details" splits into title and notes
  let notes: string | null = null;
  if (!title) {
    const split = t.match(/^(.{2,80}?)\s+[-–—]\s+(.+)$/);
    if (split) {
      title = split[1];
      notes = split[2];
    } else title = t;
  } else if (t) notes = t;

  if (!title && url) {
    try {
      title = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      title = "Link";
    }
  }
  if (!title) return null;
  return { title: title.slice(0, 200), url, notes: notes?.slice(0, 1000) ?? null, price };
}

/** Best guess at which existing person a heading means ("Mom", "Mom's list", "Gifts for Mom") */
export function matchPerson<T extends { id: string; name: string }>(heading: string, people: T[]): T | null {
  const h = heading.toLowerCase().replace(/[’']s\b/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const exact = people.find((p) => p.name.toLowerCase() === h);
  if (exact) return exact;
  const words = new Set(h.split(" "));
  return people.find((p) => p.name.toLowerCase().split(/\s+/).every((w) => words.has(w.replace(/[^a-z0-9]/g, "")))) ?? null;
}
