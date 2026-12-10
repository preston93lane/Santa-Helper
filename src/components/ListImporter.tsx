"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { importListToMine, importListToPerson, importListToWishLink, readListLink } from "@/app/list-import-actions";
import { parseListFile, parsePastedList, type ListItem } from "@/lib/import/lists";

export type ImportTarget = { kind: "person"; recipientId: string } | { kind: "me" } | { kind: "wish"; token: string };

type Row = ListItem & { key: number; ok: boolean };
type Source = "link" | "paste" | "file";

let nextKey = 1;
const toRows = (items: ListItem[]): Row[] => items.map((i) => ({ ...i, key: nextKey++, ok: false }));
const host = (u: string | null) => {
  if (!u) return null;
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * Bring in a whole list: read a shared list link, pasted text or a file, then review each item
 * (name, how many, notes, price) and add them all at once.
 */
export function ListImporter({ target, whose, doneHref, doneLabel }: { target: ImportTarget; whose: string; doneHref?: string; doneLabel?: string }) {
  const router = useRouter();
  const [source, setSource] = useState<Source>("link");
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [listName, setListName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const show = (items: ListItem[], name: string | null = null, err?: string) => {
    if (!items.length) {
      setError(err ?? "We didn’t find any items in that. Try another way below.");
      return;
    }
    setError(null);
    setListName(name);
    setRows(toRows(items));
  };

  function readLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startReading(async () => {
      const r = await readListLink(link);
      show(r.items, r.name, r.error);
    });
  }

  function readPaste(e: React.FormEvent) {
    e.preventDefault();
    show(parsePastedList(text));
  }

  async function readFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 5_000_000) return setError("That file is too big. Try a CSV or a smaller page.");
    show(parseListFile(f.name, await f.text()));
    if (fileRef.current) fileRef.current.value = "";
  }

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ok: true, ...p } : r)) ?? null);
  const drop = (key: number) => setRows((rs) => rs?.filter((r) => r.key !== key) ?? null);

  function addAll() {
    if (!rows?.length) return;
    const items: ListItem[] = rows.filter((r) => r.title.trim()).map(({ title, url, notes, price, qty }) => ({ title: title.trim(), url, notes: notes?.trim() || null, price, qty }));
    startSaving(async () => {
      const r =
        target.kind === "person"
          ? await importListToPerson(target.recipientId, items)
          : target.kind === "me"
            ? await importListToMine(items)
            : await importListToWishLink(target.token, items);
      if (r.error) {
        setError(r.error);
        return;
      }
      setAdded(r.added);
      setRows(null);
      router.refresh();
    });
  }

  if (added != null)
    return (
      <section className="card flex flex-col gap-3 p-5" role="status">
        <p className="text-lg font-semibold">
          Added {added} {added === 1 ? "item" : "items"} to {whose}.
        </p>
        <div className="flex gap-2">
          {doneHref && (
            <Link href={doneHref} className="btn btn-primary flex-1">
              {doneLabel ?? "See the list"}
            </Link>
          )}
          <button
            type="button"
            className="btn btn-secondary flex-1"
            onClick={() => {
              setAdded(null);
              setLink("");
              setText("");
            }}
          >
            Import another
          </button>
        </div>
      </section>
    );

  if (rows) {
    const checked = rows.filter((r) => r.ok).length;
    const allOk = checked === rows.length;
    return (
      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <h2 className="text-lg font-semibold">{listName ? `“${listName}”` : "Check each item"}</h2>
            <p className="text-xs text-body">Fix names, set how many, add sizes or colors. Tap ✓ when an item looks right.</p>
          </div>
          <button type="button" className="shrink-0 text-xs font-semibold text-accent underline" onClick={() => setRows(null)}>
            Start over
          </button>
        </div>

        <ul className="flex flex-col gap-2">
          {rows.map((r, i) => (
            <li key={r.key} className={`card flex flex-col gap-2 p-3 ${r.ok ? "ring-1 ring-tree" : ""}`}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs?.map((x) => (x.key === r.key ? { ...x, ok: !x.ok } : x)) ?? null)}
                  aria-pressed={r.ok}
                  aria-label={r.ok ? `Item ${i + 1} checked. Tap to uncheck` : `Mark item ${i + 1} as checked`}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${r.ok ? "border-tree bg-tree-bg text-tree" : "border-line text-mute"}`}
                >
                  {r.ok ? "✓" : i + 1}
                </button>
                <label className="sr-only" htmlFor={`li-title-${r.key}`}>
                  Name of item {i + 1}
                </label>
                <input
                  id={`li-title-${r.key}`}
                  className="field min-w-0 flex-1 py-2 font-semibold"
                  value={r.title}
                  maxLength={200}
                  onChange={(e) => patch(r.key, { title: e.target.value })}
                />
                <button type="button" onClick={() => drop(r.key)} aria-label={`Remove ${r.title}`} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-mute hover:text-danger">
                  ×
                </button>
              </div>
              <div className="flex items-center gap-2 pl-10">
                <span className="text-xs text-body">How many</span>
                <div className="flex items-center rounded-full bg-sage">
                  <button type="button" aria-label="One fewer" disabled={r.qty <= 1} onClick={() => patch(r.key, { qty: Math.max(r.qty - 1, 1) })} className="h-8 w-8 rounded-full text-lg disabled:opacity-30">
                    −
                  </button>
                  <input
                    aria-label={`How many ${r.title}`}
                    inputMode="numeric"
                    value={r.qty}
                    onChange={(e) => patch(r.key, { qty: Math.min(Math.max(Number(e.target.value.replace(/\D/g, "")) || 1, 1), 99) })}
                    className="w-8 bg-transparent text-center text-sm font-semibold"
                  />
                  <button type="button" aria-label="One more" disabled={r.qty >= 99} onClick={() => patch(r.key, { qty: Math.min(r.qty + 1, 99) })} className="h-8 w-8 rounded-full text-lg disabled:opacity-30">
                    +
                  </button>
                </div>
                <label className="sr-only" htmlFor={`li-price-${r.key}`}>
                  Price
                </label>
                <input
                  id={`li-price-${r.key}`}
                  inputMode="decimal"
                  placeholder="$ price"
                  value={r.price ?? ""}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.]/g, "");
                    patch(r.key, { price: v ? Number(v) : null });
                  }}
                  className="field ml-auto w-24 px-2 py-1.5 text-right text-sm"
                />
              </div>
              <div className="pl-10">
                <label className="sr-only" htmlFor={`li-notes-${r.key}`}>
                  Notes for {r.title}
                </label>
                <input
                  id={`li-notes-${r.key}`}
                  className="field py-2 text-sm"
                  placeholder="Size, color, notes"
                  maxLength={1000}
                  value={r.notes ?? ""}
                  onChange={(e) => patch(r.key, { notes: e.target.value })}
                />
                {r.url && (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-body underline">
                    Link: {host(r.url)}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>

        {error && (
          <p role="alert" className="px-1 text-sm font-semibold text-danger">
            {error}
          </p>
        )}

        <div className="sticky bottom-20 z-10 mt-1 flex flex-col gap-1.5 rounded-[20px] bg-forest-2 p-3 shadow-lg">
          <div className="flex items-center justify-between text-xs text-body">
            <span>
              {checked} of {rows.length} checked
            </span>
            {!allOk && (
              <button type="button" className="font-semibold text-accent underline" onClick={() => setRows((rs) => rs?.map((x) => ({ ...x, ok: true })) ?? null)}>
                They all look right
              </button>
            )}
          </div>
          <button type="button" onClick={addAll} disabled={!allOk || saving || !rows.length} className="btn btn-primary w-full disabled:opacity-50">
            {saving ? "Adding…" : allOk ? `Add all ${rows.length} to ${whose}` : `Check ${rows.length - checked} more to add`}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-3 p-4">
      <div className="grid grid-cols-3 gap-1 rounded-full bg-sage p-1" role="tablist" aria-label="Where the list is">
        {(
          [
            ["link", "List link"],
            ["paste", "Paste text"],
            ["file", "File"],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={source === s}
            onClick={() => {
              setSource(s);
              setError(null);
            }}
            className={`h-10 rounded-full text-sm font-semibold ${source === s ? "bg-lime text-night" : "text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {source === "link" && (
        <form onSubmit={readLink} className="flex flex-col gap-2">
          <label className="label" htmlFor="li-link">
            Link to the list
          </label>
          <input id="li-link" className="field" inputMode="url" required value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.amazon.com/hz/wishlist/ls/…" />
          <p className="text-xs text-body">
            On Amazon: open the list, tap <b>Share</b> (or ⋯ then Share list) and copy the link. The list needs to be Public or Shared. Amazon registries and idea lists work too. Other big stores work when their list page allows it.
          </p>
          <button className="btn btn-primary" disabled={reading}>
            {reading ? "Reading the list…" : "Get the items"}
          </button>
        </form>
      )}

      {source === "paste" && (
        <form onSubmit={readPaste} className="flex flex-col gap-2">
          <label className="label" htmlFor="li-text">
            Your list
          </label>
          <textarea
            id="li-text"
            className="field min-h-40"
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Bath bombs x4 - lavender\nHair dryer\nhttps://www.amazon.com/…\nFuzzy socks\nSize: M"}
          />
          <p className="text-xs text-body">One item per line. Put x2 for how many and a dash before notes. Links can go on their own line, or under the item they’re for.</p>
          <button className="btn btn-primary">Get the items</button>
        </form>
      )}

      {source === "file" && (
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="li-file">
            A list file
          </label>
          <input
            ref={fileRef}
            id="li-file"
            type="file"
            accept=".csv,.tsv,.html,.htm,.txt,.json,text/csv,text/html,text/plain,application/json"
            onChange={(e) => readFile(e.target.files?.[0])}
            className="field file:mr-3 file:rounded-full file:border-0 file:bg-tonal file:px-3 file:py-1.5 file:font-semibold file:text-tonal-ink"
          />
          <p className="text-xs text-body">A CSV or spreadsheet export, a saved list page (on a computer: File, then Save page), or a text file.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
