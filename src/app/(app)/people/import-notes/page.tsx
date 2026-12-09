import { PageHeader } from "@/components/bits";
import { loadAppData } from "@/lib/data";
import { NotesImport } from "./NotesImport";

export default async function ImportNotes() {
  const data = await loadAppData();
  return (
    <main>
      <PageHeader title="Import notes" back="/people/new" />
      <section className="card mx-4 flex flex-col gap-2 p-5 text-sm">
        <h2 className="font-semibold">Bring in gift ideas you already wrote down</h2>
        <ul className="ml-4 list-disc space-y-1 text-body">
          <li>
            <strong className="text-ink">Apple Notes:</strong> open the note › Share › Export as Markdown › Save to Files. Or copy the text and paste it below.
          </li>
          <li>
            <strong className="text-ink">Obsidian and other Markdown apps:</strong> pick the .md files.
          </li>
          <li>
            <strong className="text-ink">Also works with</strong> .txt files, saved web pages (.html) and Google Keep exports (.json).
          </li>
        </ul>
        <p className="text-body">
          A heading or a line like “Mom:” starts a person, and each line or bullet under it becomes an idea. Links and prices like $25 are picked up. You check everything before it’s added.
        </p>
      </section>
      <div className="mx-4 mt-3">
        <NotesImport people={data.recipients.map((r) => ({ id: r.id, name: r.name }))} />
      </div>
    </main>
  );
}
