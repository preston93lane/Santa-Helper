"use client";

import { useState, useSyncExternalStore } from "react";
import { PeoplePicker } from "@/components/PeoplePicker";
import { parseVCards, type ImportedContact } from "@/lib/import/vcard";

// Chrome on Android can open the phone's own contact list (the Contact Picker API). iPhone can't yet.
type PickedContact = { name?: string[]; tel?: string[]; icon?: Blob[] };
type ContactsManager = { select(props: string[], opts: { multiple: boolean }): Promise<PickedContact[]>; getProperties?(): Promise<string[]> };
const contactsApi = () => (typeof navigator !== "undefined" ? (navigator as Navigator & { contacts?: ContactsManager }).contacts : undefined);

const blobToDataUrl = (b: Blob) =>
  new Promise<string | null>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === "string" ? r.result : null);
    r.onerror = () => resolve(null);
    r.readAsDataURL(b);
  });

export function ContactImport({ existing }: { existing: string[] }) {
  const [contacts, setContacts] = useState<ImportedContact[] | null>(null);
  const [batch, setBatch] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const canPick = useSyncExternalStore(
    () => () => {},
    () => !!contactsApi(),
    () => false,
  );

  function show(list: ImportedContact[], empty: string) {
    if (!list.length) {
      setError(empty);
      setContacts(null);
      return;
    }
    setError(null);
    setContacts(list);
    setBatch((b) => b + 1);
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const all: ImportedContact[] = [];
    for (const f of Array.from(files)) all.push(...parseVCards(await f.text()));
    show(all, "No contacts found in that file. It should be a .vcf contact card.");
  }

  async function pick() {
    try {
      const api = contactsApi()!;
      const offered = (await api.getProperties?.().catch(() => null)) ?? ["name", "tel"];
      const props = ["name", "tel", ...(offered.includes("icon") ? ["icon"] : [])];
      const picked = (await api.select(props, { multiple: true })) ?? [];
      const contacts = await Promise.all(
        picked.map(async (c) => ({
          name: (c.name?.[0] ?? "").trim().slice(0, 80),
          phone: (c.tel?.[0] ?? "").replace(/[^\d+]/g, "").slice(0, 30) || null,
          birthday: null,
          anniversary: null,
          photo: c.icon?.[0] ? await blobToDataUrl(c.icon[0]) : null,
        })),
      );
      show(
        contacts.filter((c) => c.name),
        "No one was picked.",
      );
    } catch {
      setError("Couldn’t open your contacts. Try the file option below.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {canPick && (
        <button type="button" onClick={pick} className="btn btn-primary w-full">
          Pick from my contacts
        </button>
      )}
      <label className={`btn ${canPick ? "btn-secondary" : "btn-primary"} w-full cursor-pointer`}>
        Choose contact file (.vcf)
        <input type="file" accept=".vcf,.vcard,text/vcard,text/x-vcard" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {contacts && <PeoplePicker key={batch} contacts={contacts} existing={existing} />}
    </div>
  );
}
