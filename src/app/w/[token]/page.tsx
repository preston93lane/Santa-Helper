import { Submit } from "@/components/Submit";
import type { Metadata } from "next";
import Link from "next/link";
import { saveSharedList } from "@/app/mylist-actions";
import { money } from "@/lib/money";
import { siteOf, type MyWish } from "@/lib/mylist";
import { createClient, currentUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Wish list", robots: { index: false, follow: false } };

type Shared = { name: string; items: MyWish[] };

export default async function SharedListPage({ params }: PageProps<"/w/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data }, userId] = await Promise.all([supabase.rpc("my_list_for_token", { p_token: token }), currentUserId(supabase)]);
  const list = data as Shared | null;

  if (!list)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it for a new one.</p>
      </main>
    );

  const first = list.name.trim().split(/\s+/)[0] || list.name;
  const { data: people } = userId ? await supabase.from("recipients").select("id, name").order("name") : { data: null };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">{first}’s wish list</h1>
        <p className="mt-2 text-sm leading-relaxed text-body">Ideas straight from {first}. Tap any link to see it.</p>
      </section>

      <ul className="flex flex-col gap-2">
        {list.items.length === 0 && <li className="card p-4 text-sm text-body">Nothing on it yet.</li>}
        {list.items.map((w) => {
          const body = (
            <>
              <p className="text-[15px] font-semibold">{w.title}</p>
              <p className="text-xs text-body">{[(w.quantity ?? 1) > 1 ? `Wants ${w.quantity}` : null, w.price != null ? money(Number(w.price)) : null, siteOf(w.url), w.notes].filter(Boolean).join(" · ")}</p>
            </>
          );
          return (
            <li key={w.id}>
              {w.url ? (
                <a href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="card block rounded-[20px] px-4 py-3 hover:ring-2 hover:ring-lime">
                  {body}
                </a>
              ) : (
                <div className="card rounded-[20px] px-4 py-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      {people && people.length > 0 ? (
        <form action={saveSharedList} className="card flex flex-col gap-2 p-4">
          <input type="hidden" name="token" value={token} />
          <label className="font-semibold" htmlFor="who">
            Save these to someone’s ideas
          </label>
          <select id="who" name="recipient_id" className="field" defaultValue={people.find((p) => p.name.toLowerCase().startsWith(first.toLowerCase()))?.id}>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Submit className="btn btn-primary">Save to their list</Submit>
        </form>
      ) : (
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Want lists of your own?</h2>
          <p className="mt-1 text-sm text-body">
            {first} uses Santa Helper to keep track of gift ideas. Make a free account to save this list and plan your own shopping.
          </p>
          <Link href={`/login?next=${encodeURIComponent(`/w/${token}`)}`} className="btn btn-secondary btn-sm mt-3">
            Make a free account
          </Link>
        </section>
      )}
    </main>
  );
}
