import { Submit } from "@/components/Submit";
import { notFound } from "next/navigation";
import { AddGiftForm } from "@/components/AddGiftForm";
import { PageHeader } from "@/components/bits";
import { GameFields } from "@/components/GameFields";
import { GiftRow } from "@/components/GiftRow";
import { deleteGame, saveGame } from "@/app/actions";
import { loadAppData } from "@/lib/data";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/occasions";

export default async function GamePage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const data = await loadAppData();
  const g = data.games.find((x) => x.id === id);
  if (!g) notFound();
  const gifts = data.gifts.filter((x) => x.game_id === g.id);
  const occ = data.occasions.find((o) => o.gameId === g.id) ?? data.occasions[0];
  const spent = gifts.filter((x) => x.status !== "idea").reduce((s, x) => s + (x.price ?? 0), 0);

  return (
    <main>
      <PageHeader title={g.name} back="/" />
      <section className="mx-4 rounded-[24px] bg-forest p-5 text-white">
        <p className="text-sm font-semibold text-lime-mid">
          {[g.kind === "secret_santa" ? "Secret Santa" : "White Elephant", g.event_date && formatDate(g.event_date, { weekday: "short", month: "short", day: "numeric" })]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="display mt-2 text-3xl text-lime">{g.drawn_name ? `For ${g.drawn_name}` : "A gift for anyone"}</p>
        {g.price_limit != null && (
          <p className={`mt-2 text-sm ${spent > g.price_limit ? "text-[#ffc091]" : "text-lime-mid"}`}>
            {money(spent)} of {money(g.price_limit)} limit
          </p>
        )}
      </section>

      <section className="card mx-4 mt-3 py-1.5">
        <h2 className="eyebrow px-4 pb-1 pt-2.5">Gift · {gifts.length}</h2>
        {gifts.length ? (
          <ul className="divide-y divide-sage">
            {gifts.map((x) => (
              <GiftRow key={x.id} gift={x} back={`/games/${g.id}`} />
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-3 text-sm text-body">No gift picked yet.</p>
        )}
      </section>
      <AddGiftForm gameId={g.id} current={occ} title="Add a gift idea" />

      <details className="card mx-4 mt-3 p-4">
        <summary className="cursor-pointer font-semibold">Edit game details</summary>
        <form action={saveGame} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="id" value={g.id} />
          <GameFields g={g} />
          <Submit className="btn btn-primary">Save</Submit>
        </form>
      </details>
      <form action={deleteGame} className="mx-4 mt-3">
        <input type="hidden" name="id" value={g.id} />
        <Submit className="btn w-full text-danger">Delete game</Submit>
      </form>
    </main>
  );
}
