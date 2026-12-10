import { Submit } from "@/components/Submit";
import Link from "next/link";
import { acceptInvite } from "@/app/actions";
import { createClient, currentUserId } from "@/lib/supabase/server";

export default async function InvitePage({ params, searchParams }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const userId = await currentUserId(supabase);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <section className="rounded-[24px] bg-forest p-6">
        <p className="text-sm font-semibold text-lime-mid">Santa Helper</p>
        <h1 className="display mt-2 text-4xl text-lime">You’re invited to plan gifts together</h1>
        <p className="mt-3 text-sm text-body">You’ll both see and edit this person’s gift list, so nobody buys the same thing twice. Your own lists stay private.</p>
      </section>
      {sp.error && (
        <p role="alert" className="card p-4 text-sm font-semibold text-danger">
          {String(sp.error)}
        </p>
      )}
      {userId ? (
        <form action={acceptInvite}>
          <input type="hidden" name="token" value={token} />
          <Submit className="btn btn-primary w-full">Join</Submit>
        </form>
      ) : (
        <Link href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`} className="btn btn-primary w-full">
          Sign in to join
        </Link>
      )}
    </main>
  );
}
