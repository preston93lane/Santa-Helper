import Link from "next/link";
import { Fold } from "@/components/bits";
import { GiftRow } from "@/components/GiftRow";
import { boughtByOther } from "@/lib/buyers";
import { isDone, isOn, loadAppData, pickOccasion } from "@/lib/data";
import { money } from "@/lib/money";
import { giftInOccasion } from "@/lib/occasions";
import { STATUS_LABEL, STATUS_ORDER, STATUS_SHORT } from "@/lib/status";
import type { Gift, GiftStatus } from "@/lib/types";

const DOT: Record<GiftStatus, string> = {
  idea: "#a3b5aa",
  needs_delivery: "#f0b46a",
  needs_wrapping: "#8cc8f0",
  under_tree: "#94dcae",
  given: "#efcd68",
};

export default async function GiftsPage({ searchParams }: PageProps<"/gifts">) {
  const data = await loadAppData();
  const sp = await searchParams;
  const occ = pickOccasion(data, sp.o);
  const filter = STATUS_ORDER.includes(sp.s as GiftStatus) ? (sp.s as GiftStatus) : null;
  const inView = data.gifts.filter(
    (g) =>
      (giftInOccasion(g, occ) &&
        (!g.recipient_id || g.occasion_date || isOn(data, g.recipient_id, occ)) &&
        // leftover ideas for people you're done shopping for wait for next time
        !(g.status === "idea" && g.recipient_id && isDone(data, g.recipient_id, occ))) ||
      (g.game_id && g.status !== "given"),
  );
  // gifts someone you plan with bought: listed once as "Bought by others", not in your steps
  const gifts = inView.filter((g) => !boughtByOther(g, data.userId));
  const others = inView.filter((g) => boughtByOther(g, data.userId) && g.status !== "given");
  const who = (g: Gift) => (g.recipient_id ? data.recipients.find((r) => r.id === g.recipient_id)?.name : data.games.find((x) => x.id === g.game_id)?.name);
  const spend = gifts.filter((g) => g.status !== "idea").reduce((s, g) => s + (g.price ?? 0), 0);
  // "Ordered, on the way" is no longer a step you pick; only show it while older gifts still sit there
  const steps = STATUS_ORDER.filter((s) => s !== "given" && (s !== "needs_delivery" || gifts.some((g) => g.status === s)));
  const shared = (g: Gift) => Boolean(g.recipient_id) && data.members.filter((m) => m.recipient_id === g.recipient_id).length > 1;
  const ctx = (g: Gift) => ({ userId: data.userId, names: data.names, gifts: data.gifts, shared: shared(g) });
  const groups = (filter ? [filter] : steps).map((s) => ({
    s,
    items: gifts.filter((g) => g.status === s),
  }));
  const q = (s?: string) => `/gifts?o=${encodeURIComponent(occ.key)}${s ? `&s=${s}` : ""}`;
  const given = gifts.filter((g) => g.status === "given").length;

  return (
    <main className="px-4">
      <header className="flex items-end justify-between px-1 pb-3 pt-6">
        <h1 className="display text-[44px]">Gifts</h1>
        <span className="text-sm font-semibold text-body">
          {occ.label} · {gifts.length} · {money(spend)}
        </span>
      </header>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5 pb-3">
        <Link href={q()} className={`btn btn-sm ${!filter ? "btn-dark" : "bg-glass"}`} aria-current={!filter ? "true" : undefined}>
          All
        </Link>
        {steps.map((s) => (
          <Link key={s} href={q(s)} className={`btn btn-sm ${filter === s ? "btn-dark" : "bg-glass"}`} aria-current={filter === s ? "true" : undefined}>
            {STATUS_SHORT[s]} {gifts.filter((g) => g.status === s).length}
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-4">
        {groups.map(({ s, items }) => (
          <Fold key={s} title={STATUS_LABEL[s]} count={items.length} dot={DOT[s]} open={items.length > 0}>
            {items.length === 0 ? (
              <p className="px-4 pb-3 text-sm text-body">Nothing here.</p>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((g) => (
                  <GiftRow key={g.id} gift={g} forWhom={who(g)} occasionKey={occ.key} back={q(filter ?? undefined)} showStatus={false} recipientName={who(g)} ctx={ctx(g)} />
                ))}
              </ul>
            )}
          </Fold>
        ))}
        {!filter && others.length > 0 && (
          <Fold title="Bought by others" count={others.length} dot="#6b7a72" open={false}>
            <ul className="divide-y divide-line">
              {others.map((g) => (
                <GiftRow key={g.id} gift={g} forWhom={who(g)} occasionKey={occ.key} back={q()} showStatus={false} recipientName={who(g)} ctx={ctx(g)} />
              ))}
            </ul>
          </Fold>
        )}
        {!filter && given > 0 && (
          <Link href={q("given")} className="px-1 text-sm font-semibold text-accent underline">
            {given} already given
          </Link>
        )}
        <p className="px-1 text-xs text-body">Tap the button on a gift to move it along: Idea, Ordered or Bought, Arrived, Wrapped, Under the tree, Given.</p>
      </div>
    </main>
  );
}
