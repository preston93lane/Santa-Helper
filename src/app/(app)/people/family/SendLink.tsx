"use client";

import { useState, useTransition } from "react";
import { peopleShareLink } from "@/app/family-actions";
import { ShareIcon } from "@/components/icons";
import { shareText } from "@/lib/family";

/** Opens the phone's share sheet (or Messages) with your people-list link and a short note */
export function SendLink() {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const text = shareText(await peopleShareLink());
      const isPhone = /iPhone|iPad|Android/i.test(navigator.userAgent);
      if (isPhone && navigator.share) {
        try {
          await navigator.share({ text });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      if (isPhone) {
        window.location.href = `sms:?&body=${encodeURIComponent(text)}`;
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch {}
      setFallback(text);
    });
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={pending} className="btn btn-primary w-full">
        <ShareIcon size={18} />
        {pending ? "Getting it ready…" : "Send my people to family"}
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
