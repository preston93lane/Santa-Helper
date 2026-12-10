"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { saveOccasionPeople } from "@/app/actions";
import { Avatar } from "@/components/bits";

type P = { id: string; name: string; color: string | null; photo: string | null; on: boolean; gifts: number };

export function GuestList({ label, people, back }: { label: string; people: P[]; back: string }) {
  const router = useRouter();
  const [on, setOn] = useState(() => new Set(people.filter((p) => p.on).map((p) => p.id)));
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? people.filter((p) => p.name.toLowerCase().includes(t)) : people;
  }, [q, people]);

  const toggle = (id: string) =>
    setOn((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const setShown = (v: boolean) =>
    setOn((s) => {
      const n = new Set(s);
      for (const p of shown) {
        if (v) n.add(p.id);
        else n.delete(p.id);
      }
      return n;
    });

  function save() {
    setError(null);
    start(async () => {
      const res = await saveOccasionPeople(
        label,
        people.map((p) => p.id),
        [...on],
      );
      if (!res.ok) setError(res.error ?? "Couldn’t save. Try again.");
      else router.push(back);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="q" className="sr-only">Search people</label>
      <input id="q" className="field" placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      <div className="flex items-center justify-between px-1 text-sm">
        <span className="font-semibold">
          {on.size} of {people.length} on the list
        </span>
        <span className="flex gap-3">
          <button type="button" className="font-semibold text-accent underline" onClick={() => setShown(true)}>
            {q ? "Add these" : "Everyone"}
          </button>
          <button type="button" className="font-semibold text-accent underline" onClick={() => setShown(false)}>
            {q ? "Remove these" : "Nobody"}
          </button>
        </span>
      </div>
      <ul className="card divide-y divide-sage">
        {shown.length === 0 && <li className="px-4 py-3 text-sm text-body">No one matches “{q}”.</li>}
        {shown.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
              <input type="checkbox" checked={on.has(p.id)} onChange={() => toggle(p.id)} className="h-5 w-5 shrink-0 accent-[#f2c94c]" />
              <Avatar name={p.name} color={p.color} photo={p.photo} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                {p.gifts > 0 && <span className="block text-xs text-body">{p.gifts} gift{p.gifts === 1 ? "" : "s"} for {label}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="sticky bottom-4 z-10">
        <button type="button" onClick={save} disabled={pending} className="btn btn-primary w-full shadow-lg">
          {pending ? "Saving…" : "Save list"}
        </button>
      </div>
    </div>
  );
}
