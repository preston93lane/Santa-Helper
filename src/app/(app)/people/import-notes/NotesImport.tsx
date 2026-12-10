"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importIdeas } from "@/app/actions";
import { money } from "@/lib/money";
import { fileKind, matchPerson, parseNoteFile, parseText, type ImportedIdea, type NoteSection } from "@/lib/import/notes";

type Person = { id: string; name: string };
type Group = { heading: string; target: string; items: (ImportedIdea & { pick: boolean })[] };

const GENERIC = /gift|christmas|xmas|idea|list|note|birthday|holiday|shopping|todo|wish/i;

function defaultTarget(heading: string, people: Person[]) {
  const m = matchPerson(heading, people);
  if (m) return m.id;
  const words = heading.trim().split(/\s+/);
  return words.length <= 3 && !GENERIC.test(heading) ? "new" : "";
}

export function NotesImport({ people }: { people: Person[] }) {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [pending, start] = useTransition();

  function load(sections: NoteSection[]) {
    const merged = new Map<string, NoteSection>();
    for (const s of sections) {
      const k = s.heading.toLowerCase();
      if (merged.has(k)) merged.get(k)!.items.push(...s.items);
      else merged.set(k, { heading: s.heading, items: [...s.items] });
    }
    const list = [...merged.values()].map((s) => ({
      heading: s.heading,
      target: defaultTarget(s.heading, people),
      items: s.items.map((i) => ({ ...i, pick: true })),
    }));
    if (!list.length) setError("We couldn’t find any gift ideas in that. Try a note with one idea per line.");
    else setError(null);
    setGroups(list);
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const sections: NoteSection[] = [];
    const bad: string[] = [];
    for (const f of Array.from(files)) {
      if (!fileKind(f.name)) {
        bad.push(f.name);
        continue;
      }
      sections.push(...parseNoteFile(f.name, await f.text()));
    }
    setSkipped(bad);
    load(sections);
  }

  const update = (gi: number, patch: Partial<Group>) => setGroups((gs) => gs!.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const count = groups?.reduce((s, g) => s + (g.target ? g.items.filter((i) => i.pick).length : 0), 0) ?? 0;

  function save() {
    start(async () => {
      const res = await importIdeas(
        groups!
          .filter((g) => g.target)
          .map((g) => ({
            recipientId: g.target === "new" ? null : g.target,
            newName: g.target === "new" ? g.heading : null,
            items: g.items.filter((i) => i.pick).map(({ title, url, notes, price }) => ({ title, url, notes, price })),
          })),
      );
      router.push(`/?imported_ideas=${res.added}`);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="btn btn-primary w-full cursor-pointer">
        Choose note files
        <input type="file" multiple accept=".md,.markdown,.txt,.html,.htm,.json,text/markdown,text/plain,text/html,application/json" className="sr-only" onChange={(e) => onFiles(e.target.files)} />
      </label>
      <details className="card p-4">
        <summary className="cursor-pointer font-semibold">Or paste a note</summary>
        <label htmlFor="paste" className="sr-only">Note text</label>
        <textarea
          id="paste"
          className="field mt-3 min-h-40"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder={"Mom:\n- Pottery class $90\n- https://example.com/slippers\n\nDad:\n- Grill tools"}
        />
        <button type="button" className="btn btn-secondary mt-2 w-full" disabled={!paste.trim()} onClick={() => load(parseText(paste, "Pasted note"))}>
          Find gift ideas
        </button>
      </details>
      {skipped.length > 0 && <p className="text-sm text-body">Skipped (not a note file we can read): {skipped.join(", ")}</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      {groups?.map((g, gi) => (
        <section key={g.heading + gi} className="card py-2" aria-label={g.heading}>
          <div className="flex flex-col gap-2 px-4 pb-2 pt-2">
            <p className="eyebrow">From “{g.heading}”</p>
            <label className="sr-only" htmlFor={`t-${gi}`}>Add these to</label>
            <select id={`t-${gi}`} className="field" value={g.target} onChange={(e) => update(gi, { target: e.target.value })}>
              <option value="">Don’t import these</option>
              <option value="new">New person: {g.heading}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  Add to {p.name}
                </option>
              ))}
            </select>
          </div>
          <ul className={`divide-y divide-sage ${g.target ? "" : "opacity-50"}`}>
            {g.items.map((it, ii) => (
              <li key={ii}>
                <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={it.pick}
                    disabled={!g.target}
                    onChange={() => update(gi, { items: g.items.map((x, j) => (j === ii ? { ...x, pick: !x.pick } : x)) })}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#f2c94c]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{it.title}</span>
                    <span className="block truncate text-xs text-body">
                      {[it.price != null && money(it.price), it.url && new URL(it.url).hostname.replace(/^www\./, ""), it.notes].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {groups && groups.length > 0 && (
        <button type="button" onClick={save} disabled={pending || !count} className="btn btn-primary w-full">
          {pending ? "Importing…" : `Import ${count} idea${count === 1 ? "" : "s"}`}
        </button>
      )}
    </div>
  );
}
