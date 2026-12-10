"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importPeople } from "@/app/actions";
import type { ImportedContact } from "@/lib/import/vcard";
import { formatDate } from "@/lib/occasions";
import { shrinkPhoto } from "@/lib/photo";
import { Avatar } from "./bits";

type Row = ImportedContact & { pick: boolean; dup: boolean };

function toRows(contacts: ImportedContact[], existing: string[]): Row[] {
  const known = new Set(existing.map((n) => n.trim().toLowerCase()));
  const seen = new Set<string>();
  return contacts
    .filter((c) => {
      const k = c.name.trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((c) => {
      const dup = known.has(c.name.trim().toLowerCase());
      return { ...c, dup, pick: !dup };
    });
}

/** A checklist of people to add, with a big "Add N people" button */
export function PeoplePicker({ contacts, existing }: { contacts: ImportedContact[]; existing: string[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => toRows(contacts, existing));
  const [pending, start] = useTransition();
  const picked = rows.filter((r) => r.pick);

  function save() {
    start(async () => {
      const people = await Promise.all(
        picked.map(async ({ name, phone, birthday, anniversary, photo }) => ({ name, phone, birthday, anniversary, photo: await shrinkPhoto(photo) })),
      );
      const res = await importPeople(people);
      router.push(`/?imported=${res.added}${res.updated ? `&updated=${res.updated}` : ""}`);
    });
  }

  if (!rows.length) return <p className="card p-4 text-sm text-body">No one to add.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1 text-sm">
        <span className="font-semibold">
          {rows.length} {rows.length === 1 ? "person" : "people"}
        </span>
        <button type="button" className="font-semibold text-accent underline" onClick={() => setRows(rows.map((r) => ({ ...r, pick: !rows.every((x) => x.pick) })))}>
          {rows.every((x) => x.pick) ? "Select none" : "Select all"}
        </button>
      </div>
      <ul className="card divide-y divide-sage">
        {rows.map((r, i) => (
          <li key={r.name + i}>
            <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
              <input
                type="checkbox"
                checked={r.pick}
                onChange={() => setRows(rows.map((x, j) => (j === i ? { ...x, pick: !x.pick } : x)))}
                className="h-5 w-5 shrink-0 accent-[#94dcae]"
              />
              <Avatar name={r.name} color={null} photo={r.photo} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.name}</span>
                <span className="block text-xs text-body">
                  {[r.birthday && `Birthday ${formatDate(r.birthday)}`, r.anniversary && `Anniversary ${formatDate(r.anniversary)}`, r.phone && "Mobile number", r.photo && "Photo"]
                    .filter(Boolean)
                    .join(" · ") || "Name only"}
                  {r.dup && " · already on your list (tick to fill in anything missing)"}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" onClick={save} disabled={pending || !picked.length} className="btn btn-primary w-full">
        {pending ? "Adding…" : `Add ${picked.length} ${picked.length === 1 ? "person" : "people"}`}
      </button>
    </div>
  );
}
