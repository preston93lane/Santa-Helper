import type { Metadata } from "next";
import Link from "next/link";
import { PeoplePicker } from "@/components/PeoplePicker";
import { firstName } from "@/lib/family";
import type { ImportedContact } from "@/lib/import/vcard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Add family", robots: { index: false, follow: false } };

export default async function SharedPeoplePage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data }, { data: mine }] = await Promise.all([supabase.rpc("people_for_token", { p_token: token }), supabase.from("recipients").select("name")]);
  const shared = data as { from: string; people: ImportedContact[] } | null;

  if (!shared)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it for a new one.</p>
      </main>
    );

  const from = firstName(shared.from);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">{from}’s people</h1>
        <p className="mt-2 text-sm leading-relaxed text-lime-pale">
          Tap the button at the bottom to add them to your list, with their birthdays and numbers. Uncheck anyone you don’t buy for.
        </p>
      </section>
      <PeoplePicker contacts={shared.people} existing={(mine ?? []).map((r) => r.name)} />
      <Link href="/" className="text-center text-sm font-semibold text-forest underline">
        Skip for now
      </Link>
    </main>
  );
}
