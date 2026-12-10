import { Submit } from "@/components/Submit";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { resetFamilyLink } from "@/app/family-actions";
import { SendLink } from "./SendLink";

export default function AddFamily() {
  return (
    <main className="pb-6">
      <PageHeader title="Add your family" back="/people/new" />

      <section className="card mx-4 flex flex-col gap-3 p-5">
        <div>
          <h2 className="text-lg font-semibold">Give them your list</h2>
          <p className="mt-1 text-sm text-body">
            Already added everyone? Send this to a relative who uses Santa Helper. They tap the link, then one button copies everyone you’ve added, with birthdays and
            numbers, into their own list. They only get names and dates, never your gift ideas.
          </p>
        </div>
        <SendLink />
      </section>

      <section className="card mx-4 mt-3 flex flex-col gap-2 p-5">
        <h2 className="text-lg font-semibold">From your phone’s contacts</h2>
        <p className="text-sm text-body">Pick people straight from your contacts on Android, or bring in a contact file on iPhone.</p>
        <Link href="/people/import" className="btn btn-secondary">
          Import contacts
        </Link>
      </section>

      <details className="mx-4 mt-4 px-1 text-sm text-body">
        <summary className="cursor-pointer font-semibold">Turn off the old share link</summary>
        <p className="mt-2">Anyone with the old link can’t use it any more. The next time you send it, a new link is made.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <form action={resetFamilyLink}>
            <Submit className="btn btn-secondary btn-sm">New share link</Submit>
          </form>
        </div>
      </details>
    </main>
  );
}
