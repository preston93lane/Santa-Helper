"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/money";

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
const link = (f: FormData) => {
  const v = text(f, "url", 2000);
  if (!v) return null;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).toString();
  } catch {
    return null;
  }
};
const fields = (f: FormData) => {
  const url = link(f);
  const title = text(f, "title", 200) ?? (url ? new URL(url).hostname.replace(/^www\./, "") : null);
  return title ? { title, url, notes: text(f, "notes", 1000), price: parseMoney(f.get("price")) } : null;
};

async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function addMyWish(form: FormData) {
  const { supabase } = await db();
  const row = fields(form);
  if (!row) return;
  const { error } = await supabase.from("my_wishes").insert(row);
  if (error) throw new Error(error.message);
  revalidatePath("/me");
}

export async function updateMyWish(form: FormData) {
  const { supabase } = await db();
  const row = fields(form);
  if (row) {
    const { error } = await supabase.from("my_wishes").update(row).eq("id", String(form.get("id")));
    if (error) throw new Error(error.message);
  }
  revalidatePath("/me");
  redirect("/me");
}

export async function removeMyWish(form: FormData) {
  const { supabase } = await db();
  const { error } = await supabase.from("my_wishes").delete().eq("id", String(form.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/me");
}

/** Your share link, made the first time you share */
export async function myListLink() {
  const { supabase, userId } = await db();
  let { data } = await supabase.from("my_wish_shares").select("token").eq("owner_id", userId).maybeSingle();
  if (!data) {
    const made = await supabase.from("my_wish_shares").insert({}).select("token").single();
    if (made.error) throw new Error(made.error.message);
    data = made.data;
  }
  return `${await siteOrigin()}/w/${data.token}`;
}

/** Turn off the old link; the next share makes a new one */
export async function newMyListLink() {
  const { supabase, userId } = await db();
  await supabase.from("my_wish_shares").delete().eq("owner_id", userId);
  revalidatePath("/me");
}

/** Someone texted you a wish-list link for you: fill it from your own list in one tap */
export async function fillFromMyList(token: string): Promise<{ added: number; error?: string }> {
  const { supabase } = await db();
  const [{ data: mine, error }, { data: current }] = await Promise.all([
    supabase.from("my_wishes").select("title, url, notes, price").order("created_at"),
    supabase.rpc("wishlist_for_token", { p_token: token }),
  ]);
  if (error) return { added: 0, error: error.message };
  const have = new Set(((current as { items?: { title: string }[] } | null)?.items ?? []).map((i) => i.title.trim().toLowerCase()));
  let added = 0;
  for (const w of mine ?? []) {
    if (have.has(w.title.trim().toLowerCase())) continue;
    const notes = [w.price != null ? `$${Number(w.price)}` : null, w.notes].filter(Boolean).join(" · ");
    const r = await supabase.rpc("add_wish", { p_token: token, p_title: w.title, p_url: w.url ?? "", p_notes: notes });
    if (r.error) return { added, error: r.error.message };
    added++;
  }
  return { added };
}

type SharedItem = { title: string; url: string | null; notes: string | null; price: number | null };

/** Someone sent you their list: save it all as ideas for one of your people */
export async function saveSharedList(form: FormData) {
  const { supabase } = await db();
  const token = String(form.get("token"));
  const recipient_id = text(form, "recipient_id");
  if (!recipient_id) return;
  const [{ data: list }, { data: existing }] = await Promise.all([
    supabase.rpc("my_list_for_token", { p_token: token }),
    supabase.from("gifts").select("title").eq("recipient_id", recipient_id),
  ]);
  const items = (list as { items?: SharedItem[] } | null)?.items ?? [];
  const have = new Set((existing ?? []).map((g) => String(g.title).trim().toLowerCase()));
  const rows = items
    .filter((i) => !have.has(i.title.trim().toLowerCase()))
    .map((i) => ({
      recipient_id,
      title: i.title,
      url: i.url,
      notes: i.notes,
      price: i.price == null ? null : Number(i.price),
      status: "idea" as const,
      added_by_recipient: true,
      occasion_label: "Christmas",
      occasion_date: null,
    }));
  if (rows.length) {
    const { error } = await supabase.from("gifts").insert(rows);
    if (error) throw new Error(error.message);
  }
  revalidatePath("/", "layout");
  redirect(`/people/${recipient_id}`);
}

/** Publish your list to everyone who has your number in their people (or stop) */
export async function savePublishing(form: FormData) {
  const { supabase, userId } = await db();
  const phone = text(form, "phone", 30);
  const on = form.get("list_published") === "on" && Boolean(phone && phone.replace(/\D/g, "").length >= 7);
  const { error } = await supabase.from("profiles").update({ phone, list_published: on }).eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/me");
  revalidatePath("/", "layout");
}
