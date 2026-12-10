import Link from "next/link";
import { Avatar, Bar } from "@/components/bits";
import { GearIcon, PlusIcon } from "@/components/icons";
import { OccasionPicker } from "@/components/OccasionPicker";
import { TextButton } from "@/components/TextButton";
import { coPlanners, hasGuestList, loadAppData, peopleOn, pickOccasion, spentBy } from "@/lib/data";
import { money } from "@/lib/money";
import { daysLabel, formatDate, giftInOccasion } from "@/lib/occasions";

export default async function PeoplePage({ searchParams }: PageProps<"/">) {
  const data = await loadAppData();
  const { o, imported, imported_ideas } = await searchParams;
  const occ = pickOccasion(data, o);
  const inOcc = data.gifts.filter((g) => giftInOccasion(g, occ));
  const listHref = `/occasions/people?o=${encodeURIComponent(occ.key)}`;
  const people = peopleOn(data, occ);
  const onList = new Set(people.map((r) => r.id));
  const budgetOn = data.profile.budget_enabled;
  const total = data.occasionBudgets[occ.key];
  const spent = spentBy(inOcc, data.userId);
  const count = (s: string) => inOcc.filter((g) => g.status === s && (!g.recipient_id || onList.has(g.recipient_id) || g.occasion_date)).length;
  const weekAgo = data.loadedAt - 7 * 86_400_000;
  const q = `?o=${encodeURIComponent(occ.key)}`;

  return (
    <main>
      <section className="rounded-b-[24px] bg-forest px-5 pb-5 pt-6 text-white">
        <div className="flex items-center justify-between gap-3">
          <OccasionPicker occasions={data.occasions} current={occ.key} />
          <div className="flex items-center gap-1">
            <span className="text-sm font-semibold text-lime-mid">{daysLabel(occ.daysAway)}</span>
            <Link href="/settings" aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-forest-2">
              <GearIcon />
            </Link>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <h1 className="display text-[44px] text-lime">My people</h1>
          <Link href="/people/new" className="btn btn-primary">
            <PlusIcon size={16} /> Add
          </Link>
        </div>
        {budgetOn && (
          <div className="mt-4">
            {total != null ? (
              <>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="font-semibold">{total - spent >= 0 ? `${money(total - spent)} left to spend` : `${money(spent - total)} over budget`}</span>
                  <span className="text-lime-mid">
                    {money(spent)} of {money(total)}
                  </span>
                </div>
                <Bar pct={(spent / Math.max(total, 1)) * 100} track="bg-forest-2" fill={spent > total ? "bg-[#ffc091]" : "bg-lime"} h="h-2.5" />
              </>
            ) : (
              <Link href={`/settings${q}`} className="text-sm font-semibold text-lime underline">
                Set a {occ.label} budget ({money(spent)} spent so far)
              </Link>
            )}
          </div>
        )}
      </section>

      {(imported || imported_ideas) && (
        <p role="status" className="mx-4 mt-4 rounded-2xl bg-lime-pale px-4 py-3 text-sm font-semibold text-forest">
          {imported ? `Added ${imported} ${imported === "1" ? "person" : "people"} from your contacts.` : `Imported ${imported_ideas} gift idea${imported_ideas === "1" ? "" : "s"}.`}
        </p>
      )}
      <div className="grid grid-cols-3 gap-2 px-4 pt-4">
        {[
          { n: count("needs_delivery"), label: "Needs delivery", c: "text-delivery", s: "needs_delivery" },
          { n: count("needs_wrapping"), label: "Needs wrapping", c: "text-wrap", s: "needs_wrapping" },
          { n: count("under_tree"), label: "Under the tree", c: "text-tree", s: "under_tree" },
        ].map((t) => (
          <Link key={t.s} href={`/gifts${q}&s=${t.s}`} className="card rounded-[20px] px-3 py-2.5 hover:ring-2 hover:ring-lime">
            <div className={`text-2xl font-black ${t.c}`}>{t.n}</div>
            <div className="text-xs text-body">{t.label}</div>
          </Link>
        ))}
      </div>

      {hasGuestList(occ) && data.recipients.length > 0 && (
        <div className="flex items-center justify-between px-5 pt-3 text-sm">
          <span className="text-body">
            {people.length} of {data.recipients.length} people on the {occ.label} list
          </span>
          <Link href={listHref} className="font-semibold text-forest underline">
            Add or remove
          </Link>
        </div>
      )}
      <ul className="flex flex-col gap-2 px-4 pt-2">
        {people.length === 0 && data.recipients.length > 0 && hasGuestList(occ) && (
          <li className="card p-6 text-center">
            <p className="text-lg font-semibold">Nobody on the {occ.label} list yet</p>
            <Link href={listHref} className="btn btn-primary mt-4">
              Choose people
            </Link>
          </li>
        )}
        {data.recipients.length === 0 && (
          <li className="card p-6 text-center">
            <p className="text-lg font-semibold">Who are you shopping for?</p>
            <p className="mt-1 text-sm text-body">Add the people on your list. You can text each of them a link to add their own ideas.</p>
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/people/new" className="btn btn-primary">
                <PlusIcon size={16} /> Add your first person
              </Link>
              <Link href="/people/family" className="btn btn-secondary">Let family add themselves</Link>
              <Link href="/people/import" className="btn btn-secondary">Import from contacts</Link>
              <Link href="/people/import-notes" className="btn btn-secondary">Import gift ideas from notes</Link>
            </div>
          </li>
        )}
        {people.map((r) => {
          const gifts = inOcc.filter((g) => g.recipient_id === r.id);
          const bought = gifts.filter((g) => g.status !== "idea").length;
          const max = data.recipientBudgets[`${r.id}|${occ.key}`];
          const mine = spentBy(gifts, data.userId);
          const fresh = gifts.filter((g) => g.added_by_recipient && g.status === "idea" && Date.parse(g.created_at) > weekAgo).length;
          const shared = coPlanners(data, r.id);
          const pct = budgetOn && max ? (mine / max) * 100 : gifts.length ? (bought / gifts.length) * 100 : 0;
          return (
            <li key={r.id} className="card flex items-center gap-3 px-3.5 py-3">
              <Link href={`/people/${r.id}${q}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={r.name} color={r.color} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-base font-semibold">{r.name}</span>
                    <span className="shrink-0 text-xs text-body">
                      {budgetOn && max ? `${money(mine)} / ${money(max)}` : gifts.length ? `${bought} of ${gifts.length} bought` : "No ideas yet"}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <Bar pct={pct} fill={budgetOn && max && mine > max ? "bg-delivery" : "bg-forest"} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                    {budgetOn && max ? (
                      <span className="text-body">{gifts.length ? `${bought} of ${gifts.length} bought` : "No ideas yet"}</span>
                    ) : null}
                    {fresh > 0 && (
                      <span className="rounded-full bg-lime px-2 py-0.5 font-semibold text-ink">
                        {fresh} new from {r.name}
                      </span>
                    )}
                    {shared.length > 0 && (
                      <span className="rounded-full bg-lime-pale px-2 py-0.5 font-semibold text-forest">Shared with {shared.join(", ")}</span>
                    )}
                  </div>
                </div>
              </Link>
              <TextButton recipientId={r.id} name={r.name} phone={r.phone} fromName={data.profile.display_name} />
            </li>
          );
        })}
      </ul>

      <section className="card mx-4 mt-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="eyebrow">Gift games</h2>
          <Link href="/games/new" className="btn btn-secondary btn-sm">
            <PlusIcon size={14} /> Add game
          </Link>
        </div>
        {data.games.length === 0 ? (
          <p className="mt-2 text-sm text-body">Track a Secret Santa or a White Elephant gift here.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {data.games.map((g) => {
              const gift = data.gifts.find((x) => x.game_id === g.id && x.status !== "idea") ?? data.gifts.find((x) => x.game_id === g.id);
              return (
                <li key={g.id}>
                  <Link href={`/games/${g.id}`} className={`block rounded-2xl px-3 py-2.5 ${g.kind === "secret_santa" ? "bg-lime-pale" : "bg-sage"}`}>
                    <span className="block text-sm font-semibold">{g.name}</span>
                    <span className="block text-xs text-body">
                      {[
                        g.kind === "secret_santa" ? "Secret Santa" : "White Elephant",
                        g.drawn_name && `for ${g.drawn_name}`,
                        g.price_limit != null && money(g.price_limit),
                        g.event_date && formatDate(g.event_date),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="mt-1 block text-xs font-semibold text-forest">{gift ? gift.title : "No gift yet"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
