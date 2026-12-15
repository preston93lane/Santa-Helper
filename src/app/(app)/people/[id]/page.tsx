import { Submit } from "@/components/Submit";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddGiftForm } from "@/components/AddGiftForm";
import { Avatar, Bar, Fold, PageHeader } from "@/components/bits";
import { GiftRow } from "@/components/GiftRow";
import { ForwardList } from "@/components/ForwardList";
import { InviteButton } from "@/components/InviteButton";
import { TextButton } from "@/components/TextButton";
import { unfollowList } from "@/app/mylist-actions";
import { addFromTheirList, removeCoPlanner, saveRecipientBudget, setDoneShopping, setOnOccasion } from "@/app/actions";
import { hasGuestList, isDone, isOn, loadAppData, skipLabel, spentBy } from "@/lib/data";
import { money } from "@/lib/money";
import { formatDate, giftInOccasion } from "@/lib/occasions";
import { alreadyPlanned, siteOf, withoutRepeats, type PublishedList } from "@/lib/mylist";
import { createClient } from "@/lib/supabase/server";

export default async function PersonPage({ params, searchParams }: PageProps<"/people/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const [data, published] = await Promise.all([loadAppData(), publishedListsFor(id)]);
  const r = data.recipients.find((x) => x.id === id);
  if (!r) notFound();

  // Christmas and custom occasions you can add them to, plus their own birthday/anniversary (on unless skipped)
  const ownDays = (o: (typeof data.occasions)[number]) => skipLabel(o) != null && o.recipientId === r.id;
  const listOccasions = [
    ...data.occasions.filter((o) => hasGuestList(o) || ownDays(o)).map((o) => ({ o, on: ownDays(o) || isOn(data, r.id, o) })),
    ...data.skipped.filter(ownDays).map((o) => ({ o, on: false })),
  ].sort((a, b) => a.o.date.localeCompare(b.o.date));
  const onOccasions = data.occasions.filter((o) => isOn(data, r.id, o));
  // occasions this person is on, plus the one you came from so its gifts still show
  const personOccasions = data.occasions.filter((o) => onOccasions.includes(o) || o.key === sp.o || (o.kind === "christmas" && !onOccasions.length));
  const occ = personOccasions.find((o) => o.key === sp.o) ?? personOccasions[0];
  const q = `?o=${encodeURIComponent(occ.key)}`;
  const back = `/people/${r.id}${q}`;
  const all = data.gifts.filter((g) => g.recipient_id === r.id);
  const inOcc = all.filter((g) => giftInOccasion(g, occ));
  const finished = isDone(data, r.id, occ);
  const doneBy = finished ? data.done[`${r.id}|${occ.key}`].by : null;
  const noLonger = inOcc.filter((g) => g.status === "idea" && g.added_by_recipient && g.wish_answer === "no");
  const theirs = inOcc.filter((g) => g.status === "idea" && g.added_by_recipient && g.wish_answer !== "no");
  const ideas = inOcc.filter((g) => g.status === "idea" && !g.added_by_recipient);
  const bought = inOcc.filter((g) => g.status !== "idea");
  // where leftover ideas go next: the next occasion this person is on
  const next = data.occasions.find((o) => o.date > occ.date && isOn(data, r.id, o));
  const elsewhere = all.filter((g) => !giftInOccasion(g, occ));
  const owner = r.owner_id === data.userId;
  const others = data.members.filter((m) => m.recipient_id === r.id && m.user_id !== data.userId);
  const max = data.recipientBudgets[`${r.id}|${occ.key}`];
  const mine = spentBy(inOcc, data.userId);
  const ctx = { userId: data.userId, names: data.names, gifts: data.gifts, shared: others.length > 0 };
  // their own list first, then what was passed on; a list you added stays even while it's empty
  const lists = withoutRepeats(published).filter((l) => l.items.length || l.via !== "phone");
  const canForward = lists.some((l) => l.items.length) || all.some((g) => g.added_by_recipient && g.status === "idea");

  return (
    <main>
      <PageHeader
        title={r.name}
        back={`/${q}`}
        action={
          <Link href={`/people/${r.id}/edit`} className="btn btn-secondary btn-sm">
            Edit
          </Link>
        }
      />

      {sp.added && (
        <p role="status" className="mx-4 mb-3 rounded-2xl bg-lime-pale px-4 py-3 text-sm font-semibold text-accent">
          Added. {r.name}’s list shows below and stays up to date.
        </p>
      )}

      <section className="card mx-4 flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <Avatar name={r.name} color={r.color} photo={r.photo} size={52} />
          <div className="min-w-0 flex-1 text-sm text-body">
            {[r.birthday && `Birthday ${formatDate(r.birthday)}`, r.anniversary && `Anniversary ${formatDate(r.anniversary)}`].filter(Boolean).join(" · ") ||
              "Add a birthday to plan ahead"}
            <nav aria-label="Occasion" className="mt-2 flex flex-wrap gap-1.5">
              {personOccasions.slice(0, 4).map((o) => (
                <Link
                  key={o.key}
                  href={`/people/${r.id}?o=${encodeURIComponent(o.key)}`}
                  aria-current={o.key === occ.key ? "true" : undefined}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${o.key === occ.key ? "bg-lime text-night" : "bg-glass text-ink"}`}
                >
                  {o.label.replace(`${r.name}’s `, "").replace(/^./, (c) => c.toUpperCase())}
                </Link>
              ))}
            </nav>
          </div>
        </div>
        <TextButton recipientId={r.id} name={r.name} phone={r.phone} fromName={data.profile.display_name} variant="full" />
        <p className="-mt-1 text-xs text-body">They get a private link to add links or notes. No sign-in needed, and they never see what you’ve bought.</p>
      </section>

      <Fold title={`Occasions for ${r.name}`} count={listOccasions.filter((x) => x.on).length} open={false} className="mx-4 mt-4">
        <ul className="flex flex-col gap-2 px-2.5">
          {listOccasions.map(({ o, on }) => {
            const own = ownDays(o);
            return (
              <li key={o.key} className="flex items-center justify-between gap-2 rounded-2xl bg-sage px-3 py-2 text-sm">
                <span className={on ? "font-semibold" : "text-body"}>
                  {o.label} · {formatDate(o.date)}
                </span>
                <form action={setOnOccasion}>
                  <input type="hidden" name="recipient_id" value={r.id} />
                  <input type="hidden" name="label" value={skipLabel(o) ?? o.label} />
                  <input type="hidden" name="included" value={on ? "0" : "1"} />
                  <input type="hidden" name="back" value={back} />
                  <Submit className={`btn btn-sm ${on ? "bg-glass" : "btn-primary"}`}>{on ? (own ? "Skip" : "Remove") : own ? "Bring back" : "Add"}</Submit>
                </form>
              </li>
            );
          })}
        </ul>
        {(r.birthday || r.anniversary) && (
          <p className="px-4 pt-2 text-xs text-body">
            Skip their birthday or anniversary if you’re not getting a gift. It stays off your occasions until you bring it back.
          </p>
        )}
        <div className="pb-3" />
      </Fold>

      {data.profile.budget_enabled && (
        <form action={saveRecipientBudget} className="card mx-4 mt-3 flex flex-col gap-2 p-4">
          <input type="hidden" name="recipient_id" value={r.id} />
          <input type="hidden" name="occasion" value={occ.key} />
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">{occ.label} budget</span>
            <span className="text-body">{max != null ? `${money(mine)} of ${money(max)}` : `${money(mine)} spent`}</span>
          </div>
          {max != null && <Bar pct={(mine / Math.max(max, 1)) * 100} fill={mine > max ? "bg-delivery" : "bg-accent"} h="h-2" />}
          <div className="flex gap-2">
            <label htmlFor="max" className="sr-only">
              Max to spend on {r.name}
            </label>
            <input id="max" name="max" className="field" inputMode="decimal" placeholder="Max to spend, e.g. $150" defaultValue={max ?? ""} />
            <Submit className="btn btn-secondary">Save</Submit>
          </div>
        </form>
      )}

      {lists.map((l) => {
        const fresh = l.items.filter((w) => !alreadyPlanned(w, all));
        return (
          <Fold key={l.key} title={l.via === "forward" ? `${l.name}’s wish list (passed on)` : `${l.name}’s own list`} count={l.items.length} dot="#8cc8f0" open={fresh.length > 0} className="mx-4 mt-4">
            <p className="px-4 pb-2 text-xs text-body">
              {l.via === "phone"
                ? `${l.name} published this from their phone number.`
                : l.via === "link"
                  ? `${l.name} sent you this list. It stays up to date as they add things.`
                  : "Someone passed this on to you. It stays up to date as things are added."}{" "}
              Add what you might get to your ideas, so you can mark it bought. They never see that.
            </p>
            {!l.items.length && <p className="px-4 pb-3 text-sm text-body">Nothing on it right now. New things show up here.</p>}
            <ul className="divide-y divide-line">
              {l.items.map((w) => {
                const planned = !fresh.includes(w);
                return (
                  <li key={w.id} className="flex items-center gap-2 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {w.url ? (
                          <a href={w.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            {w.title}
                          </a>
                        ) : (
                          w.title
                        )}
                      </p>
                      <p className="truncate text-xs text-body">{[(w.quantity ?? 1) > 1 ? `Wants ${w.quantity}` : null, w.price != null ? money(Number(w.price)) : null, siteOf(w.url), w.notes].filter(Boolean).join(" · ")}</p>
                    </div>
                    {planned ? (
                      <span className="text-xs font-semibold text-body">In your list</span>
                    ) : (
                      <form action={addFromTheirList}>
                        <input type="hidden" name="recipient_id" value={r.id} />
                        <input type="hidden" name="item" value={w.id} />
                        <input type="hidden" name="back" value={back} />
                        <Submit className="btn btn-sm btn-secondary">Add</Submit>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
            {fresh.length > 1 && (
              <form action={addFromTheirList} className="px-4 pb-3 pt-1">
                <input type="hidden" name="recipient_id" value={r.id} />
                <input type="hidden" name="back" value={back} />
                {fresh.map((w) => (
                  <input key={w.id} type="hidden" name="item" value={w.id} />
                ))}
                <Submit className="btn btn-secondary btn-sm w-full">Add all {fresh.length}</Submit>
              </form>
            )}
            {l.via !== "phone" && (
              <form action={unfollowList} className="px-4 pb-3 text-right">
                <input type="hidden" name="recipient_id" value={r.id} />
                <input type="hidden" name="key" value={l.key} />
                <Submit className="text-xs font-semibold text-body underline">Take this list off {r.name}</Submit>
              </form>
            )}
          </Fold>
        );
      })}

      <AddGiftForm recipientId={r.id} occasions={personOccasions} current={occ} />
      <Link href={`/people/${r.id}/import-list`} className="mx-5 mt-2 block text-sm font-semibold text-accent underline">
        Import a whole list (Amazon wish list, pasted list, CSV)
      </Link>

      {finished ? (
        <section className="card mx-4 mt-3 flex items-center gap-3 p-4">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tree-bg text-lg text-tree">✓</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Done shopping for {occ.label}</p>
            <p className="text-xs text-body">
              {doneBy && doneBy !== data.userId ? `${data.names[doneBy] ?? "Someone"} marked this. ` : ""}
              {ideas.length + theirs.length
                ? `${ideas.length + theirs.length} leftover idea${ideas.length + theirs.length === 1 ? "" : "s"} wait${ideas.length + theirs.length === 1 ? "s" : ""} on ${r.name}’s running list${next ? ` for ${next.label}` : ""}.`
                : "Any new ideas go on their running list for next time."}
            </p>
          </div>
          <form action={setDoneShopping}>
            <input type="hidden" name="recipient_id" value={r.id} />
            <input type="hidden" name="occasion" value={occ.key} />
            <input type="hidden" name="done" value="0" />
            <input type="hidden" name="back" value={back} />
            <Submit className="btn btn-sm bg-glass">Not done</Submit>
          </form>
        </section>
      ) : (
        occ.kind !== "game" && (
          <form action={setDoneShopping} className="mx-4 mt-3 flex flex-col gap-1.5">
            <input type="hidden" name="recipient_id" value={r.id} />
            <input type="hidden" name="occasion" value={occ.key} />
            <input type="hidden" name="done" value="1" />
            <input type="hidden" name="back" value={back} />
            <Submit className="btn btn-secondary w-full">✓ Done shopping for {r.name}</Submit>
            {ideas.length + theirs.length > 0 && (
              <p className="px-1 text-xs text-body">
                Leftover ideas aren’t lost. They move to {r.name}’s running idea list{next ? ` and come up again for ${next.label}` : " for next time"}.
              </p>
            )}
          </form>
        )
      )}

      {[
        {
          title: finished ? `${r.name}’s wish list, for next time` : `${r.name}’s wish list`,
          dot: "#ff9fa7",
          items: theirs,
          empty: `Nothing yet. Text ${r.name} the link and what they add shows up here.`,
          open: !finished && theirs.length > 0,
        },
        {
          title: finished ? "Running ideas, for next time" : "Your ideas",
          dot: "#efcd68",
          items: ideas,
          empty: "Jot down ideas as they come to you.",
          open: !finished && ideas.length > 0,
        },
        {
          title: `Bought for ${occ.label}`,
          dot: "#94dcae",
          items: bought,
          empty: "Nothing bought yet.",
          open: bought.length > 0,
        },
        ...(noLonger.length
          ? [
              {
                title: `${r.name} doesn’t need these anymore`,
                dot: "#6b7a72",
                items: noLonger,
                empty: "",
                open: false,
              },
            ]
          : []),
      ].map((sec) => (
        <Fold key={sec.title} title={sec.title} count={sec.items.length} dot={sec.dot} open={sec.open} className="mx-4 mt-4">
          {sec.items.length ? (
            <ul className="divide-y divide-line">
              {sec.items.map((g) => (
                <GiftRow key={g.id} gift={g} occasionKey={occ.key} back={back} recipientName={r.name} showStatus={sec.items === bought} ctx={ctx} />
              ))}
            </ul>
          ) : (
            <p className="px-4 pb-3 text-sm text-body">{sec.empty}</p>
          )}
        </Fold>
      ))}

      {elsewhere.length > 0 && (
        <p className="mx-5 mt-3 text-sm text-body">
          {elsewhere.length} more gift{elsewhere.length === 1 ? "" : "s"} for other occasions. Switch occasion above to see them.
        </p>
      )}

      <Fold title="Plan together" count={others.length || undefined} open={others.length > 0} className="mx-4 mt-4">
        <div className="flex flex-col gap-3 px-4 pb-4">
          <p className="text-sm text-body">
            Share {r.name} with someone, like a partner planning for the kids. You’ll both see and edit {r.name}’s gifts. Your other people stay private.
          </p>
          {others.length > 0 && (
            <ul className="flex flex-col gap-2">
              {others.map((m) => (
                <li key={m.user_id} className="flex items-center justify-between gap-2 rounded-2xl bg-sage px-3 py-2 text-sm">
                  <span className="font-semibold">{data.names[m.user_id] ?? "Someone"}</span>
                  {owner && (
                    <form action={removeCoPlanner}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <Submit className="btn btn-sm bg-glass">Remove</Submit>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <InviteButton recipientId={r.id} name={r.name} />
        </div>
      </Fold>

      {canForward && (
        <section className="card mx-4 mt-4 flex flex-col gap-2 p-4">
          <ForwardList recipientId={r.id} name={r.name} />
          <p className="text-xs text-body">
            Sends what {r.name} wants, without anything you’ve bought. They can keep it in their Santa Helper, where it stays up to date.
          </p>
        </section>
      )}
    </main>
  );
}

/** The lists published by whoever has this person's phone number (empty until that's set up) */
async function publishedListsFor(recipientId: string): Promise<PublishedList[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("published_lists_for", { p_recipient: recipientId });
  return error || !Array.isArray(data) ? [] : (data as PublishedList[]);
}
