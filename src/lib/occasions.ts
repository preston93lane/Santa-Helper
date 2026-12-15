import type { CustomOccasion, Game, Gift, Recipient } from "./types";

export type Occasion = {
  key: string;
  label: string;
  date: string; // YYYY-MM-DD
  kind: "christmas" | "birthday" | "anniversary" | "custom" | "game";
  daysAway: number;
  recipientId?: string;
  gameId?: string;
};

const DAY = 86_400_000;

export function todayISO(now = new Date()) {
  // Pacific time is a sensible default for "today" until users get a time zone setting
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

function toUTC(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetween(fromISO: string, toISO: string) {
  return Math.round((toUTC(toISO) - toUTC(fromISO)) / DAY);
}

/** Next yearly occurrence (today counts) of a month/day taken from an ISO date */
export function nextYearly(iso: string, today: string) {
  const [, m, d] = iso.split("-");
  const year = Number(today.slice(0, 4));
  let candidate = `${year}-${m}-${d}`;
  if (m === "02" && d === "29" && !isLeap(year)) candidate = `${year}-02-28`;
  if (candidate < today) {
    const y2 = year + 1;
    candidate = m === "02" && d === "29" && !isLeap(y2) ? `${y2}-02-28` : `${y2}-${m}-${d}`;
  }
  return candidate;
}
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export const occasionKey = (label: string, date: string) => `${label}|${date}`;

export function possessive(name: string) {
  return name.endsWith("s") ? `${name}’` : `${name}’s`;
}

export function upcomingOccasions(opts: {
  recipients: Recipient[];
  custom: CustomOccasion[];
  games: Game[];
  today?: string;
}): Occasion[] {
  const today = opts.today ?? todayISO();
  const list: Occasion[] = [];
  const add = (o: Omit<Occasion, "key" | "daysAway">) =>
    list.push({ ...o, key: occasionKey(o.label, o.date), daysAway: daysBetween(today, o.date) });

  // Christmas is always on the list. Keep it until Dec 26 so the day itself still shows.
  add({ label: "Christmas", date: nextYearly("2000-12-25", today), kind: "christmas" });

  for (const r of opts.recipients) {
    if (r.birthday) add({ label: `${possessive(r.name)} birthday`, date: nextYearly(r.birthday, today), kind: "birthday", recipientId: r.id });
    if (r.anniversary) add({ label: `${possessive(r.name)} anniversary`, date: nextYearly(r.anniversary, today), kind: "anniversary", recipientId: r.id });
  }
  for (const c of opts.custom) {
    const date = c.repeats_yearly ? nextYearly(c.occasion_date, today) : c.occasion_date;
    if (date >= today) add({ label: c.name, date, kind: "custom" });
  }
  for (const g of opts.games) {
    if (g.event_date && g.event_date >= today) add({ label: g.name, date: g.event_date, kind: "game", gameId: g.id });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
}

/**
 * Which occasion a page shows: the one in the link if there is one, else your pinned occasion
 * (matched by name, so a pinned Christmas or birthday rolls over to next year), else the next one coming up.
 */
export function chooseOccasion(occasions: Occasion[], key?: string | null, pinned?: string | null) {
  return (
    (key ? occasions.find((o) => o.key === key) : undefined) ??
    (pinned ? occasions.find((o) => o.label === pinned) : undefined) ??
    occasions[0]
  );
}

/**
 * Does a gift belong to this occasion? Undated ideas (e.g. added from a wish-list link) are the person's
 * running idea list and show under every occasion. So do ideas left over from an occasion that has passed.
 */
export function giftInOccasion(g: Gift, o: Occasion, today = todayISO()) {
  if (g.game_id) return o.kind === "game" ? g.game_id === o.gameId : false;
  if (!g.occasion_date) return g.status === "idea";
  if (g.status === "idea" && g.occasion_date < today) return true;
  return g.occasion_label === o.label && g.occasion_date === o.date;
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(toUTC(iso)).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}

export function daysLabel(n: number) {
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `${n} days`;
}
