import type { Game } from "@/lib/types";

export function GameFields({ g }: { g?: Game }) {
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-2">Kind of game</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: "secret_santa", t: "Secret Santa", d: "You drew one person" },
            { v: "white_elephant", t: "White Elephant", d: "A gift for anyone" },
          ].map((k) => (
            <label key={k.v} className="flex cursor-pointer flex-col rounded-2xl border border-line bg-glass p-3 has-[:checked]:border-ink has-[:checked]:bg-lime-pale">
              <span className="flex items-center gap-2 font-semibold">
                <input type="radio" name="kind" value={k.v} defaultChecked={(g?.kind ?? "secret_santa") === k.v} className="accent-[#f2c94c]" />
                {k.t}
              </span>
              <span className="text-xs text-body">{k.d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="label" htmlFor="gname">Name</label>
      <input id="gname" name="name" className="field" defaultValue={g?.name} required maxLength={80} placeholder="Work Secret Santa" />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="gdate">Date</label>
          <input id="gdate" name="event_date" type="date" className="field" defaultValue={g?.event_date ?? ""} />
        </div>
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="glimit">Price limit</label>
          <input id="glimit" name="price_limit" className="field" inputMode="decimal" defaultValue={g?.price_limit ?? ""} placeholder="$25" />
        </div>
      </div>
      <label className="label" htmlFor="gdrawn">
        Who did you draw? <span className="font-normal text-body">(Secret Santa)</span>
      </label>
      <input id="gdrawn" name="drawn_name" className="field" defaultValue={g?.drawn_name ?? ""} maxLength={80} placeholder="Alex" />
      <label className="label" htmlFor="gnotes">Notes</label>
      <textarea id="gnotes" name="notes" className="field" defaultValue={g?.notes ?? ""} maxLength={1000} placeholder="Likes coffee, no candles…" />
    </>
  );
}
