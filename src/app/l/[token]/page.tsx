import type { Metadata } from "next";
import Link from "next/link";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { FillFromMyList } from "./FillFromMyList";
import { WishForm } from "./WishForm";
import { ListImporter } from "@/components/ListImporter";

export const metadata: Metadata = { title: "Your wish list", robots: { index: false, follow: false } };

type WishList = {
  name: string;
  from: string;
  items: { id: string; title: string; url: string | null; notes: string | null; ask?: boolean; answer?: "still" | "no" | null }[];
};

export default async function WishListPage({ params }: PageProps<"/l/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data }, userId] = await Promise.all([supabase.rpc("wishlist_for_token", { p_token: token }), currentUserId(supabase)]);
  // Signed in? Offer to fill this from your own wish list (0 if that list isn’t set up yet)
  const { count: mine } = userId ? await supabase.from("my_wishes").select("id", { count: "exact", head: true }) : { count: null };
  const list = data as WishList | null;

  if (!list)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it to text you a new one.</p>
      </main>
    );

  const first = list.name.trim().split(/\s+/)[0] || list.name;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">{first}’s wish list</h1>
        <p className="mt-2 text-sm leading-relaxed text-body">
          {list.items.some((it) => it.ask)
            ? `${list.from} is shopping again. Say if you still want what you added before, and add anything new. No account or app needed.`
            : `${list.from} will see what you add. No account or app needed, and you won’t see what’s been bought.`}
        </p>
      </section>
      {userId && mine ? <FillFromMyList token={token} count={mine} /> : null}
      <details className="fold card group p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
          <span>
            <span className="block font-semibold">Have a list already?</span>
            <span className="block text-xs text-body">Bring your Amazon wish list, or paste a list, all at once.</span>
          </span>
          <span className="btn btn-secondary btn-sm group-open:hidden">Import</span>
        </summary>
        <div className="mt-3">
          <ListImporter target={{ kind: "wish", token }} whose="your list" />
        </div>
      </details>
      <WishForm key={list.items.length} token={token} name={first} initial={list.items} />
      {!userId && (
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Want lists of your own?</h2>
          <p className="mt-1 text-sm text-body">
            {list.from} uses Santa Helper to keep track of gift ideas and what’s bought for everyone. Make a free account to try it for your own shopping.
          </p>
          <Link href="/login" className="btn btn-secondary btn-sm mt-3">
            Make a free account
          </Link>
        </section>
      )}
    </main>
  );
}
