import { PageHeader } from "@/components/bits";
import { loadAppData } from "@/lib/data";
import { ContactImport } from "./ContactImport";

export default async function ImportContacts() {
  const data = await loadAppData();
  return (
    <main>
      <PageHeader title="Import contacts" back="/people/new" />
      <section className="card mx-4 flex flex-col gap-2 p-5 text-sm">
        <h2 className="font-semibold">On Android, tap Pick from my contacts. On iPhone, get a contact file:</h2>
        <ul className="ml-4 list-disc space-y-1 text-body">
          <li>
            <strong className="text-ink">iPhone, one person:</strong> Contacts › open the person › Share Contact › Save to Files.
          </li>
          <li>
            <strong className="text-ink">iPhone, a group:</strong> Contacts › Lists › touch and hold a list › Export › Save to Files.
          </li>
          <li>
            <strong className="text-ink">Android:</strong> Contacts › select people › Share › save the .vcf file.
          </li>
        </ul>
        <p className="text-body">We keep their name, birthday, anniversary, mobile number and photo. Nothing is added until you choose who to add.</p>
      </section>
      <div className="mx-4 mt-3">
        <ContactImport existing={data.recipients.map((r) => r.name)} />
      </div>
    </main>
  );
}
