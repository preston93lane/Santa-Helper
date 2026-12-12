"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Item = {
  id: string;
  title: string;
  url: string | null;
  notes: string | null;
  /** added before the latest request, and not answered since: ask if they still want it */
  ask?: boolean;
  answer?: "still" | "no" | null;
};

const siteOf = (u: string | null) => {
  if (!u) return "Note";
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
};

export function WishForm({ token, name, initial }: { token: string; name: string; initial: Item[] }) {
  const [mode, setMode] = useState<"link" | "note">("link");
  const [items, setItems] = useState<Item[]>(initial);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dropped, setDropped] = useState<Item | null>(null);
  const toAsk = items.filter((it) => it.ask);
  const kept = items.filter((it) => !it.ask);

  async function refresh() {
    const { data } = await createClient().rpc("wishlist_for_token", { p_token: token });
    if (data) setItems((data as { items: Item[] }).items);
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    let link = url.trim();
    if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
    const { error } = await createClient().rpc("add_wish", {
      p_token: token,
      p_title: mode === "note" ? notes.trim().slice(0, 200) : title.trim(),
      p_url: mode === "link" ? link : "",
      p_notes: mode === "link" ? notes.trim() : "",
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setUrl("");
    setTitle("");
    setNotes("");
    setMsg({ ok: true, text: "Added to your list" });
    refresh();
  }

  /** "Still want it" / "Don't need it", or null to take it back */
  async function answer(it: Item, a: "still" | "no" | null) {
    setItems((list) =>
      a === "no" ? list.filter((x) => x.id !== it.id) : a === "still" ? list.map((x) => (x.id === it.id ? { ...x, ask: false, answer: a } : x)) : list,
    );
    setDropped(a === "no" ? it : null);
    const { error } = await createClient().rpc("answer_wish", { p_token: token, p_gift: it.id, p_answer: a });
    if (error) setMsg({ ok: false, text: error.message });
    if (a === null || error) refresh();
  }

  async function remove(id: string) {
    await createClient().rpc("remove_wish", { p_token: token, p_gift: id });
    refresh();
  }

  return (
    <>
      {toAsk.length > 0 && (
        <section className="card flex flex-col gap-2 p-4" aria-labelledby="still-want">
          <h2 id="still-want" className="text-lg font-semibold">
            Still want these?
          </h2>
          <p className="-mt-1 text-sm text-body">You added these before. Tap Don’t need for anything you’ve already got or changed your mind on.</p>
          <ul className="flex flex-col gap-2">
            {toAsk.map((it) => (
              <li key={it.id} className="flex flex-col gap-2 rounded-2xl bg-sage px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">
                    {it.url ? (
                      <a href={it.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                        {it.title}
                      </a>
                    ) : (
                      it.title
                    )}
                  </p>
                  <p className="truncate text-xs text-body">
                    {siteOf(it.url)}
                    {it.notes && it.url ? ` · ${it.notes}` : ""}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => answer(it, "still")} className="btn btn-sm btn-primary" aria-label={`Still want ${it.title}`}>
                    Still want it
                  </button>
                  <button type="button" onClick={() => answer(it, "no")} className="btn btn-sm btn-secondary" aria-label={`Don’t need ${it.title}`}>
                    Don’t need it
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {toAsk.length > 1 && (
            <button
              type="button"
              onClick={() => toAsk.forEach((it) => answer(it, "still"))}
              className="btn btn-sm bg-glass mt-1"
            >
              Still want all {toAsk.length}
            </button>
          )}
        </section>
      )}
      {dropped && (
        <p role="status" className="card flex items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="min-w-0 truncate">Took “{dropped.title}” off your list.</span>
          <button type="button" onClick={() => answer(dropped, null)} className="shrink-0 font-semibold text-accent underline">
            Undo
          </button>
        </p>
      )}

      <form onSubmit={add} className="card flex flex-col gap-3 p-4">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-sage p-1" role="tablist" aria-label="What to add">
          {(["link", "note"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`h-10 rounded-full text-sm font-semibold ${mode === m ? "bg-lime text-night" : "text-ink"}`}
            >
              {m === "link" ? "Paste a link" : "Write a note"}
            </button>
          ))}
        </div>
        {mode === "link" ? (
          <>
            <label className="label" htmlFor="w-url">Link</label>
            <input id="w-url" className="field" inputMode="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
            <label className="label" htmlFor="w-title">What is it? <span className="font-normal text-body">(optional)</span></label>
            <input id="w-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Blue scarf" />
            <label className="label" htmlFor="w-notes">Anything to add? <span className="font-normal text-body">(size, color)</span></label>
            <input id="w-notes" className="field" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="Size M, the navy one" />
          </>
        ) : (
          <>
            <label className="label" htmlFor="w-note">Your idea</label>
            <textarea id="w-note" className="field" required value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="Any mystery novel by Louise Penny" />
          </>
        )}
        <button className="btn btn-primary mt-1" disabled={busy}>
          {busy ? "Adding…" : "Add to my list"}
        </button>
        {msg && (
          <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-accent" : "text-danger"}`}>
            {msg.text}
          </p>
        )}
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-body">
          {kept.length ? "You’ve added" : toAsk.length ? "Nothing new added yet" : `Nothing on ${name}’s list yet`}
        </h2>
        <ul className="flex flex-col gap-2">
          {kept.map((it) => (
            <li key={it.id} className="card flex items-center gap-3 rounded-[20px] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{it.title}</p>
                <p className="truncate text-xs text-body">
                  {it.answer === "still" ? "Still want · " : ""}
                  {siteOf(it.url)}
                  {it.notes && it.url ? ` · ${it.notes}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => remove(it.id)} className="btn btn-sm btn-secondary" aria-label={`Remove ${it.title}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
