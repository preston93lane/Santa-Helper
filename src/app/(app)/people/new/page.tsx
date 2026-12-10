import { Submit } from "@/components/Submit";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { PersonFields } from "@/components/PersonFields";
import { addPerson } from "@/app/actions";

export default function NewPerson() {
  return (
    <main>
      <PageHeader title="Add person" back="/" />
      <Link href="/people/family" className="mx-4 mb-2 flex flex-col gap-0.5 rounded-[24px] bg-tonal px-5 py-4 text-tonal-ink hover:bg-[#26493a]">
        <span className="text-lg font-semibold">Adding the whole family?</span>
        <span className="text-sm text-tonal-ink/80">Pick from your contacts, or send your list to family who use the app.</span>
      </Link>
      <div className="mx-4 mb-3 grid grid-cols-2 gap-2">
        <Link href="/people/import" className="card flex flex-col gap-0.5 p-4 hover:ring-2 hover:ring-lime">
          <span className="font-semibold">From contacts</span>
          <span className="text-xs text-body">Pick people or use a contact file</span>
        </Link>
        <Link href="/people/import-notes" className="card flex flex-col gap-0.5 p-4 hover:ring-2 hover:ring-lime">
          <span className="font-semibold">From notes</span>
          <span className="text-xs text-body">Gift ideas from Notes, Obsidian or text</span>
        </Link>
      </div>
      <form action={addPerson} className="card mx-4 flex flex-col gap-3 p-5">
        <PersonFields />
        <Submit className="btn btn-primary mt-2">Add person</Submit>
      </form>
    </main>
  );
}
