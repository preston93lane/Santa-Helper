import { createClient, currentUserId } from "./supabase/server";
import { upcomingOccasions, type Occasion } from "./occasions";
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
  occasions: Occasion[];
  occasionBudgets: Record<string, number>;
  recipientBudgets: Record<string, number>; // `${recipientId}|${occasionKey}` -> max
};

export async function loadAppData(): Promise<AppData> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) throw new Error("Not signed in");

  const [profile, recipients, members, gifts, games, custom, ob, rb] = await Promise.all([
    supabase.from("profiles").select("id, display_name, budget_enabled").eq("id", userId).maybeSingle(),
    supabase.from("recipients").select("*").order("created_at"),
    supabase.from("recipient_members").select("recipient_id, user_id, role"),
    supabase.from("gifts").select("*").order("created_at"),
    supabase.from("games").select("*").order("event_date", { nullsFirst: false }),
    supabase.from("occasions").select("id, name, occasion_date, repeats_yearly"),
    supabase.from("occasion_budgets").select("occasion_key, total"),
    supabase.from("recipient_budgets").select("recipient_id, occasion_key, max_amount"),
  ]);

  const memberRows = (members.data ?? []) as Member[];
  const otherIds = [...new Set(memberRows.map((m) => m.user_id))];
  const { data: profs } = otherIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", otherIds)
    : { data: [] as { id: string; display_name: string | null }[] };
  const names: Record<string, string> = {};
  for (const p of profs ?? []) names[p.id] = p.display_name ?? "Someone";

  const recipientRows = (recipients.data ?? []) as Recipient[];
  const gameRows = ((games.data ?? []) as Game[]).map((g) => ({ ...g, price_limit: g.price_limit == null ? null : Number(g.price_limit) }));
  const customRows = (custom.data ?? []) as CustomOccasion[];

  return {
    userId,
    loadedAt: Date.now(),
    profile: (profile.data as Profile) ?? { id: userId, display_name: null, budget_enabled: false },
    recipients: recipientRows,
    members: memberRows,
    names,
    gifts: ((gifts.data ?? []) as Gift[]).map((g) => ({ ...g, price: g.price == null ? null : Number(g.price) })),
    games: gameRows,
    custom: customRows,
    occasions: upcomingOccasions({ recipients: recipientRows, custom: customRows, games: gameRows }),
    occasionBudgets: Object.fromEntries((ob.data ?? []).map((r) => [r.occasion_key, Number(r.total)])),
    recipientBudgets: Object.fromEntries((rb.data ?? []).map((r) => [`${r.recipient_id}|${r.occasion_key}`, Number(r.max_amount)])),
  };
}

/** Picks the occasion from ?o=, else the next one coming up */
export function pickOccasion(data: AppData, key?: string | string[]) {
  const k = Array.isArray(key) ? key[0] : key;
  return data.occasions.find((o) => o.key === k) ?? data.occasions[0];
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
