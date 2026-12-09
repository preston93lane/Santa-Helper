import { LoginForm } from "./LoginForm";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/";
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="rounded-[24px] bg-forest p-6">
        <p className="text-sm font-semibold text-lime-mid">Santa Helper</p>
        <h1 className="display mt-2 text-5xl text-lime">Every gift, sorted.</h1>
        <p className="mt-3 text-sm text-lime-pale">Lists and ideas for everyone you shop for, from first idea to under the tree.</p>
      </div>
      <div className="card p-6">
        <LoginForm next={next} />
      </div>
      {sp.error && (
        <p role="alert" className="text-center text-sm font-semibold text-danger">
          That sign-in link didn’t work. Try sending a new one.
        </p>
      )}
    </main>
  );
}
