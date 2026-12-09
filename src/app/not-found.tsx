import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-5 text-center">
      <h1 className="display text-4xl">Not found</h1>
      <p className="text-body">This page doesn’t exist, or it isn’t shared with you.</p>
      <Link href="/" className="btn btn-primary mx-auto">Go home</Link>
    </main>
  );
}
