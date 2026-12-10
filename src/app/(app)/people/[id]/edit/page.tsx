import { Submit } from "@/components/Submit";
import { notFound } from "next/navigation";
import { Avatar, PageHeader } from "@/components/bits";
import { PersonFields } from "@/components/PersonFields";
import { deletePerson, leavePerson, resetWishLink, updatePerson } from "@/app/actions";
import { loadAppData } from "@/lib/data";

export default async function EditPerson({ params }: PageProps<"/people/[id]/edit">) {
  const { id } = await params;
  const data = await loadAppData();
  const r = data.recipients.find((x) => x.id === id);
  if (!r) notFound();
  const owner = r.owner_id === data.userId;
  return (
    <main>
      <PageHeader title={`Edit ${r.name}`} back={`/people/${r.id}`} />
      <form action={updatePerson} className="card mx-4 flex flex-col gap-3 p-5">
        <input type="hidden" name="id" value={r.id} />
        <PersonFields r={r} />
        {r.photo && (
          <label className="flex items-center gap-3 text-sm">
            <Avatar name={r.name} color={r.color} photo={r.photo} size={40} />
            <input type="checkbox" name="remove_photo" className="h-5 w-5" />
            Remove photo
          </label>
        )}
        <Submit className="btn btn-primary mt-2">Save</Submit>
      </form>
      <div className="card mx-4 mt-3 flex flex-col gap-3 p-5">
        <h2 className="font-semibold">Wish-list link</h2>
        <p className="text-sm text-body">If the link got passed around, turn it off. The next text you send makes a new one. Things {r.name} already added stay.</p>
        <form action={resetWishLink}>
          <input type="hidden" name="id" value={r.id} />
          <Submit className="btn btn-outline w-full">Turn off the old link</Submit>
        </form>
      </div>
      <form action={owner ? deletePerson : leavePerson} className="mx-4 mt-3">
        <input type="hidden" name="id" value={r.id} />
        <Submit className="btn w-full text-danger">{owner ? `Delete ${r.name} and all their gifts` : `Stop planning ${r.name} with others`}</Submit>
      </form>
    </main>
  );
}
