"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/money";
import { PHOTO_MAX, PHOTO_PATTERN } from "@/lib/photo";
import { clampQty } from "@/lib/buyers";
import type { PublishedList } from "@/lib/mylist";
import type { GiftStatus } from "@/lib/types";

const COLORS = ["#c5edab", "#ffc091", "#bdebff", "#e2f6d5", "#ffe08a", "#f5c6d0"];

async function db() {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) redirect("/login");
  return { supabase, userId };
}

const text = (f: FormData, k: string, max = 500) => {
  const v = String(f.get(k) ?? "").trim();
  return v ? v.slice(0, max) : null;
};
const date = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
const url = (f: FormData, k: string) => {
  const v = text(f, k, 2000);
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    return new URL(withScheme).toString();
  } catch {
    return null;
  }
};
const splitKey = (key: string | null) => {
  if (!key) return { occasion_label: "Christmas", occasion_date: null as string | null };
  const i = key.lastIndexOf("|");
  return { occasion_label: key.slice(0, i), occasion_date: key.slice(i + 1) || null };
};

async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function done(...paths: string[]) {
  for (const p of paths) revalidatePath(p);
  revalidatePath("/", "layout");
}

// ---------- people ----------
export async function addPerson(form: FormData) {
  const { supabase, userId } = await db();
  const name = text(form, "name", 80);
  if (!name) return;
  const { count } = await supabase.from("recipients").select("id", { count: "exact", head: true });
  const { data, error } = await supabase
    .from("recipients")
    .insert({
      owner_id: userId,
      name,
      phone: text(form, "phone", 30),
      birthday: date(form, "birthday"),
      anniversary: date(form, "anniversary"),
      color: COLORS[(count ?? 0) % COLORS.length],
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  done("/");
  redirect(`/people/${data.id}`);
}

export async function updatePerson(form: FormData) {
  const { supabase } = await db();
  const id = String(form.get("id"));
  const name = text(form, "name", 80);
  if (!name) return;
  await supabase
    .from("recipients")
    .update({
      name,
      phone: text(form, "phone", 30),
      birthday: date(form, "birthday"),
      anniversary: date(form, "anniversary"),
      ...(form.get("remove_photo") ? { photo: null } : {}),
    })
    .eq("id", id);
  done(`/people/${id}`);
  redirect(`/people/${id}`);
}

export async function deletePerson(form: FormData) {
  const { supabase } = await db();
  await supabase.from("recipients").delete().eq("id", String(form.get("id")));
  done("/");
  redirect("/");
}

export async function leavePerson(form: FormData) {
  const { supabase, userId } = await db();
  await supabase.from("recipient_members").delete().eq("recipient_id", String(form.get("id"))).eq("user_id", userId);
  done("/");
  redirect("/");
}

export async function removeCoPlanner(form: FormData) {
  const { supabase } = await db();
  const id = String(form.get("id"));
  await supabase.from("recipient_members").delete().eq("recipient_id", id).eq("user_id", String(form.get("user_id")));
  done(`/people/${id}`);
}

// ---------- gifts ----------
export async function addGift(form: FormData) {
  const { supabase, userId } = await db();
  const recipient_id = text(form, "recipient_id");
  const game_id = text(form, "game_id");
  const link = url(form, "url");
  const title = text(form, "title", 200) ?? (link ? new URL(link).hostname.replace(/^www\./, "") : null);
  if (!title) return;
  const status = (text(form, "status") as GiftStatus | null) ?? "idea";
  const occ = splitKey(text(form, "occasion"));
  const { error } = await supabase.from("gifts").insert({
    recipient_id,
    game_id,
    title,
    url: link,
    notes: text(form, "notes", 1000),
    price: parseMoney(form.get("price")),
    status,
    // ideas without a chosen occasion float across occasions until bought
    occasion_label: occ.occasion_label,
    occasion_date: status === "idea" && form.get("undated") ? null : occ.occasion_date,
    purchased_by: status === "idea" ? null : userId,
    ...(status === "idea" && form.get("want_many") ? { want_many: true, want_count: wantCount(form) } : {}),
  });
  if (error) throw new Error(error.message);
  done(recipient_id ? `/people/${recipient_id}` : `/games/${game_id}`, "/gifts", "/occasions");
}

export async function updateGift(form: FormData) {
  const { supabase } = await db();
  const id = String(form.get("id"));
  const back = text(form, "back") ?? "/gifts";
  const occ = splitKey(text(form, "occasion"));
  const status = (text(form, "status") as GiftStatus) ?? "idea";
  const { data: before } = await supabase.from("gifts").select("parent_id").eq("id", id).maybeSingle();
  // one of several bought from a "more than one" idea: moving it back to an idea just un-buys it
  if (before?.parent_id && status === "idea") {
    await supabase.from("gifts").delete().eq("id", id);
    done(back, "/gifts", "/occasions");
    redirect(back);
  }
  await supabase
    .from("gifts")
    .update({
      title: text(form, "title", 200) ?? "Gift",
      url: url(form, "url"),
      notes: text(form, "notes", 1000),
      price: parseMoney(form.get("price")),
      status,
      ...(form.has("occasion") ? (text(form, "occasion") ? occ : { occasion_date: null }) : {}),
      ...(form.has("many_field") ? { want_many: Boolean(form.get("want_many")), want_count: form.get("want_many") ? wantCount(form) : null } : {}),
      ...(form.has("quantity") ? { quantity: clampQty(Number(form.get("quantity")), null) } : {}),
    })
    .eq("id", id);
  done(back, "/gifts", "/occasions");
  redirect(back);
}

export async function setGiftStatus(form: FormData) {
  const { supabase, userId } = await db();
  const id = String(form.get("id"));
  const to = String(form.get("to")) as GiftStatus;
  const back = text(form, "back") ?? "/";
  const { data: gift } = await supabase.from("gifts").select("*").eq("id", id).single();
  if (!gift) return;
  if (gift.want_many && gift.status === "idea" && to !== "idea") {
    await buySome(supabase, userId, gift, to, Number(form.get("qty") ?? 1), text(form, "occasion"));
    done("/gifts", "/occasions", back);
    return;
  }
  // un-buying one of several bought from a "more than one" idea removes that purchase
  if (gift.parent_id && to === "idea") {
    await supabase.from("gifts").delete().eq("id", id);
    done("/gifts", "/occasions", back);
    return;
  }
  // the row was showing this status; if someone else already moved it on, leave their change alone
  const from = text(form, "from") ?? gift.status;
  if (from !== gift.status) {
    done("/gifts", "/occasions", back);
    return;
  }
  const patch: Record<string, unknown> = { status: to };
  if (gift.status === "idea" && to !== "idea") {
    // whoever buys it first gets credit; a single item is then done for everyone
    patch.purchased_by = userId;
    const occ = splitKey(text(form, "occasion"));
    if (!gift.occasion_date && occ.occasion_date) Object.assign(patch, occ);
  }
  if (to === "idea") patch.purchased_by = null;
  // only move it on from where this person saw it, so two people tapping Bought at once don't both win
  await supabase.from("gifts").update(patch).eq("id", id).eq("status", from);
  done("/gifts", "/occasions", back);
}

const wantCount = (form: FormData) => {
  const n = Number(String(form.get("want_count") ?? "").trim());
  return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;
};

/** Buy some of a "more than one is welcome" idea: a separate bought gift for this person, linked back to it */
async function buySome(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  parent: Record<string, unknown> & { id: string; want_count: number | null; price: number | string | null },
  to: GiftStatus,
  asked: number,
  occasionKey: string | null,
) {
  const { data: kids } = await supabase.from("gifts").select("quantity").eq("parent_id", parent.id);
  const bought = (kids ?? []).reduce((s, k) => s + (k.quantity ?? 1), 0);
  const left = parent.want_count == null ? null : Math.max(parent.want_count - bought, 0);
  const quantity = clampQty(asked, left);
  if (quantity < 1) return;
  const occ = splitKey(occasionKey);
  const price = parent.price == null ? null : Number(parent.price) * quantity;
  const { error } = await supabase.from("gifts").insert({
    recipient_id: parent.recipient_id,
    game_id: parent.game_id,
    parent_id: parent.id,
    title: parent.title,
    url: parent.url,
    price,
    quantity,
    status: to,
    purchased_by: userId,
    occasion_label: parent.occasion_date ? parent.occasion_label : occ.occasion_label,
    occasion_date: parent.occasion_date ?? occ.occasion_date,
  });
  if (error) throw new Error(error.message);
}

export async function deleteGift(form: FormData) {
  const { supabase } = await db();
  await supabase.from("gifts").delete().eq("id", String(form.get("id")));
  const back = text(form, "back") ?? "/gifts";
  done(back, "/gifts");
  redirect(back);
}

/** Copy items from someone's published wish list into their gifts, so you can mark them bought */
export async function addFromTheirList(form: FormData) {
  const { supabase } = await db();
  const recipient_id = String(form.get("recipient_id"));
  const ids = new Set(form.getAll("item").map(String));
  const { data } = await supabase.rpc("published_lists_for", { p_recipient: recipient_id });
  const items = ((data ?? []) as PublishedList[]).flatMap((l) => l.items).filter((w) => ids.has(w.id));
  if (!items.length) return;
  const { error } = await supabase.from("gifts").insert(
    items.map((w) => ({
      recipient_id,
      title: w.title,
      url: w.url,
      notes: w.notes,
      price: w.price == null ? null : Number(w.price),
      status: "idea" as const,
      added_by_recipient: true,
      occasion_date: null,
      want_many: (w.quantity ?? 1) > 1,
      want_count: (w.quantity ?? 1) > 1 ? w.quantity : null,
    })),
  );
  if (error) throw new Error(error.message);
  done(text(form, "back") ?? `/people/${recipient_id}`, "/gifts");
}

// ---------- links you text ----------
/** Returns the private wish-list URL for a person, creating it the first time */
/**
 * The private wish-list link to text someone. Sending it again counts as a new request: whatever they
 * added before shows on their page with "Still want it?" so they can drop what they don't need.
 */
export async function wishLinkFor(recipientId: string) {
  const { supabase } = await db();
  const requested_at = new Date().toISOString();
  const [{ data: existing }, { count }] = await Promise.all([
    supabase.from("wish_links").select("token").eq("recipient_id", recipientId).eq("revoked", false).limit(1).maybeSingle(),
    supabase
      .from("gifts")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", recipientId)
      .eq("added_by_recipient", true)
      .eq("status", "idea")
      .or("wish_answer.is.null,wish_answer.neq.no"),
  ]);
  let token = existing?.token as string | undefined;
  if (token) {
    // ignore the error until the requested_at column exists
    await supabase.from("wish_links").update({ requested_at }).eq("token", token);
  } else {
    const { data, error } = await supabase.from("wish_links").insert({ recipient_id: recipientId, requested_at }).select("token").single();
    if (error) throw new Error(error.message);
    token = data.token;
  }
  return { link: `${await siteOrigin()}/l/${token}`, hadList: (count ?? 0) > 0 };
}

/** Turns off the current wish-list link so a new one is made next time */
export async function resetWishLink(form: FormData) {
  const { supabase } = await db();
  const id = String(form.get("id"));
  await supabase.from("wish_links").update({ revoked: true }).eq("recipient_id", id);
  done(`/people/${id}`);
}

/** One-time invite for someone to co-plan this person with you */
export async function shareInviteFor(recipientId: string) {
  const { supabase } = await db();
  const { data, error } = await supabase.from("share_invites").insert({ recipient_id: recipientId }).select("token").single();
  if (error) throw new Error(error.message);
  return `${await siteOrigin()}/invite/${data.token}`;
}

export async function acceptInvite(form: FormData) {
  const { supabase } = await db();
  const { data, error } = await supabase.rpc("accept_share", { p_token: String(form.get("token")) });
  if (error) redirect(`/invite/${form.get("token")}?error=${encodeURIComponent(error.message)}`);
  done("/");
  redirect(`/people/${data}`);
}

// ---------- games ----------
export async function saveGame(form: FormData) {
  const { supabase } = await db();
  const id = text(form, "id");
  const row = {
    kind: (text(form, "kind") === "white_elephant" ? "white_elephant" : "secret_santa") as "secret_santa" | "white_elephant",
    name: text(form, "name", 80) ?? "Gift game",
    event_date: date(form, "event_date"),
    price_limit: parseMoney(form.get("price_limit")),
    drawn_name: text(form, "drawn_name", 80),
    notes: text(form, "notes", 1000),
  };
  if (id) {
    await supabase.from("games").update(row).eq("id", id);
    done(`/games/${id}`);
    redirect(`/games/${id}`);
  }
  const { data, error } = await supabase.from("games").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  done("/");
  redirect(`/games/${data.id}`);
}

export async function deleteGame(form: FormData) {
  const { supabase } = await db();
  await supabase.from("games").delete().eq("id", String(form.get("id")));
  done("/");
  redirect("/");
}

// ---------- occasions ----------
export async function addOccasion(form: FormData) {
  const { supabase } = await db();
  const name = text(form, "name", 80);
  const d = date(form, "occasion_date");
  if (!name || !d) return;
  await supabase.from("occasions").insert({ name, occasion_date: d, repeats_yearly: form.get("repeats") === "on" });
  done("/occasions");
}

export async function deleteOccasion(form: FormData) {
  const { supabase } = await db();
  await supabase.from("occasions").delete().eq("id", String(form.get("id")));
  done("/occasions", "/settings");
}

// ---------- budget + profile ----------
export async function saveSettings(form: FormData) {
  const { supabase, userId } = await db();
  await supabase
    .from("profiles")
    .update({
      display_name: text(form, "display_name", 60),
      budget_enabled: form.get("budget_enabled") === "on",
      pinned_occasion: text(form, "pinned_occasion", 120),
    })
    .eq("id", userId);
  done("/settings");
  redirect("/settings?saved=1");
}

/** Pin the occasion the app opens to (by name), or unpin it if it's already pinned */
export async function togglePinnedOccasion(form: FormData) {
  const { supabase, userId } = await db();
  const label = text(form, "label", 120);
  const unpin = form.get("pinned") === "1";
  await supabase.from("profiles").update({ pinned_occasion: unpin ? null : label }).eq("id", userId);
  done("/", "/settings");
}

export async function saveOccasionBudget(form: FormData) {
  const { supabase, userId } = await db();
  const key = String(form.get("occasion"));
  const total = parseMoney(form.get("total"));
  if (total == null) await supabase.from("occasion_budgets").delete().eq("user_id", userId).eq("occasion_key", key);
  else await supabase.from("occasion_budgets").upsert({ user_id: userId, occasion_key: key, total });
  done("/", "/settings");
}

export async function saveRecipientBudget(form: FormData) {
  const { supabase, userId } = await db();
  const key = String(form.get("occasion"));
  const recipient_id = String(form.get("recipient_id"));
  const max = parseMoney(form.get("max"));
  if (max == null)
    await supabase.from("recipient_budgets").delete().eq("user_id", userId).eq("recipient_id", recipient_id).eq("occasion_key", key);
  else await supabase.from("recipient_budgets").upsert({ user_id: userId, recipient_id, occasion_key: key, max_amount: max });
  done("/", `/people/${recipient_id}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------- imports ----------
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function importPeople(people: { name: string; phone: string | null; birthday: string | null; anniversary: string | null; photo?: string | null }[]) {
  const { supabase, userId } = await db();
  const { data: mine } = await supabase.from("recipients").select("id, name, phone, birthday, anniversary, photo").eq("owner_id", userId);
  const byName = new Map((mine ?? []).map((r) => [r.name.trim().toLowerCase(), r]));
  const cleaned = people
    .slice(0, 300)
    .map((p) => ({
      name: String(p.name ?? "").trim().slice(0, 80),
      phone: p.phone ? String(p.phone).slice(0, 30) : null,
      birthday: p.birthday && ISO.test(p.birthday) ? p.birthday : null,
      anniversary: p.anniversary && ISO.test(p.anniversary) ? p.anniversary : null,
      photo: typeof p.photo === "string" && p.photo.length <= PHOTO_MAX && PHOTO_PATTERN.test(p.photo) ? p.photo : null,
    }))
    .filter((r) => r.name);

  // Someone already on your list: only fill in what's missing (a photo, a birthday), never add them twice
  let updated = 0;
  const fresh: typeof cleaned = [];
  for (const p of cleaned) {
    const have = byName.get(p.name.toLowerCase());
    if (!have) {
      fresh.push(p);
      byName.set(p.name.toLowerCase(), { id: "", ...p });
      continue;
    }
    if (!have.id) continue;
    const patch = Object.fromEntries(
      (["phone", "birthday", "anniversary", "photo"] as const).filter((k) => p[k] && !have[k]).map((k) => [k, p[k]]),
    );
    if (Object.keys(patch).length) {
      await supabase.from("recipients").update(patch).eq("id", have.id);
      updated++;
    }
  }

  const start = mine?.length ?? 0;
  const rows = fresh.map((p, i) => ({ ...p, owner_id: userId, color: COLORS[(start + i) % COLORS.length] }));
  if (rows.length) {
    const { error } = await supabase.from("recipients").insert(rows);
    if (error) throw new Error(error.message);
  }
  done("/", "/occasions");
  return { added: rows.length, updated };
}

export async function importIdeas(
  groups: { recipientId: string | null; newName: string | null; items: { title: string; url: string | null; notes: string | null; price: number | null }[] }[],
) {
  const { supabase, userId } = await db();
  let added = 0;
  let people = 0;
  const { count } = await supabase.from("recipients").select("id", { count: "exact", head: true });
  for (const g of groups.slice(0, 100)) {
    let rid = g.recipientId;
    if (!rid && g.newName?.trim()) {
      const { data, error } = await supabase
        .from("recipients")
        .insert({ owner_id: userId, name: g.newName.trim().slice(0, 80), color: COLORS[((count ?? 0) + people) % COLORS.length] })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      rid = data.id;
      people++;
    }
    if (!rid) continue;
    const rows = g.items
      .slice(0, 300)
      .map((it) => {
        let link: string | null = null;
        try {
          link = it.url && /^https?:\/\//i.test(it.url) ? new URL(it.url).toString().slice(0, 2000) : null;
        } catch {}
        const price = typeof it.price === "number" && Number.isFinite(it.price) && it.price >= 0 ? Math.round(it.price * 100) / 100 : null;
        return {
          recipient_id: rid,
          title: String(it.title ?? "").trim().slice(0, 200),
          url: link,
          notes: it.notes ? String(it.notes).slice(0, 1000) : null,
          price,
          status: "idea" as const,
          occasion_date: null, // ideas float across occasions until bought
        };
      })
      .filter((r) => r.title);
    if (!rows.length) continue;
    const { error } = await supabase.from("gifts").insert(rows);
    if (error) throw new Error(error.message);
    added += rows.length;
  }
  done("/", "/gifts", "/occasions");
  return { added, people };
}

// ---------- who's on an occasion ----------
/** Saves the whole list for one occasion: everyone in `all`, on the list if in `on` */
export async function saveOccasionPeople(label: string, all: string[], on: string[]) {
  const { supabase, userId } = await db();
  const onSet = new Set(on);
  const rows = all.slice(0, 2000).map((rid) => ({ user_id: userId, recipient_id: rid, occasion_label: label.slice(0, 120), included: onSet.has(rid) }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("occasion_people").upsert(rows.slice(i, i + 500));
    if (error) return { ok: false, error: error.message };
  }
  done("/", "/occasions");
  return { ok: true };
}

/** Adds or removes one person from an occasion */
export async function setOnOccasion(form: FormData) {
  const { supabase, userId } = await db();
  const rid = String(form.get("recipient_id"));
  const label = String(form.get("label")).slice(0, 120);
  const included = form.get("included") === "1";
  const { error } = await supabase.from("occasion_people").upsert({ user_id: userId, recipient_id: rid, occasion_label: label, included });
  if (error) throw new Error(error.message);
  done("/", "/occasions", `/people/${rid}`);
  const back = text(form, "back");
  if (back?.startsWith("/")) redirect(back);
}

/**
 * Done shopping for a person for one occasion (or not done after all). Their leftover ideas for that
 * occasion move to their running idea list, so they come up again for the next occasion.
 */
export async function setDoneShopping(form: FormData) {
  const { supabase } = await db();
  const rid = String(form.get("recipient_id"));
  const key = String(form.get("occasion")).slice(0, 160);
  const { occasion_label, occasion_date } = splitKey(key);
  if (form.get("done") === "1") {
    const { error } = await supabase.from("shopping_done").upsert({ recipient_id: rid, occasion_key: key });
    if (error) throw new Error(error.message);
    if (occasion_date) {
      const { error: e2 } = await supabase
        .from("gifts")
        .update({ occasion_date: null, carried_from: occasion_label })
        .eq("recipient_id", rid)
        .eq("status", "idea")
        .eq("occasion_label", occasion_label)
        .eq("occasion_date", occasion_date);
      if (e2) throw new Error(e2.message);
    }
  } else {
    const { error } = await supabase.from("shopping_done").delete().eq("recipient_id", rid).eq("occasion_key", key);
    if (error) throw new Error(error.message);
  }
  done("/", "/occasions", "/gifts", `/people/${rid}`);
  const back = text(form, "back");
  if (back?.startsWith("/")) redirect(back);
}
