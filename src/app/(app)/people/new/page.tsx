import { PageHeader } from "@/components/bits";
import { PersonFields } from "@/components/PersonFields";
import { addPerson } from "@/app/actions";

export default function NewPerson() {
  return (
    <main>
      <PageHeader title="Add person" back="/" />
      <form action={addPerson} className="card mx-4 flex flex-col gap-3 p-5">
        <PersonFields />
        <button className="btn btn-primary mt-2">Add person</button>
      </form>
    </main>
  );
}
