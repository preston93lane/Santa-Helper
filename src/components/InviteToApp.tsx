"use client";

import { useState, useTransition } from "react";
import { myListLink } from "@/app/mylist-actions";
import { formatInvite } from "@/lib/mylist";
import { ChatIcon } from "./icons";

/** Opens Messages with an invite to Santa Helper already written; you pick who it goes to */
export function InviteToApp({ className = "btn btn-primary w-full" }: { className?: string }) {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const body = formatInvite(await myListLink());
      if (/iPhone|iPad|Android/i.test(navigator.userAgent)) {
        // no number, so Messages asks who to send it to; "?&body=" works on both iOS and Android
        window.location.href = `sms:?&body=${encodeURIComponent(body)}`;
        return;
      }
      try {
        await navigator.clipboard.writeText(body);
      } catch {}
      setFallback(body);
    });
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={pending} className={className}>
        <ChatIcon size={18} />
        {pending ? "Getting it ready…" : "Invite people to join Santa Helper"}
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
