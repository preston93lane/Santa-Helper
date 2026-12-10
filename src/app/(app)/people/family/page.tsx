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
          <p className="text-xs font-semibold uppercase tracking-wide text-body">Easiest</p>
          <h2 className="text-lg font-semibold">Let them add themselves</h2>
          <p className="mt-1 text-sm text-body">
            Send one link to your family group text. Each person taps it and types their own name, birthday and number, plus their kids or partner. No app or account needed.
            They show up in your people as soon as they hit Save.
          </p>
        </div>
        <SendLink kind="signup" label="Text the family a sign-up link" />
      </section>

      <section className="card mx-4 mt-3 flex flex-col gap-3 p-5">
        <div>
          <h2 className="text-lg font-semibold">Give them your list</h2>
          <p className="mt-1 text-sm text-body">
            Already added everyone? Send this to a relative who uses Santa Helper. They tap the link, then one button copies everyone you’ve added, with birthdays and
            numbers, into their own list. They only get names and dates, never your gift ideas.
          </p>
        </div>
        <SendLink kind="share" label="Send my people to family" />
      </section>

      <section className="card mx-4 mt-3 flex flex-col gap-2 p-5">
        <h2 className="text-lg font-semibold">From your phone’s contacts</h2>
        <p className="text-sm text-body">Pick people straight from your contacts on Android, or bring in a contact file on iPhone.</p>
        <Link href="/people/import" className="btn btn-secondary">
          Import contacts
        </Link>
      </section>

      <details className="mx-4 mt-4 px-1 text-sm text-body">
        <summary className="cursor-pointer font-semibold">Turn off an old link</summary>
        <p className="mt-2">Anyone with the old link can’t use it any more. The next time you send it, a new link is made.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <form action={resetFamilyLink}>
            <input type="hidden" name="which" value="signup" />
            <button className="btn btn-secondary btn-sm">New sign-up link</button>
          </form>
          <form action={resetFamilyLink}>
            <input type="hidden" name="which" value="share" />
            <button className="btn btn-secondary btn-sm">New share link</button>
          </form>
        </div>
      </details>
    </main>
  );
}
