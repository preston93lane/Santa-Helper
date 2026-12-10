"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Item = { id: string; title: string; url: string | null; notes: string | null };

export function WishForm({ token, name, initial }: { token: string; name: string; initial: Item[] }) {
  const [mode, setMode] = useState<"link" | "note">("link");
  const [items, setItems] = useState<Item[]>(initial);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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

  async function remove(id: string) {
    await createClient().rpc("remove_wish", { p_token: token, p_gift: id });
    refresh();
  }

  return (
    <>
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
        <h2 className="px-1 text-sm font-semibold text-body">{items.length ? "You’ve added" : `Nothing on ${name}’s list yet`}</h2>
        <ul className="flex flex-col gap-2">
          {items.map((it) => (
            <li key={it.id} className="card flex items-center gap-3 rounded-[20px] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{it.title}</p>
                <p className="truncate text-xs text-body">
                  {it.url ? new URL(it.url).hostname.replace(/^www\./, "") : "Note"}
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
