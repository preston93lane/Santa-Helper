import { Submit } from "@/components/Submit";
import type { Metadata } from "next";
import Link from "next/link";
import { followList } from "@/app/mylist-actions";
import { money } from "@/lib/money";
import { siteOf, type SharedList } from "@/lib/mylist";
import { createClient, currentUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Wish list", robots: { index: false, follow: false } };

export default async function SharedListPage({ params, searchParams }: PageProps<"/w/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data }, userId] = await Promise.all([supabase.rpc("my_list_for_token", { p_token: token }), currentUserId(supabase)]);
  const list = data as SharedList | null;

  if (!list)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it for a new one.</p>
      </main>
    );

  const first = list.name.trim().split(/\s+/)[0] || list.name;
  const forward = list.kind === "forward";
  const { data: people } = userId ? await supabase.from("recipients").select("id, name").order("name") : { data: null };
  const match = people?.find((p) => p.name.trim().split(/\s+/)[0].toLowerCase() === first.toLowerCase());

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">{first}’s wish list</h1>
        <p className="mt-2 text-sm leading-relaxed text-body">
          {forward ? `${list.from ?? "Someone"} passed this on to you. ` : `Ideas straight from ${first}. `}Tap any link to see it.
        </p>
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

      {sp.error && (
        <p role="alert" className="card p-4 text-sm font-semibold text-danger">
          {String(sp.error)}
        </p>
      )}

      {!userId ? (
        <section className="card flex flex-col gap-2 p-5">
          <h2 className="text-lg font-semibold">Keep this list in Santa Helper</h2>
          <p className="text-sm text-body">
            Santa Helper keeps gift lists and ideas for everyone you shop for. Make a free account, then add {first}’s list to your app in one tap. It stays up to date.
          </p>
          <Link href={`/login?next=${encodeURIComponent(`/w/${token}`)}`} className="btn btn-primary mt-1">
            Make a free account
          </Link>
          <Link href={`/login?next=${encodeURIComponent(`/w/${token}`)}`} className="text-center text-sm font-semibold text-accent underline">
            I already have one
          </Link>
        </section>
      ) : list.mine ? (
        <section className="card p-5 text-sm text-body">
          {forward ? `This is the link for ${list.name}’s list. Anyone you send it to can keep it in their Santa Helper.` : "This is your own list. Anyone you send this link to can keep it in their Santa Helper."}
          <Link href="/" className="btn btn-secondary btn-sm mt-3 w-full">
            Open Santa Helper
          </Link>
        </section>
      ) : (
        <form action={followList} className="card flex flex-col gap-2 p-4">
          <input type="hidden" name="token" value={token} />
          <h2 className="text-lg font-semibold">Add to my Santa Helper</h2>
          <p className="text-sm text-body">
            {first}’s list shows on their page in your app and stays up to date. Add what you’ll get to your ideas and mark it bought. {first} never sees that.
          </p>
          <label className="label mt-1" htmlFor="who">
            Show it on
          </label>
          <select id="who" name="recipient_id" className="field" defaultValue={match?.id ?? "new"}>
            <option value="new">New person: {list.name}</option>
            {(people ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input type="hidden" name="name" value={list.name} />
          <Submit className="btn btn-primary mt-1">Add to my Santa Helper</Submit>
        </form>
      )}
    </main>
  );
}
