import { Submit } from "@/components/Submit";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/bits";
import { ManyFields } from "@/components/AddGiftForm";
import { boughtByOther, buyerOf } from "@/lib/buyers";
import { deleteGift, updateGift } from "@/app/actions";
import { loadAppData } from "@/lib/data";
import { formatDate, occasionKey } from "@/lib/occasions";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/status";

export default async function EditGift({ params, searchParams }: PageProps<"/gifts/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await loadAppData();
  const gift = data.gifts.find((g) => g.id === id);
  if (!gift) notFound();
  const back = typeof sp.back === "string" && sp.back.startsWith("/") ? sp.back : "/gifts";
  const current = gift.occasion_date ? occasionKey(gift.occasion_label, gift.occasion_date) : "";
  const options = data.occasions.filter((o) => (gift.recipient_id ? o.kind !== "game" : true));
  const hasCurrent = !current || options.some((o) => o.key === current);
  const buyer = gift.status !== "idea" ? buyerOf(gift, data.names, data.userId) : null;
  // someone else bought it: its arrived / wrapped steps are theirs, so there's no status to pick here
  const theirs = boughtByOther(gift, data.userId);
  const parent = gift.parent_id ? data.gifts.find((g) => g.id === gift.parent_id) : null;

  return (
    <main>
      <PageHeader title="Edit gift" back={back} />
      {(buyer || parent) && (
        <p className="mx-5 -mt-1 pb-3 text-sm text-body">
          {buyer && <>Bought by <span className="font-semibold text-ink">{buyer}</span></>}
          {parent && <>{buyer ? ", " : ""}one of several from “{parent.title}”</>}
        </p>
      )}
      <form action={updateGift} className="card mx-4 flex flex-col gap-3 p-5">
        <input type="hidden" name="id" value={gift.id} />
        <input type="hidden" name="back" value={back} />
        <label className="label" htmlFor="title">What is it?</label>
        <input id="title" name="title" className="field" defaultValue={gift.title} required maxLength={200} />
        <label className="label" htmlFor="url">Link</label>
        <input id="url" name="url" className="field" defaultValue={gift.url ?? ""} inputMode="url" placeholder="https://" />
        <div className={theirs ? "flex flex-col gap-2" : "grid grid-cols-2 gap-3"}>
          <div className="flex flex-col gap-2">
            <label className="label" htmlFor="price">Price</label>
            <input id="price" name="price" className="field" defaultValue={gift.price ?? ""} inputMode="decimal" placeholder="$" />
          </div>
          {theirs ? (
            <input type="hidden" name="status" value={gift.status} />
          ) : (
          <div className="flex flex-col gap-2">
            <label className="label" htmlFor="status">Status</label>
            <select id="status" name="status" className="field" defaultValue={gift.status}>
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          )}
        </div>
        {gift.recipient_id && (
          <>
            <label className="label" htmlFor="occasion">For which occasion?</label>
            <select id="occasion" name="occasion" className="field" defaultValue={current}>
              {gift.status === "idea" && <option value="">Any time (just an idea)</option>}
              {!hasCurrent && <option value={current}>{gift.occasion_label}</option>}
              {options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label} · {formatDate(o.date)}
                </option>
              ))}
            </select>
          </>
        )}
        {gift.recipient_id && gift.status === "idea" && !gift.parent_id && <ManyFields idPrefix="e" on={gift.want_many} count={gift.want_count} />}
        {gift.parent_id && (
          <>
            <label className="label" htmlFor="quantity">How many you bought</label>
            <input id="quantity" name="quantity" type="number" min={1} max={99} inputMode="numeric" className="field w-24" defaultValue={gift.quantity ?? 1} />
          </>
        )}
        <label className="label" htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" className="field" defaultValue={gift.notes ?? ""} maxLength={1000} placeholder="Size, color, where to buy…" />
        <Submit className="btn btn-primary mt-2">Save</Submit>
      </form>
      <form action={deleteGift} className="mx-4 mt-3">
        <input type="hidden" name="id" value={gift.id} />
        <input type="hidden" name="back" value={back} />
        <Submit className="btn w-full text-danger">Delete gift</Submit>
      </form>
    </main>
  );
}
