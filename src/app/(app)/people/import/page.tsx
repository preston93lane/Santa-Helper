import { PageHeader } from "@/components/bits";
import { loadAppData } from "@/lib/data";
import { ContactImport } from "./ContactImport";
import { IphoneGuide } from "./IphoneGuide";

export default async function ImportContacts() {
  const data = await loadAppData();
  return (
    <main className="pb-6">
      <PageHeader title="Import contacts" back="/people/new" />
      <div className="mx-4">
        <ContactImport existing={data.recipients.map((r) => r.name)} />
        <p className="mt-2 px-1 text-sm text-body">We keep their name, birthday, anniversary, mobile number and photo. Nothing is added until you choose who to add.</p>
      </div>

      <details open className="mx-4 mt-5">
        <summary className="cursor-pointer px-1 text-lg font-semibold">On iPhone: add everyone at once</summary>
        <p className="mt-1 mb-3 px-1 text-sm text-body">Takes about two minutes. You make a list in the Contacts app, save it as one file, then pick that file here.</p>
        <IphoneGuide />
      </details>

      <details className="mx-4 mt-4 px-1 text-sm text-body">
        <summary className="cursor-pointer font-semibold text-ink">On Android</summary>
        <p className="mt-2">
          Tap <b>Pick from my contacts</b> at the top and tick the people you want. If you don’t see that button, open Contacts, select people, tap Share, and save the
          .vcf file, then tap Choose contact file.
        </p>
      </details>
      <details className="mx-4 mt-3 px-1 text-sm text-body">
        <summary className="cursor-pointer font-semibold text-ink">Just one person on iPhone</summary>
        <p className="mt-2">Contacts › open the person › Share Contact › Save to Files, then tap Choose contact file.</p>
      </details>
    </main>
  );
}
