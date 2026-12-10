"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importPeople } from "@/app/actions";
import { parseVCards, type ImportedContact } from "@/lib/import/vcard";
import { formatDate } from "@/lib/occasions";

type Row = ImportedContact & { pick: boolean; dup: boolean };

export function ContactImport({ existing }: { existing: string[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const known = new Set(existing.map((n) => n.toLowerCase()));

  async function onFiles(files: FileList | null) {
    setError(null);
    if (!files?.length) return;
    const all: ImportedContact[] = [];
    for (const f of Array.from(files)) all.push(...parseVCards(await f.text()));
    if (!all.length) {
      setError("No contacts found in that file. It should be a .vcf contact card.");
      setRows(null);
      return;
    }
    const seen = new Set<string>();
    setRows(
      all
        .filter((c) => !seen.has(c.name.toLowerCase()) && seen.add(c.name.toLowerCase()))
        .map((c) => {
          const dup = known.has(c.name.toLowerCase());
          return { ...c, dup, pick: !dup };
        }),
    );
  }

  const picked = rows?.filter((r) => r.pick) ?? [];

  function save() {
    start(async () => {
      const res = await importPeople(picked.map(({ name, phone, birthday, anniversary }) => ({ name, phone, birthday, anniversary })));
      router.push(`/?imported=${res.added}`);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="btn btn-primary w-full cursor-pointer">
        Choose contact file (.vcf)
        <input type="file" accept=".vcf,.vcard,text/vcard,text/x-vcard" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {rows && (
        <>
          <div className="flex items-center justify-between px-1 text-sm">
            <span className="font-semibold">
              {rows.length} contact{rows.length === 1 ? "" : "s"} found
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
                    className="h-5 w-5 shrink-0 accent-[#f2c94c]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.name}</span>
                    <span className="block text-xs text-body">
                      {[r.birthday && `Birthday ${formatDate(r.birthday)}`, r.anniversary && `Anniversary ${formatDate(r.anniversary)}`, r.phone && "Mobile number"]
                        .filter(Boolean)
                        .join(" · ") || "Name only"}
                      {r.dup && " · already on your list"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" onClick={save} disabled={pending || !picked.length} className="btn btn-primary w-full">
            {pending ? "Adding…" : `Add ${picked.length} ${picked.length === 1 ? "person" : "people"}`}
          </button>
        </>
      )}
    </div>
  );
}
