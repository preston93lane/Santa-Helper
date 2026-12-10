"use client";

import { useState, useTransition } from "react";
import { joinFamily } from "@/app/family-actions";
import type { DayPick, SignupPerson } from "@/lib/family";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const blankDay = (): DayPick => ({ month: null, day: null, year: null });
const blank = (): SignupPerson => ({ name: "", phone: "", birthday: blankDay(), anniversary: blankDay() });

function DayPicker({ id, label, value, onChange }: { id: string; label: string; value: DayPick; onChange: (v: DayPick) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label mb-2">{label}</legend>
      <div className="grid grid-cols-[1.6fr_1fr] gap-2">
        <select id={`${id}-m`} aria-label={`${label} month`} className="field" value={value.month ?? ""} onChange={(e) => onChange({ ...value, month: Number(e.target.value) || null })}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select id={`${id}-d`} aria-label={`${label} day`} className="field" value={value.day ?? ""} onChange={(e) => onChange({ ...value, day: Number(e.target.value) || null })}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

export function JoinForm({ token, from }: { token: string; from: string }) {
  const [people, setPeople] = useState<SignupPerson[]>([blank()]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [pending, start] = useTransition();

  const set = (i: number, p: Partial<SignupPerson>) => setPeople(people.map((x, j) => (j === i ? { ...x, ...p } : x)));

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await joinFamily(token, people);
      if (res.ok) setDone(res.added);
      else setError(res.error);
    });
  }

  if (done != null)
    return (
      <section className="card flex flex-col gap-2 p-6 text-center">
        <h2 className="display text-3xl">Thank you!</h2>
        <p className="text-body">
          {done === 1 ? "You’re" : `All ${done} of you are`} on {from}’s list now. You can close this page.
        </p>
        <button type="button" className="btn btn-secondary btn-sm mx-auto mt-2" onClick={() => (setPeople([blank()]), setDone(null))}>
          Add someone else
        </button>
      </section>
    );

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      {people.map((p, i) => (
        <section key={i} className="card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{i === 0 ? "You" : `Person ${i + 1}`}</h2>
            {i > 0 && (
              <button type="button" className="text-sm font-semibold text-body underline" onClick={() => setPeople(people.filter((_, j) => j !== i))}>
                Remove
              </button>
            )}
          </div>
          <label className="label" htmlFor={`name-${i}`}>
            {i === 0 ? "Your name" : "Their name"}
          </label>
          <input
            id={`name-${i}`}
            className="field"
            value={p.name}
            onChange={(e) => set(i, { name: e.target.value })}
            required={i === 0}
            maxLength={80}
            autoComplete={i === 0 ? "name" : "off"}
            autoCapitalize="words"
            placeholder={i === 0 ? "Aunt Mary" : "Lily"}
          />
          <label className="label" htmlFor={`phone-${i}`}>
            Mobile number <span className="font-normal text-body">(optional)</span>
          </label>
          <input
            id={`phone-${i}`}
            className="field"
            type="tel"
            inputMode="tel"
            autoComplete={i === 0 ? "tel" : "off"}
            value={p.phone}
            onChange={(e) => set(i, { phone: e.target.value })}
            placeholder="(555) 123-4567"
          />
          <DayPicker id={`bday-${i}`} label="Birthday" value={p.birthday} onChange={(v) => set(i, { birthday: v })} />
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-accent">Add a wedding anniversary</summary>
            <div className="mt-3">
              <DayPicker id={`ann-${i}`} label="Anniversary" value={p.anniversary} onChange={(v) => set(i, { anniversary: v })} />
            </div>
          </details>
        </section>
      ))}

      {people.length < 12 && (
        <button type="button" className="btn btn-secondary w-full" onClick={() => setPeople([...people, blank()])}>
          + Add someone in your home (kids, partner)
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <p className="px-1 text-center text-xs text-body">Only {from} sees this. The year isn’t asked for.</p>
    </form>
  );
}
