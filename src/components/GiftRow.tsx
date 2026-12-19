import { Submit } from "@/components/Submit";
import Link from "next/link";
import { setGiftStatus } from "@/app/actions";
import { boughtByOther, buyerOf, buyersText, manySummary } from "@/lib/buyers";
import { money } from "@/lib/money";
import { STATUS_LABEL, nextStep, prevStep } from "@/lib/status";
import type { Gift } from "@/lib/types";
import { StatusPill } from "./bits";
import { LinkIcon } from "./icons";
import { RemoveGift } from "./RemoveGift";

/** What a row needs to say who bought what */
export type BuyerContext = {
  userId: string;
  names: Record<string, string>;
  gifts: Gift[];
  /** planned with someone else, so say who bought it even when it was you */
  shared: boolean;
};

function Hidden({ gift, back, occasionKey }: { gift: Gift; back: string; occasionKey?: string }) {
  return (
    <>
      <input type="hidden" name="id" value={gift.id} />
      <input type="hidden" name="from" value={gift.status} />
      <input type="hidden" name="back" value={back} />
      {occasionKey && <input type="hidden" name="occasion" value={occasionKey} />}
    </>
  );
}

export function GiftRow({
  gift,
  forWhom,
  occasionKey,
  back,
  showStatus = true,
  recipientName,
  ctx,
}: {
  gift: Gift;
  forWhom?: string;
  occasionKey?: string;
  back: string;
  showStatus?: boolean;
  recipientName?: string;
  ctx?: BuyerContext;
}) {
  const many = gift.want_many && gift.status === "idea" ? (ctx ? manySummary(gift, ctx.gifts, ctx.names, ctx.userId) : null) : null;
  const buyer = gift.status !== "idea" && ctx ? buyerOf(gift, ctx.names, ctx.userId) : null;
  // someone else bought it: just say so, their arrived / wrapped steps are theirs to track
  const theirs = ctx ? boughtByOther(gift, ctx.userId) : false;
  const showBuyer = buyer && (ctx?.shared || buyer !== "you");
  const qty = (gift.quantity ?? 1) > 1 ? `${gift.quantity} of them` : null;
  const meta = [forWhom && `For ${forWhom}`, qty, money(gift.price)].filter(Boolean).join(" · ");
  const wanted = gift.want_count ? `${gift.want_count} wanted` : "Any number welcome";

  return (
    <li className={`flex items-center gap-3 px-4 py-3 ${many?.full ? "opacity-70" : ""}`}>
      {/* Tapping anywhere on the gift's words opens it (the link stretches over this whole block), not just the title */}
      <div className="relative flex min-w-0 flex-1 flex-col justify-center self-stretch">
        <div className="flex items-center gap-2">
          <Link
            href={`/gifts/${gift.id}?back=${encodeURIComponent(back)}`}
            className="truncate text-[15px] font-semibold after:absolute after:-inset-y-3 after:inset-x-0 after:content-[''] hover:underline"
          >
            {gift.title}
          </Link>
          {gift.url && (
            <a href={gift.url} target="_blank" rel="noopener noreferrer" aria-label={`Open link for ${gift.title}`} className="relative z-[1] shrink-0 p-1 text-body hover:text-ink">
              <LinkIcon size={16} />
            </a>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-body">
          {meta && <span>{meta}</span>}
          {gift.added_by_recipient && (
            <span className="rounded-full bg-lime-pale px-2 py-0.5 font-semibold text-accent">Added by {recipientName ?? "them"}</span>
          )}
          {gift.status === "idea" && gift.carried_from && (
            <span className="rounded-full bg-sage px-2 py-0.5 font-semibold text-body">Left from {gift.carried_from}</span>
          )}
          {gift.status === "idea" && gift.wish_answer === "still" && (
            <span className="rounded-full bg-tree-bg px-2 py-0.5 font-semibold text-tree">Still wants it</span>
          )}
          {gift.status === "idea" && gift.wish_answer === "no" && (
            <span className="rounded-full bg-sage px-2 py-0.5 font-semibold text-body">Doesn’t need it now</span>
          )}
          {gift.want_many && gift.status === "idea" && (
            <span className="rounded-full bg-wrap-bg px-2 py-0.5 font-semibold text-wrap">
              {many?.full ? `All ${many.wanted} bought` : `More than one · ${wanted}`}
            </span>
          )}
          {showStatus && !theirs && <StatusPill status={gift.status} />}
          {theirs ? (
            <span className="rounded-full bg-sage px-2 py-0.5 font-semibold text-ink">Bought by {buyer}</span>
          ) : (
            showBuyer && <span className="font-semibold text-ink">Bought by {buyer}</span>
          )}
        </div>
        {many && many.bought > 0 && (
          <p className="mt-1 text-xs text-body">
            <span className="font-semibold text-ink">
              {many.bought} bought{many.left ? `, ${many.left} to go` : ""}
            </span>{" "}
            · {buyersText(many.buyers)}
          </p>
        )}
        {gift.notes && <p className="mt-1 line-clamp-2 text-xs text-body">{gift.notes}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        {gift.want_many && gift.status === "idea" ? (
          !many?.full && (
            <form action={setGiftStatus} className="flex items-center gap-1.5">
              <Hidden gift={gift} back={back} occasionKey={occasionKey} />
              <input type="hidden" name="to" value="needs_delivery" />
              <label className="sr-only" htmlFor={`qty-${gift.id}`}>
                How many you bought
              </label>
              <input
                id={`qty-${gift.id}`}
                name="qty"
                type="number"
                min={1}
                max={many?.left ?? 99}
                defaultValue={1}
                inputMode="numeric"
                className="field w-14 px-2 py-1.5 text-center text-sm"
              />
              <Submit className="btn btn-sm btn-secondary">I bought</Submit>
            </form>
          )
        ) : (
          !theirs && <StepButtons gift={gift} back={back} occasionKey={occasionKey} />
        )}
      </div>
      <RemoveGift id={gift.id} title={gift.title} back={back} />
    </li>
  );
}

/** One button for the gift's next step, plus a small back button in case of a mis-tap */
function StepButtons({ gift, back, occasionKey }: { gift: Gift; back: string; occasionKey?: string }) {
  const next = nextStep(gift.status);
  const prev = prevStep(gift.status);
  return (
    <div className="flex items-center gap-1.5">
      {prev && (
        <form action={setGiftStatus}>
          <Hidden gift={gift} back={back} occasionKey={occasionKey} />
          <input type="hidden" name="to" value={prev} />
          <Submit
            aria-label={`Move ${gift.title} back to ${STATUS_LABEL[prev]}`}
            title={`Back to ${STATUS_LABEL[prev]}`}
            className="btn btn-sm btn-secondary px-2"
          >
            <span aria-hidden>↶</span>
          </Submit>
        </form>
      )}
      {next ? (
        <form action={setGiftStatus}>
          <Hidden gift={gift} back={back} occasionKey={occasionKey} />
          <input type="hidden" name="to" value={next.to} />
          <Submit aria-label={`Mark ${gift.title} ${next.label.toLowerCase()}`} className="btn btn-sm btn-primary gap-1.5 whitespace-nowrap">
            <span aria-hidden className="inline-flex h-4 w-4 items-center justify-center rounded border border-current text-[11px] leading-none" />
            {next.label}
          </Submit>
        </form>
      ) : (
        <span className="px-2 text-xs font-semibold text-accent">Given ✓</span>
      )}
    </div>
  );
}
