"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError(error.message);
    else router.replace(next);
  }

  if (sent)
    return (
      <div className="flex flex-col gap-3">
        <p className="text-lg font-semibold">Check your email</p>
        <p className="text-sm text-body">
          We sent a sign-in link to <strong className="text-ink">{email}</strong>. Open it on this device.
        </p>
        <form onSubmit={verify} className="mt-2 flex flex-col gap-2">
          <label className="label" htmlFor="code">Or type the code from the email</label>
          <input id="code" className="field tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={10} />
          <button className="btn btn-outline" disabled={busy || code.trim().length < 6}>
            Sign in with code
          </button>
        </form>
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        <button type="button" onClick={() => setSent(false)} className="text-sm font-semibold text-forest underline">
          Use a different email
        </button>
      </div>
    );

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      <label className="label" htmlFor="email">Email</label>
      <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Sending…" : "Email me a sign-in link"}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      <p className="text-xs text-body">No password. New here? The same link creates your account.</p>
    </form>
  );
}
