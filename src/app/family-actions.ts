"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, currentUserId } from "@/lib/supabase/server";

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

/** The link that lets a relative copy your whole people list into their account */
export async function peopleShareLink() {
  const { supabase, userId } = await db();
  let { data } = await supabase.from("people_share_links").select("token").eq("owner_id", userId).maybeSingle();
  if (!data) {
    const made = await supabase.from("people_share_links").insert({}).select("token").single();
    if (made.error) throw new Error(made.error.message);
    data = made.data;
  }
  return `${await siteOrigin()}/p/${data.token}`;
}

/** Turn the link off; the next share makes a new one */
export async function resetFamilyLink() {
  const { supabase, userId } = await db();
  await supabase.from("people_share_links").delete().eq("owner_id", userId);
  revalidatePath("/people/family");
}
