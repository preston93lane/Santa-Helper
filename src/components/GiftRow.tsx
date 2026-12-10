import { Submit } from "@/components/Submit";
import Link from "next/link";
import { setGiftStatus } from "@/app/actions";
import { money } from "@/lib/money";
import { nextMoves } from "@/lib/status";
import type { Gift } from "@/lib/types";
import { StatusPill } from "./bits";
import { LinkIcon } from "./icons";
import { RemoveGift } from "./RemoveGift";

export function GiftRow({
  gift,
  forWhom,
  occasionKey,
  back,
  showStatus = true,
  recipientName,
}: {
  gift: Gift;
  forWhom?: string;
  occasionKey?: string;
  back: string;
  showStatus?: boolean;
  recipientName?: string;
}) {
  const moves = nextMoves(gift.status);
  const meta = [forWhom && `For ${forWhom}`, money(gift.price)].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link href={`/gifts/${gift.id}?back=${encodeURIComponent(back)}`} className="truncate text-[15px] font-semibold hover:underline">
            {gift.title}
          </Link>
          {gift.url && (
            <a href={gift.url} target="_blank" rel="noopener noreferrer" aria-label={`Open link for ${gift.title}`} className="shrink-0 text-body hover:text-ink">
              <LinkIcon size={16} />
            </a>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-body">
          {meta && <span>{meta}</span>}
          {gift.added_by_recipient && (
            <span className="rounded-full bg-lime-pale px-2 py-0.5 font-semibold text-accent">Added by {recipientName ?? "them"}</span>
          )}
          {showStatus && <StatusPill status={gift.status} />}
        </div>
        {gift.notes && <p className="mt-1 line-clamp-2 text-xs text-body">{gift.notes}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        {moves.map((m, i) => (
          <form key={m.to} action={setGiftStatus}>
            <input type="hidden" name="id" value={gift.id} />
            <input type="hidden" name="to" value={m.to} />
            <input type="hidden" name="back" value={back} />
            {occasionKey && <input type="hidden" name="occasion" value={occasionKey} />}
            <Submit className={`btn btn-sm w-full ${i === 0 && gift.status !== "idea" ? "btn-primary" : "btn-secondary"}`}>{m.label}</Submit>
          </form>
        ))}
      </div>
      <RemoveGift id={gift.id} title={gift.title} back={back} />
    </li>
  );
}
