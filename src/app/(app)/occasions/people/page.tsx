import { notFound } from "next/navigation";
import { PageHeader } from "@/components/bits";
import { hasGuestList, isOn, loadAppData, pickOccasion } from "@/lib/data";
import { formatDate, giftInOccasion } from "@/lib/occasions";
import { GuestList } from "./GuestList";

export default async function OccasionPeople({ searchParams }: PageProps<"/occasions/people">) {
  const data = await loadAppData();
  const sp = await searchParams;
  const occ = pickOccasion(data, sp.o);
  if (!occ || !hasGuestList(occ)) notFound();
  const back = typeof sp.back === "string" && sp.back.startsWith("/") ? sp.back : `/?o=${encodeURIComponent(occ.key)}`;
  const people = data.recipients
    .map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      photo: r.photo,
      on: isOn(data, r.id, occ),
      gifts: data.gifts.filter((g) => g.recipient_id === r.id && g.occasion_date && giftInOccasion(g, occ)).length,
    }))
    .sort((a, b) => Number(b.on) - Number(a.on) || a.name.localeCompare(b.name));

  return (
    <main>
      <PageHeader title="Who’s on the list" back={back} />
      <p className="mx-5 -mt-1 mb-3 text-sm text-body">
        {occ.label} · {formatDate(occ.date)}. Only checked people show up for this occasion. Their gifts and ideas are kept either way.
      </p>
      <div className="mx-4">
        <GuestList label={occ.label} people={people} back={back} />
      </div>
    </main>
  );
}
