import type { Recipient } from "@/lib/types";

export function PersonFields({ r }: { r?: Recipient }) {
  return (
    <>
      <label className="label" htmlFor="name">Name</label>
      <input id="name" name="name" className="field" defaultValue={r?.name} required maxLength={80} placeholder="Mom" autoComplete="off" />
      <label className="label" htmlFor="phone">
        Mobile number <span className="font-normal text-body">(for texting their wish-list link)</span>
      </label>
      <input id="phone" name="phone" className="field" defaultValue={r?.phone ?? ""} type="tel" inputMode="tel" autoComplete="off" placeholder="(555) 123-4567" />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="birthday">Birthday</label>
          <input id="birthday" name="birthday" type="date" className="field" defaultValue={r?.birthday ?? ""} />
        </div>
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="anniversary">Anniversary</label>
          <input id="anniversary" name="anniversary" type="date" className="field" defaultValue={r?.anniversary ?? ""} />
        </div>
      </div>
      <p className="text-xs text-body">Birthdays and anniversaries show up under Occasions so you can plan ahead. The year can be anything.</p>
    </>
  );
}
