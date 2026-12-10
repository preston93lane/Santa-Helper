import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { firstName } from "@/lib/family";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = { title: "Add your birthday", robots: { index: false, follow: false } };

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("family_signup_info", { p_token: token });
  const info = data as { from: string } | null;

  if (!info)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
        <h1 className="display text-4xl">This link has expired</h1>
        <p className="text-body">Ask whoever sent it for a new one.</p>
      </main>
    );

  const from = firstName(info.from);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-4 py-6">
      <section className="rounded-[24px] bg-forest p-5">
        <h1 className="display text-4xl text-lime">Add your birthday</h1>
        <p className="mt-2 text-sm leading-relaxed text-lime-pale">
          {from} is keeping track of birthdays and gifts for the family. Fill this in once and you’re done. No app or account needed.
        </p>
      </section>
      <JoinForm token={token} from={from} />
    </main>
  );
}
