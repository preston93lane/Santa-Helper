"use client";

import { useState, useTransition } from "react";
import { shareInviteFor } from "@/app/actions";
import { ShareIcon } from "./icons";

/** Makes a one-time invite so someone else can plan this person with you */
export function InviteButton({ recipientId, name }: { recipientId: string; name: string }) {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);

  function go() {
    start(async () => {
      const url = await shareInviteFor(recipientId);
      const text = `Want to plan ${name}’s gifts together? Open this to join: ${url}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: `Plan ${name}’s gifts`, text });
          return;
        } catch {}
      }
      try {
        await navigator.clipboard.writeText(text);
      } catch {}
      setLink(text);
    });
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={pending} className="btn btn-outline w-full">
        <ShareIcon size={18} />
        {pending ? "Making invite…" : "Plan together with someone"}
      </button>
      {link && (
        <p role="status" className="mt-2 break-all text-sm text-body">
          Copied. Send this to them: {link}
        </p>
      )}
    </div>
  );
}
