import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { WishForm } from "./WishForm";

export const metadata: Metadata = { title: "Your wish list", robots: { index: false, follow: false } };

type WishList = { name: string; from: string; items: { id: string; title: string; url: string | null; notes: string | null }[] };

export default async function WishListPage({ params }: PageProps<"/l/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("wishlist_for_token", { p_token: token });
  const list = data as WishList | null;

  if (!list)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it to text you a new one.</p>
      </main>
    );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">{list.name}’s wish list</h1>
        <p className="mt-2 text-sm leading-relaxed text-lime-pale">
          {list.from} will see what you add. No account or app needed, and you won’t see what’s been bought.
        </p>
      </section>
      <WishForm token={token} name={list.name} initial={list.items} />
    </main>
  );
}
