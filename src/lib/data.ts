import { cache } from "react";
import { createClient, currentUserId } from "./supabase/server";
import { chooseOccasion, giftInOccasion, upcomingOccasions, type Occasion } from "./occasions";
import type { CustomOccasion, Game, Gift, Profile, Recipient } from "./types";

export type Member = { recipient_id: string; user_id: string; role: "owner" | "editor" };

export type AppData = {
  userId: string;
  loadedAt: number;
  profile: Profile;
  recipients: Recipient[];
  members: Member[];
  names: Record<string, string>; // user id -> display name (you and co-planners)
  gifts: Gift[];
  games: Game[];
  custom: CustomOccasion[];
  occasions: Occasion[]; // upcoming, minus birthdays/anniversaries you skipped
  skipped: Occasion[]; // birthdays/anniversaries you said you're not buying for
  occasionBudgets: Record<string, number>;
  recipientBudgets: Record<string, number>; // `${recipientId}|${occasionKey}` -> max
  occasionPeople: Record<string, boolean>; // `${recipientId}|${occasionLabel}` -> on the list?
  done: Record<string, { by: string | null; at: string }>; // `${recipientId}|${occasionKey}` -> done shopping
};

/** Everything the signed-in pages show, in one round trip. Cached per request. */
export const loadAppData = cache(async function loadAppData(): Promise<AppData> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) throw new Error("Not signed in");

  const raw = await fetchRows(supabase);
  const [profiles, recipients, members, gifts, games, custom, ob, rb, op, sd] = [
    raw.profiles, raw.recipients, raw.members, raw.gifts, raw.games, raw.custom,
    raw.occasion_budgets, raw.recipient_budgets, raw.occasion_people, raw.shopping_done,
  ].map((rows) => ({ data: rows }));

  const memberRows = (members.data ?? []) as Member[];
  const profileRows = (profiles.data ?? []) as Profile[];
  const names: Record<string, string> = {};
  for (const p of profileRows) names[p.id] = p.display_name ?? "Someone";
  const profile = profileRows.find((p) => p.id === userId);

  const recipientRows = (recipients.data ?? []) as Recipient[];
  const gameRows = ((games.data ?? []) as Game[]).map((g) => ({ ...g, price_limit: g.price_limit == null ? null : Number(g.price_limit) }));
  const customRows = (custom.data ?? []) as CustomOccasion[];

  // empty until the occasion_people table exists; then everyone falls back to the defaults
  const occasionPeople: Record<string, boolean> = Object.fromEntries(
    (op.data ?? []).map((r) => [`${r.recipient_id}|${r.occasion_label}`, Boolean(r.included)]),
  );
  const upcoming = upcomingOccasions({ recipients: recipientRows, custom: customRows, games: gameRows });
  const isSkipped = (o: Occasion) => {
    const label = skipLabel(o);
    return label != null && occasionPeople[`${o.recipientId}|${label}`] === false;
  };

  return {
    userId,
    loadedAt: Date.now(),
    profile: profile ?? { id: userId, display_name: null, budget_enabled: false, pinned_occasion: null },
    recipients: recipientRows,
    members: memberRows,
    names,
    gifts: ((gifts.data ?? []) as Gift[]).map((g) => ({ ...g, price: g.price == null ? null : Number(g.price) })),
    games: gameRows,
    custom: customRows,
    occasions: upcoming.filter((o) => !isSkipped(o)),
    skipped: upcoming.filter(isSkipped),
    occasionBudgets: Object.fromEntries((ob.data ?? []).map((r) => [r.occasion_key, Number(r.total)])),
    recipientBudgets: Object.fromEntries((rb.data ?? []).map((r) => [`${r.recipient_id}|${r.occasion_key}`, Number(r.max_amount)])),
    occasionPeople,
    // empty until the shopping_done table exists
    done: Object.fromEntries((sd.data ?? []).map((r) => [`${r.recipient_id}|${r.occasion_key}`, { by: r.done_by, at: r.done_at }])),
  };
});

type Rows = Record<
  | "profiles" | "recipients" | "members" | "gifts" | "games" | "custom"
  | "occasion_budgets" | "recipient_budgets" | "occasion_people" | "shopping_done",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any[] | null
>;

/**
 * One database call (the app_data function) instead of ten. Each request to the database API
 * costs ~0.1 to 0.5 s of overhead no matter how small the table, so ten of them at once were
 * the slowest part of opening the app. Row security still applies: the function runs as you.
 * Falls back to the ten queries until the function's migration has run.
 */
async function fetchRows(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Rows> {
  const one = await supabase.rpc("app_data");
  if (!one.error && one.data) return one.data as Rows;

  // Row security returns your own profile plus the people you co-plan with, so one query
  // covers both your settings and their names.
  const [profiles, recipients, members, gifts, games, custom, ob, rb, op, sd] = await Promise.all([
    supabase.from("profiles").select("id, display_name, budget_enabled, pinned_occasion"),
    supabase.from("recipients").select("*").order("created_at"),
    supabase.from("recipient_members").select("recipient_id, user_id, role"),
    supabase.from("gifts").select("*").order("created_at"),
    supabase.from("games").select("*").order("event_date", { nullsFirst: false }),
    supabase.from("occasions").select("id, name, occasion_date, repeats_yearly"),
    supabase.from("occasion_budgets").select("occasion_key, total"),
    supabase.from("recipient_budgets").select("recipient_id, occasion_key, max_amount"),
    supabase.from("occasion_people").select("recipient_id, occasion_label, included"),
    supabase.from("shopping_done").select("recipient_id, occasion_key, done_by, done_at"),
  ]);
  return {
    profiles: profiles.data, recipients: recipients.data, members: members.data, gifts: gifts.data,
    games: games.data, custom: custom.data, occasion_budgets: ob.data, recipient_budgets: rb.data,
    occasion_people: op.data, shopping_done: sd.data,
  };
}

/** Did you (or a co-planner) say you're done shopping for this person for this occasion? */
export function isDone(data: AppData, recipientId: string, occ: Occasion) {
  return Boolean(data.done[`${recipientId}|${occ.key}`]);
}

/**
 * The gifts that count for an occasion: what's bought for it, plus ideas still to shop for.
 * Once you're done shopping for someone, their leftover ideas wait on their running list
 * for next time instead of keeping them in "Shopping".
 */
export function shoppingGifts(data: AppData, occ: Occasion) {
  return data.gifts.filter(
    (g) => giftInOccasion(g, occ) && !(g.status === "idea" && g.recipient_id && isDone(data, g.recipient_id, occ)),
  );
}

/** Picks the occasion from ?o=, else the next one coming up */
export function pickOccasion(data: AppData, key?: string | string[]) {
  const k = Array.isArray(key) ? key[0] : key;
  return chooseOccasion(data.occasions, k, data.profile.pinned_occasion);
}

/** Who else plans this person with you */
export function coPlanners(data: AppData, recipientId: string) {
  return data.members
    .filter((m) => m.recipient_id === recipientId && m.user_id !== data.userId)
    .map((m) => data.names[m.user_id] ?? "Someone");
}

/** What *you* have spent: bought gifts you marked as bought */
export function spentBy(gifts: Gift[], userId: string) {
  return gifts
    .filter((g) => g.status !== "idea" && (g.purchased_by ?? g.created_by) === userId)
    .reduce((s, g) => s + (g.price ?? 0), 0);
}

/** Is this person on this occasion's list? Christmas: yes unless removed. Custom: only if added. Birthdays: just them. */
export function isOn(data: AppData, recipientId: string, occ: Occasion) {
  if (occ.kind === "birthday" || occ.kind === "anniversary") return occ.recipientId === recipientId;
  if (occ.kind === "game") return false;
  const v = data.occasionPeople[`${recipientId}|${occ.label}`];
  return v ?? occ.kind === "christmas";
}

export function peopleOn(data: AppData, occ: Occasion) {
  return data.recipients.filter((r) => isOn(data, r.id, occ));
}

/** Can people be added to or removed from this occasion? */
export const hasGuestList = (occ: Occasion) => occ.kind === "christmas" || occ.kind === "custom";

/** Birthdays and anniversaries can be skipped; this is the label stored in occasion_people for that. */
export function skipLabel(occ: Occasion) {
  return (occ.kind === "birthday" || occ.kind === "anniversary") && occ.recipientId ? `__${occ.kind}` : null;
}
