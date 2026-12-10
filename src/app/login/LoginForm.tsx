"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Remember that a code was sent, so leaving the app to check email doesn't lose the code box
const KEY = "santa-helper:pending-sign-in";

/** True when opened from the home screen, where email links open in Safari instead of the app */
function isHomeScreenApp() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [homeScreen, setHomeScreen] = useState(false);
  // id shared with the email link, so a link opened in Safari can hand its sign-in back here
  const handoff = useRef<string | null>(null);

  useEffect(() => {
    // read browser-only state after mount, so server and client render the same first
    /* eslint-disable react-hooks/set-state-in-effect */
    setHomeScreen(isHomeScreenApp());
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { email: string; at: number; h?: string } | null;
      if (saved && Date.now() - saved.at < 60 * 60 * 1000) {
        handoff.current = saved.h ?? null;
        setEmail(saved.email);
        setSent(true);
      }
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  async function send(e?: { preventDefault(): void }) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const h = crypto.randomUUID();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}&h=${h}` },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ email: email.trim(), at: Date.now(), h }));
    } catch {}
    handoff.current = h;
    setSent(true);
  }

  // While waiting, check whether the email link was opened in Safari and passed its sign-in back
  useEffect(() => {
    if (!sent) return;
    let stop = false;
    const check = async () => {
      const h = handoff.current;
      if (stop || !h || document.visibilityState !== "visible") return;
      const supabase = createClient();
      const { data: code } = await supabase.rpc("take_sign_in_handoff", { p_id: h });
      if (stop || typeof code !== "string" || !code) return;
      stop = true;
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        setError("That link has expired. Send a new code.");
        return;
      }
      try {
        localStorage.removeItem(KEY);
      } catch {}
      router.replace(next);
      router.refresh();
    };
    check();
    const timer = window.setInterval(check, 2500);
    document.addEventListener("visibilitychange", check);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [sent, next, router]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s/g, ""), type: "email" });
    setBusy(false);
    if (error) {
      setError(/expired|invalid/i.test(error.message) ? "That code didn’t work. Check it, or send a new one." : error.message);
      return;
    }
    try {
      localStorage.removeItem(KEY);
    } catch {}
    router.replace(next);
    router.refresh();
  }

  function startOver() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    setSent(false);
    setCode("");
    setError(null);
  }

  if (sent)
    return (
      <div className="flex flex-col gap-3">
        <p className="text-lg font-semibold">Check your email</p>
        <p className="text-sm text-body">
          We sent a sign-in code to <strong className="text-ink">{email}</strong>.
          {homeScreen
            ? " Tap the link in the email, then come back here and you’ll be signed in. Or type the code if the email has one."
            : " Type it in below, or tap the link in the email on this device."}
        </p>
        <form onSubmit={verify} className="mt-1 flex flex-col gap-2">
          <label className="label" htmlFor="code">Code from the email</label>
          <input
            id="code"
            className="field text-center text-2xl font-semibold tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={12}
          />
          <button className="btn btn-primary" disabled={busy || code.replace(/\s/g, "").length < 6}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        <div className="flex justify-between gap-2 text-sm font-semibold text-accent">
          <button type="button" onClick={startOver} className="underline">
            Use a different email
          </button>
          <button type="button" onClick={() => send()} disabled={busy} className="underline">
            Send a new code
          </button>
        </div>
      </div>
    );

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      <label className="label" htmlFor="email">Email</label>
      <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Sending…" : "Email me a sign-in code"}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
      <p className="text-xs text-body">No password. New here? The same code creates your account.</p>
    </form>
  );
}
