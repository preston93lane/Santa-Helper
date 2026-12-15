import { Submit } from "@/components/Submit";
import Link from "next/link";
import { PageHeader, Fold } from "@/components/bits";
import { addMyWish, newMyListLink, removeFollower, removeMyWish, savePublishing, updateMyWish } from "@/app/mylist-actions";
import { money } from "@/lib/money";
import { siteOf, type MyWish } from "@/lib/mylist";
import { createClient, currentUserId } from "@/lib/supabase/server";
import { ShareMyList } from "./ShareMyList";
import { InviteToApp } from "@/components/InviteToApp";

export default async function MyListPage({ searchParams }: PageProps<"/me">) {
  const { edit } = await searchParams;
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  const [{ data, error }, { data: share }, { data: me, error: pubError }, { data: seers }, { data: followers }] = await Promise.all([
    supabase.from("my_wishes").select("*").order("created_at"),
    supabase.from("my_wish_shares").select("token").maybeSingle(),
    supabase.from("profiles").select("phone, list_published").eq("id", userId ?? "").maybeSingle(),
    supabase.rpc("who_has_my_number"),
    supabase.rpc("who_has_my_list"),
  ]);
  const keeping = Array.isArray(followers) ? (followers as { id: string; name: string }[]) : [];
  const published = Boolean(me?.list_published);
  const who = Array.isArray(seers) ? (seers as string[]) : [];
  const items = ((data ?? []) as MyWish[]).map((w) => ({
    ...w,
    price: w.price == null ? null : Number(w.price),
  }));
  const editing = items.find((w) => w.id === edit);

  return (
    <main>
      <PageHeader title="My wish list" />
      <p className="-mt-1 px-4 pb-3 text-sm text-body">
        Keep track of what you’d like. When someone asks, send it in one tap, or fill in their wish-list link from here.
      </p>

      {error && (
        <p role="alert" className="card mx-4 mb-3 p-4 text-sm text-danger">
          Your wish list isn’t set up yet. It needs a quick database update first.
        </p>
      )}

      <section className="card mx-4 flex flex-col gap-3 p-4">
        <ShareMyList items={items} />
        <p className="-mt-1 text-xs text-body">
          Sends every item with its link and price, plus a page that stays up to date as you add things. Anyone can open it, no app needed. People on Santa Helper can keep it in their app.
        </p>
        <InviteToApp className="btn btn-outline w-full" />
        <p className="-mt-1 text-xs text-body">Opens Messages with an invite to make a free account. When they sign up, your wish list goes into their app in one tap.</p>
      </section>

      {keeping.length > 0 && (
        <Fold title="Your list is in their Santa Helper" count={keeping.length} open={false} className="mx-4 mt-4">
          <ul className="flex flex-col gap-2 px-2.5 pb-3">
            {keeping.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 rounded-2xl bg-sage px-3 py-2 text-sm">
                <span className="font-semibold">{f.name}</span>
                <form action={removeFollower}>
                  <input type="hidden" name="id" value={f.id} />
                  <Submit className="btn btn-sm bg-glass">Remove</Submit>
                </form>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-3 text-xs text-body">They see what’s on your list as you add things. They never see who else is buying.</p>
        </Fold>
      )}

      {!pubError && (
        <form action={savePublishing} className="card mx-4 mt-3 flex flex-col gap-3 p-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="list_published" defaultChecked={published} className="mt-0.5 h-5 w-5 accent-[#94dcae]" />
            <span>
              <span className="block font-semibold">Show my list to people who have my number</span>
              <span className="block text-sm text-body">
                Anyone using Santa Helper who has your phone number on one of their people sees this list there, and can add things to their ideas. They never see who else is buying.
              </span>
            </span>
          </label>
          <label className="label" htmlFor="my-phone">
            My phone number
          </label>
          <div className="flex gap-2">
            <input id="my-phone" name="phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 123-4567" defaultValue={me?.phone ?? ""} maxLength={30} />
            <Submit className="btn btn-secondary">Save</Submit>
          </div>
          {me?.phone ? (
            <p className="text-sm text-body">
              {who.length ? (
                <>
                  {published ? "Can see your list now: " : "Have your number, and would see it: "}
                  <span className="font-semibold text-ink">{who.join(", ")}</span>
                </>
              ) : (
                "Nobody on Santa Helper has your number in their people yet."
              )}
            </p>
          ) : (
            <p className="text-xs text-body">Add your number to turn this on.</p>
          )}
        </form>
      )}

      <form action={editing ? updateMyWish : addMyWish} key={editing?.id ?? "new"} className="card mx-4 mt-3 flex flex-col gap-3 p-4">
        <h2 className="font-semibold">{editing ? "Edit" : "Add something you want"}</h2>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <label className="label" htmlFor="mw-title">
          What is it?
        </label>
        <input id="mw-title" name="title" className="field" maxLength={200} placeholder="Blue wool scarf" defaultValue={editing?.title} />
        <label className="label" htmlFor="mw-url">
          Link <span className="font-normal text-body">(optional)</span>
        </label>
        <input id="mw-url" name="url" className="field" inputMode="url" placeholder="https://" defaultValue={editing?.url ?? ""} />
        <div className="flex gap-2">
          <div className="flex w-20 flex-col gap-1.5">
            <label className="label" htmlFor="mw-qty">
              How many
            </label>
            <input id="mw-qty" name="quantity" type="number" min={1} max={99} className="field" inputMode="numeric" defaultValue={editing?.quantity ?? 1} />
          </div>
          <div className="flex w-24 flex-col gap-1.5">
            <label className="label" htmlFor="mw-price">
              Price
            </label>
            <input id="mw-price" name="price" className="field" inputMode="decimal" placeholder="$40" defaultValue={editing?.price ?? ""} />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label className="label" htmlFor="mw-notes">
              Details
            </label>
            <input id="mw-notes" name="notes" className="field" maxLength={1000} placeholder="Size M, navy" defaultValue={editing?.notes ?? ""} />
          </div>
        </div>
        <div className="flex gap-2">
          <Submit className="btn btn-primary flex-1">{editing ? "Save" : "Add to my list"}</Submit>
          {editing && (
            <Link href="/me" className="btn btn-secondary">
              Cancel
            </Link>
          )}
        </div>
      </form>

      <Link href="/me/import" className="mx-5 mt-3 block text-sm font-semibold text-accent underline">
        Import a whole list (Amazon wish list, pasted list, CSV)
      </Link>

      <Fold title="On my list" count={items.length} dot="#efcd68" className="mx-4 mt-4">
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((w) => (
              <li key={w.id} className="flex items-center gap-2 px-4 py-2.5">
                <Link href={`/me?edit=${w.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{w.title}</p>
                  <p className="truncate text-xs text-body">
                    {[(w.quantity ?? 1) > 1 ? `Want ${w.quantity}` : null, w.price != null ? money(w.price) : null, siteOf(w.url), w.notes].filter(Boolean).join(" · ") || "Tap to add a link or details"}
                  </p>
                </Link>
                <form action={removeMyWish}>
                  <input type="hidden" name="id" value={w.id} />
                  <Submit className="btn btn-sm btn-secondary" aria-label={`Remove ${w.title}`}>
                    Remove
                  </Submit>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-3 text-sm text-body">Nothing yet. Add the first thing you’d like.</p>
        )}
      </Fold>

      {share && (
        <form action={newMyListLink} className="mx-4 mt-3 flex items-center justify-between gap-2 px-1 text-xs text-body">
          <span>Shared a link you want to turn off?</span>
          <Submit className="font-semibold text-accent underline">Make a new link</Submit>
        </form>
      )}
    </main>
  );
}
