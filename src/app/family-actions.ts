"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { cleanSignup, type SignupPerson } from "@/lib/family";

async function db() {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) redirect("/login");
  return { supabase, userId };
}

async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

type LinkTable = "family_signup_links" | "people_share_links";

async function linkFor(table: LinkTable, path: string) {
  const { supabase, userId } = await db();
  let { data } = await supabase.from(table).select("token").eq("owner_id", userId).maybeSingle();
  if (!data) {
    const made = await supabase.from(table).insert({}).select("token").single();
    if (made.error) throw new Error(made.error.message);
    data = made.data;
  }
  return `${await siteOrigin()}/${path}/${data.token}`;
}

/** The link to text the family: each relative adds their own name, birthday and number */
export async function familySignupLink() {
  return linkFor("family_signup_links", "join");
}

/** The link that lets a relative copy your whole people list into their account */
export async function peopleShareLink() {
  return linkFor("people_share_links", "p");
}

/** Turn a link off; the next share makes a new one */
export async function resetFamilyLink(form: FormData) {
  const which = form.get("which") === "share" ? "people_share_links" : "family_signup_links";
  const { supabase, userId } = await db();
  await supabase.from(which).delete().eq("owner_id", userId);
  revalidatePath("/people/family");
}

/** Called from the public sign-up page (no account needed) */
export async function joinFamily(token: string, people: SignupPerson[]) {
  const rows = cleanSignup(people);
  if (!rows.length) return { ok: false as const, error: "Type at least one name." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("family_signup", { p_token: token, p_people: rows });
  if (error) return { ok: false as const, error: error.message.includes("no longer active") ? "This link has expired. Ask for a new one." : "Something went wrong. Please try again." };
  return { ok: true as const, added: Number(data ?? rows.length) };
}
