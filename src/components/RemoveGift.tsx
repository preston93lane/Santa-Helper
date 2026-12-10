"use client";

import { Submit } from "@/components/Submit";
import { useState } from "react";
import { deleteGift } from "@/app/actions";
import { TrashIcon } from "./icons";

/** Trash button on a gift row. The first tap asks, the second removes. */
export function RemoveGift({ id, title, back }: { id: string; title: string; back: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={`Remove ${title}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-body hover:bg-black/5 hover:text-danger"
      >
        <TrashIcon size={18} />
      </button>
    );
  }
  return (
    <form action={deleteGift} className="flex shrink-0 flex-col gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <Submit className="btn btn-sm w-full bg-danger text-night">Remove</Submit>
      <button type="button" onClick={() => setAsking(false)} className="btn btn-sm btn-secondary w-full">
        Keep
      </button>
    </form>
  );
}
