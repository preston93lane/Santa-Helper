import Link from "next/link";
import { GiftRow } from "@/components/GiftRow";
import { isOn, loadAppData, pickOccasion } from "@/lib/data";
import { money } from "@/lib/money";
import { giftInOccasion } from "@/lib/occasions";
import { STATUS_LABEL, STATUS_ORDER, STATUS_SHORT } from "@/lib/status";
import type { Gift, GiftStatus } from "@/lib/types";

const HEAD: Record<GiftStatus, string> = {
  idea: "text-body",
  needs_delivery: "text-delivery",
  needs_wrapping: "text-wrap",
  under_tree: "text-tree",
  given: "text-forest",
};

export default async function GiftsPage({ searchParams }: PageProps<"/gifts">) {
  const data = await loadAppData();
  const sp = await searchParams;
  const occ = pickOccasion(data, sp.o);
  const filter = STATUS_ORDER.includes(sp.s as GiftStatus) ? (sp.s as GiftStatus) : null;
  const gifts = data.gifts.filter(
    (g) =>
      (giftInOccasion(g, occ) && (!g.recipient_id || g.occasion_date || isOn(data, g.recipient_id, occ))) ||
      (g.game_id && g.status !== "given"),
  );
  const who = (g: Gift) =>
    g.recipient_id ? data.recipients.find((r) => r.id === g.recipient_id)?.name : data.games.find((x) => x.id === g.game_id)?.name;
  const spend = gifts.filter((g) => g.status !== "idea").reduce((s, g) => s + (g.price ?? 0), 0);
  const groups = (filter ? [filter] : STATUS_ORDER.filter((s) => s !== "given")).map((s) => ({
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
        <Link href={q()} className={`btn btn-sm ${!filter ? "btn-dark" : "bg-white"}`} aria-current={!filter ? "true" : undefined}>
          All
        </Link>
        {STATUS_ORDER.filter((s) => s !== "given").map((s) => (
          <Link key={s} href={q(s)} className={`btn btn-sm ${filter === s ? "btn-dark" : "bg-white"}`} aria-current={filter === s ? "true" : undefined}>
            {STATUS_SHORT[s]} {gifts.filter((g) => g.status === s).length}
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-3">
        {groups.map(({ s, items }) => (
          <section key={s} className="card py-1.5" aria-labelledby={`h-${s}`}>
            <h2 id={`h-${s}`} className={`eyebrow px-4 pb-1 pt-2.5 ${HEAD[s]}`}>
              {STATUS_LABEL[s]} · {items.length}
            </h2>
            {items.length === 0 ? (
              <p className="px-4 pb-3 text-sm text-body">Nothing here.</p>
            ) : (
              <ul className="divide-y divide-sage">
                {items.map((g) => (
                  <GiftRow key={g.id} gift={g} forWhom={who(g)} occasionKey={occ.key} back={q(filter ?? undefined)} showStatus={false} recipientName={who(g)} />
                ))}
              </ul>
            )}
          </section>
        ))}
        {!filter && given > 0 && (
          <Link href={q("given")} className="px-1 text-sm font-semibold text-forest underline">
            {given} already given
          </Link>
        )}
        <p className="px-1 text-xs text-body">Tap the button on a gift to move it along: Idea, Ordered or Bought, Arrived, Wrapped, Under the tree, Given.</p>
      </div>
    </main>
  );
}
