"use client";

import { useState, useTransition } from "react";
import { myListLink } from "@/app/mylist-actions";
import { ShareIcon } from "@/components/icons";
import { formatInvite, formatMyList, type MyWish } from "@/lib/mylist";

/**
 * Sends your list as a ready-made message: every item, then a link that stays up to date.
 * As an invite, it asks them to get Santa Helper, where your list will be waiting.
 */
export function ShareMyList({ items, invite = false }: { items: MyWish[]; invite?: boolean }) {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const link = await myListLink();
      const text = invite ? formatInvite(link) : formatMyList(items, link);
      if (navigator.share) {
        try {
          await navigator.share({ text });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch {}
      setFallback(text);
    });
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={pending || (!invite && !items.length)} className={`btn w-full ${invite ? "btn-outline" : "btn-primary"}`}>
        <ShareIcon size={18} />
        {pending ? "Getting it ready…" : invite ? "Invite someone to Santa Helper" : "Send my list"}
      </button>
      {fallback && (
        <div role="status" className="mt-2 rounded-2xl bg-sage p-3 text-sm">
          <p className="font-semibold">Copied. Paste it into a text:</p>
          <p className="mt-1 whitespace-pre-wrap break-all text-body">{fallback}</p>
        </div>
      )}
    </div>
  );
}
