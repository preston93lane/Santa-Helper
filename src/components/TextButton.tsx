"use client";

import { useState, useTransition } from "react";
import { wishLinkFor } from "@/app/actions";
import { ChatIcon } from "./icons";

/** Opens the phone's Messages app with a private wish-list link already written */
export function TextButton({
  recipientId,
  name,
  phone,
  variant = "icon",
}: {
  recipientId: string;
  name: string;
  phone: string | null;
  fromName?: string | null;
  variant?: "icon" | "full";
}) {
  const [pending, start] = useTransition();
  const [fallback, setFallback] = useState<string | null>(null);

  function go() {
    start(async () => {
      const { link, hadList } = await wishLinkFor(recipientId);
      const first = name.trim().split(/\s+/)[0] || name;
      const body = hadList
        ? `Hi ${first}! I’m shopping again. Could you open your wish list below and tap whether you still want the things you added before? Add anything new too. It only takes a minute.\n\n${link}`
        : `Hi ${first}! I’m using an app to keep track of Christmas gifts this year. Could you open the link below and add a few gift ideas for yourself? Links or quick notes both work, and it only takes a minute.\n\n${link}`;
      const isPhone = /iPhone|iPad|Android/i.test(navigator.userAgent);
      if (isPhone) {
        // "?&body=" works on both iOS and Android
        window.location.href = `sms:${phone ?? ""}?&body=${encodeURIComponent(body)}`;
      } else {
        try {
          await navigator.clipboard.writeText(body);
        } catch {}
        setFallback(body);
      }
    });
  }

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={go}
          disabled={pending}
          aria-label={`Text ${name} a link to their wish list`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage hover:bg-line"
        >
          <ChatIcon />
        </button>
      ) : (
        <button type="button" onClick={go} disabled={pending} className="btn btn-primary w-full">
          <ChatIcon size={18} />
          {pending ? "Making link…" : `Text ${name} their wish-list link`}
        </button>
      )}
      {fallback && (
        <div role="status" className="card mt-3 p-4 text-sm">
          <p className="font-semibold">Copied. Paste this into a text to {name}:</p>
          <p className="mt-1 break-all text-body">{fallback}</p>
        </div>
      )}
    </>
  );
}
