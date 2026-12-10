import type { Metadata } from "next";

export const metadata: Metadata = { title: "Almost there", robots: { index: false, follow: false } };

/** Shown in Safari when the sign-in link was asked for from the home-screen app */
export default function Handoff() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 text-center">
      <div className="rounded-[24px] bg-forest p-6">
        <h1 className="display text-4xl text-lime">Almost there</h1>
        <p className="mt-3 text-sm text-lime-pale">Go back to the Santa Helper app on your home screen. It finishes signing you in by itself.</p>
      </div>
      <p className="text-sm text-body">You can close this Safari tab.</p>
    </main>
  );
}
