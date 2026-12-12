import { Submit } from "@/components/Submit";
import { addGift } from "@/app/actions";
import type { Occasion } from "@/lib/occasions";
import { formatDate } from "@/lib/occasions";

export function AddGiftForm({
  recipientId,
  gameId,
  occasions,
  current,
  title = "Add a gift or idea",
}: {
  recipientId?: string;
  gameId?: string;
  occasions?: Occasion[];
  current?: Occasion;
  title?: string;
}) {
  return (
    <details className="fold card group mx-4 mt-3 p-4" open={false}>
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
        {title}
        <span className="btn btn-primary btn-sm group-open:hidden">Add</span>
      </summary>
      <form action={addGift} className="mt-3 flex flex-col gap-3">
        {recipientId && <input type="hidden" name="recipient_id" value={recipientId} />}
        {gameId && <input type="hidden" name="game_id" value={gameId} />}
        <label className="label" htmlFor="g-title">What is it?</label>
        <input id="g-title" name="title" className="field" maxLength={200} placeholder="Wool slippers" />
        <label className="label" htmlFor="g-url">Link <span className="font-normal text-body">(optional)</span></label>
        <input id="g-url" name="url" className="field" inputMode="url" placeholder="https://" />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <label className="label" htmlFor="g-price">Price</label>
            <input id="g-price" name="price" className="field" inputMode="decimal" placeholder="$" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="label" htmlFor="g-status">Status</label>
            <select id="g-status" name="status" className="field" defaultValue="idea">
              <option value="idea">Just an idea</option>
              <option value="needs_delivery">Bought online, on the way</option>
              <option value="needs_wrapping">Bought, needs wrapping</option>
              <option value="under_tree">Wrapped, under the tree</option>
            </select>
          </div>
        </div>
        {occasions && current && (
          <>
            <label className="label" htmlFor="g-occ">For</label>
            <select id="g-occ" name="occasion" className="field" defaultValue={current.key}>
              {occasions.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label} · {formatDate(o.date)}
                </option>
              ))}
            </select>
          </>
        )}
        {gameId && current && <input type="hidden" name="occasion" value={current.key} />}
        {recipientId && <ManyFields idPrefix="g" />}
        <label className="label" htmlFor="g-notes">Notes</label>
        <textarea id="g-notes" name="notes" className="field" maxLength={1000} placeholder="Size, color, where to buy…" />
        <Submit className="btn btn-primary">Save gift</Submit>
      </form>
    </details>
  );
}

/** "More than one is welcome" (bath bombs) versus a single item that's done once bought (a hair dryer) */
export function ManyFields({ idPrefix, on = false, count = null }: { idPrefix: string; on?: boolean; count?: number | null }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-sage px-3 py-2.5">
      <input type="hidden" name="many_field" value="1" />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="want_many" defaultChecked={on} className="mt-0.5 h-5 w-5 accent-[#94dcae]" />
        <span>
          <span className="block text-sm font-semibold">More than one is welcome</span>
          <span className="block text-xs text-body">Like bath bombs or books. Stays on the list after someone buys one. Leave off for one-only things like a hair dryer.</span>
        </span>
      </label>
      <label className="flex items-center gap-2 pl-8 text-xs text-body" htmlFor={`${idPrefix}-want-count`}>
        How many in all?
        <input
          id={`${idPrefix}-want-count`}
          name="want_count"
          type="number"
          min={1}
          max={99}
          inputMode="numeric"
          defaultValue={count ?? ""}
          placeholder="Any"
          className="field w-20 px-2 py-1.5 text-center text-sm"
        />
      </label>
    </div>
  );
}
