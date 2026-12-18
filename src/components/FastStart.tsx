"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const SIGNED_OUT_PAGES = ["/login", "/auth"];

/**
 * Turns on the service worker (public/sw.js) that opens the app instantly from the home page
 * kept on the phone, then swaps in fresh data as soon as the server answers. Shows a small
 * "Updating" note until then, so nobody acts on an old copy without knowing.
 */
export function FastStart() {
  const router = useRouter();
  const path = usePathname();
  const note = useRef<HTMLDivElement>(null);
  const showNote = (on: boolean) => {
    if (note.current) note.current.hidden = !on;
  };

  // Register once. Skipped while developing so pages always come straight from the server.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(BUILD)}`, { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);

  // Signed out (or about to sign in as someone else): forget the kept home page.
  useEffect(() => {
    if (!SIGNED_OUT_PAGES.some((p) => path.startsWith(p))) return;
    navigator.serviceWorker?.controller?.postMessage({ type: "forget" });
    if ("caches" in window) caches.delete("pages").catch(() => {});
  }, [path]);

  // Was this page opened from the kept copy? Then get the fresh one.
  useEffect(() => {
    const kept = document.querySelector('meta[name="sh-kept"]');
    if (!kept) return;
    kept.remove();
    showNote(true);
    let finished = false;
    const finish = (signedOut?: boolean) => {
      if (finished) return;
      finished = true;
      if (signedOut) {
        window.location.replace("/login");
        return;
      }
      router.refresh();
      // router.refresh has no promise; give the fresh page a moment to land before hiding the note
      setTimeout(() => showNote(false), 600);
    };
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return finish();
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      const state = e.data?.state;
      // "live": the worker restarted and lost track of its background load; just refresh
      if (state === "fresh" || state === "live") finish(e.data.signedOut);
    };
    sw.postMessage({ type: "hello", url: window.location.href }, [channel.port2]);
    // never leave the page waiting on the worker
    const t = setTimeout(() => finish(), 8000);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <div
      ref={note}
      hidden
      role="status"
      className="pointer-events-none fixed left-1/2 top-[max(env(safe-area-inset-top),8px)] z-50 -translate-x-1/2 rounded-full border border-line bg-[#141d18] px-3 py-1 text-xs font-semibold text-body"
    >
      Updating…
    </div>
  );
}
