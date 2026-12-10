import Link from "next/link";
import { Bar, Steps, StatusPill } from "@/components/bits";
import { PlusIcon } from "@/components/icons";
import { addOccasion, setOnOccasion } from "@/app/actions";
import { hasGuestList, loadAppData, peopleOn, pickOccasion, skipLabel } from "@/lib/data";
import { money } from "@/lib/money";
import { daysLabel, formatDate, giftInOccasion } from "@/lib/occasions";
import { stepOf } from "@/lib/status";
import type { Gift } from "@/lib/types";

export default async function OccasionsPage({ searchParams }: PageProps<"/occasions">) {
  const data = await loadAppData();
  const sp = await searchParams;
  const occ = pickOccasion(data, sp.o);
  const q = `?o=${encodeURIComponent(occ.key)}`;

  const progress = (gifts: Gift[]) => {
    const live = gifts.filter((g) => g.status !== "idea");
    if (!gifts.length) return 0;
    return (live.reduce((s, g) => s + stepOf(g.status) - 1, 0) / (Math.max(live.length, 1) * 4)) * 100 * (live.length ? 1 : 0);
  };

  type Row = { key: string; who: string; href: string; gifts: Gift[] };
  const rows: Row[] = [];
  if (occ.kind === "game") {
    const g = data.games.find((x) => x.id === occ.gameId);
    if (g) rows.push({ key: g.id, who: g.drawn_name ? `${g.name}: ${g.drawn_name}` : g.name, href: `/games/${g.id}`, gifts: data.gifts.filter((x) => x.game_id === g.id) });
  } else {
    const people = peopleOn(data, occ);
    for (const r of people)
      rows.push({ key: r.id, who: r.name, href: `/people/${r.id}${q}`, gifts: data.gifts.filter((x) => x.recipient_id === r.id && giftInOccasion(x, occ)) });
    if (occ.kind === "christmas")
      for (const g of data.games.filter((x) => !x.event_date || x.event_date <= occ.date))
        rows.push({ key: g.id, who: g.drawn_name ? `${g.name}: ${g.drawn_name}` : g.name, href: `/games/${g.id}`, gifts: data.gifts.filter((x) => x.game_id === g.id) });
  }

  return (
    <main className="-mb-6 flex-1 bg-forest pb-6">
      <header className="flex items-center justify-between px-5 pb-2 pt-6">
        <h1 className="display text-[44px] text-lime">Coming up</h1>
        <a href="#add-occasion" aria-label="Add an occasion" className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-2 text-white">
          <PlusIcon size={20} />
        </a>
      </header>
      <ul className="flex snap-x gap-2.5 overflow-x-auto px-5 pb-5 pt-3" aria-label="Upcoming occasions">
        {data.occasions.map((o) => {
          const active = o.key === occ.key;
          const g = data.gifts.filter((x) => giftInOccasion(x, o) && x.status !== "idea");
          return (
            <li key={o.key} className="snap-start">
              <Link
                href={`/occasions?o=${encodeURIComponent(o.key)}`}
                aria-current={active ? "true" : undefined}
                className={`flex h-full w-40 flex-col gap-1 rounded-[24px] p-4 ${active ? "bg-lime text-ink" : "bg-forest-2 text-white"}`}
              >
                <span className={`text-xs font-semibold uppercase ${active ? "text-forest" : "text-lime-mid"}`}>
                  {formatDate(o.date)} · {daysLabel(o.daysAway)}
                </span>
                <span className="text-lg font-black leading-tight">{o.label}</span>
                <span className={`text-xs ${active ? "text-forest" : "text-lime-mid"}`}>{g.length} bought</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <section className="min-h-[60dvh] rounded-t-[24px] bg-sage px-4 pb-6 pt-5">
        <div className="px-1">
          <h2 className="text-2xl font-semibold tracking-tight">{occ.label} checklist</h2>
          <p className="text-xs text-body">Idea · Bought · Arrived · Wrapped · Under the tree</p>
          {hasGuestList(occ) && (
            <Link href={`/occasions/people${q}&back=${encodeURIComponent(`/occasions${q}`)}`} className="btn btn-sm mt-2 bg-white">
              Add or remove people
            </Link>
          )}
          {skipLabel(occ) && occ.recipientId && (
            <form action={setOnOccasion} className="mt-2">
              <input type="hidden" name="recipient_id" value={occ.recipientId} />
              <input type="hidden" name="label" value={skipLabel(occ)!} />
              <input type="hidden" name="included" value="0" />
              <input type="hidden" name="back" value="/occasions" />
              <button className="btn btn-sm bg-white">Not getting a gift? Skip this {occ.kind}</button>
            </form>
          )}
        </div>
        <ul className="mt-3 flex flex-col gap-2">
          {rows.length === 0 && (
            <li className="card p-5 text-sm text-body">
              Nobody on this one yet. <Link href="/people/new" className="font-semibold text-forest underline">Add a person</Link>
            </li>
          )}
          {rows.map((r) => {
            const lead = [...r.gifts].sort((a, b) => stepOf(b.status) - stepOf(a.status))[0];
            const bought = r.gifts.filter((g) => g.status !== "idea");
            return (
              <li key={r.key}>
                <Link href={r.href} className="card flex flex-col gap-1.5 px-4 py-3 hover:ring-2 hover:ring-lime">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{r.who}</span>
                    {lead ? <StatusPill status={lead.status} /> : <span className="text-xs text-body">No ideas yet</span>}
                  </div>
                  <span className="truncate text-sm text-body">
                    {bought.length
                      ? `${bought.map((g) => g.title).join(", ")} · ${money(bought.reduce((s, g) => s + (g.price ?? 0), 0))}`
                      : r.gifts.length
                        ? `${r.gifts.length} idea${r.gifts.length === 1 ? "" : "s"}, nothing bought yet`
                        : "Start with an idea"}
                  </span>
                  {bought.length > 1 ? <Bar pct={progress(r.gifts)} /> : <Steps status={lead?.status ?? "idea"} />}
                </Link>
              </li>
            );
          })}
        </ul>

        {data.skipped.length > 0 && (
          <section className="card mt-6 flex flex-col gap-2 p-4" aria-label="Skipped">
            <h2 className="font-semibold">Skipped</h2>
            <p className="-mt-1 text-xs text-body">Birthdays and anniversaries you’re not buying for. Bring one back any time.</p>
            <ul className="flex flex-col gap-2">
              {data.skipped.map((o) => (
                <li key={o.key} className="flex items-center justify-between gap-2 rounded-2xl bg-sage px-3 py-2 text-sm">
                  <span className="text-body">
                    {o.label} · {formatDate(o.date)}
                  </span>
                  <form action={setOnOccasion}>
                    <input type="hidden" name="recipient_id" value={o.recipientId} />
                    <input type="hidden" name="label" value={skipLabel(o)!} />
                    <input type="hidden" name="included" value="1" />
                    <input type="hidden" name="back" value={`/occasions?o=${encodeURIComponent(o.key)}`} />
                    <button className="btn btn-sm btn-primary">Bring back</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        <form id="add-occasion" action={addOccasion} className="card mt-6 flex flex-col gap-3 p-4">
          <h2 className="font-semibold">Add an occasion</h2>
          <p className="-mt-2 text-xs text-body">Birthdays and anniversaries come from each person’s details. Add holidays or parties here.</p>
          <label className="label" htmlFor="oname">Name</label>
          <input id="oname" name="name" className="field" placeholder="Valentine’s Day" required maxLength={80} />
          <label className="label" htmlFor="odate">Date</label>
          <input id="odate" name="occasion_date" type="date" className="field" required />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="repeats" defaultChecked className="h-5 w-5 accent-[#163300]" /> Every year
          </label>
          <button className="btn btn-primary">Add occasion</button>
        </form>
      </section>
    </main>
  );
}
