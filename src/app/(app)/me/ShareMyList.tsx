"use client";

import { useState, useTransition } from "react";
import { myListLink } from "@/app/mylist-actions";
import { ShareIcon } from "@/components/icons";
import { formatMyList, type MyWish } from "@/lib/mylist";

/** Sends your list as a ready-made message: every item, then a link that stays up to date */
export function ShareMyList({ items }: { items: MyWish[] }) {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const link = await myListLink();
      const text = formatMyList(items, link);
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
      <button type="button" onClick={go} disabled={pending || !items.length} className="btn btn-primary w-full">
        <ShareIcon size={18} />
        {pending ? "Getting it ready…" : "Send my list"}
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
