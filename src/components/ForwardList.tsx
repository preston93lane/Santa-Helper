"use client";

import { useState, useTransition } from "react";
import { forwardLinkFor } from "@/app/mylist-actions";
import { formatForward } from "@/lib/mylist";
import { ShareIcon } from "./icons";

/** Pass on a person's list: a link that shows it and lets someone keep it in their Santa Helper */
export function ForwardList({ recipientId, name }: { recipientId: string; name: string }) {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const text = formatForward(name, await forwardLinkFor(recipientId));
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
      <button type="button" onClick={go} disabled={pending} className="btn btn-outline w-full">
        <ShareIcon size={18} />
        {pending ? "Getting it ready…" : `Send ${name}’s list to someone`}
      </button>
      {fallback && (
        <p role="status" className="mt-2 break-all rounded-2xl bg-sage p-3 text-sm text-body">
          <span className="font-semibold text-ink">Copied. Paste it into a text: </span>
          {fallback}
        </p>
      )}
    </div>
  );
}
