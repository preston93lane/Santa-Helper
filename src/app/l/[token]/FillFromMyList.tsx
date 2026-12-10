"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { fillFromMyList } from "@/app/mylist-actions";
import { StarIcon } from "@/components/icons";

/** Signed-in visitors can fill this request from their own wish list in one tap */
export function FillFromMyList({ token, count }: { token: string; count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function go() {
    start(async () => {
      const r = await fillFromMyList(token);
      setMsg(r.error ? r.error : r.added ? `Added ${r.added} from your wish list` : "Everything on your wish list is already here");
      router.refresh();
    });
  }

  return (
    <section className="card flex flex-col gap-2 p-4">
      <button type="button" onClick={go} disabled={pending} className="btn btn-primary w-full">
        <StarIcon size={18} />
        {pending ? "Adding…" : `Add my wish list (${count})`}
      </button>
      <p className="text-xs text-body">Copies everything from your wish list in Santa Helper. You can still add more below.</p>
      {msg && (
        <p role="status" className="text-sm font-semibold text-forest">
          {msg}
        </p>
      )}
    </section>
  );
}
