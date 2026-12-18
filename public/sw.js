/*
 * Santa Helper service worker: opens the app instantly.
 *
 * Opening the app used to wait on the server every time (wake up, refresh your sign-in, load
 * your lists), which took 4 to 5 seconds. Now the home page you saw last time is kept on the
 * phone and shown right away, while a fresh copy loads in the background. When it arrives the
 * page swaps in the new data (components/FastStart.tsx asks for it and refreshes).
 *
 * Only the home page ("/") is kept. Every other page, form and save goes to the server as before.
 * Signing out (or landing on the sign-in page) deletes the kept copy.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const PAGES = "pages";
const STATIC = `static-${VERSION}`;
const MAX_AGE = 14 * 86400 * 1000; // don't show a copy older than two weeks

// url -> promise of { signedOut } for the background refresh of a page that was served from the phone
const pending = new Map();

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("static-") && key !== STATIC) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

const isHome = (url) => url.origin === self.location.origin && url.pathname === "/";

async function fetchAndKeep(request) {
  const res = await fetch(request.url, { credentials: "same-origin", redirect: "manual", cache: "no-store" });
  const cache = await caches.open(PAGES);
  if (res.type === "opaqueredirect" || res.status === 401 || res.status === 403) {
    // signed out: forget the page so nobody sees it again
    await cache.delete(request.url);
    return { res, signedOut: true };
  }
  const type = res.headers.get("content-type") || "";
  if (res.ok && type.includes("text/html")) {
    // mark the kept copy, so the page knows it may be out of date even if this worker restarted
    const html = (await res.clone().text()).replace("<head>", '<head><meta name="sh-kept" content="1">');
    const copy = new Response(html, {
      status: res.status,
      headers: { "content-type": type, "x-kept-at": String(Date.now()) },
    });
    await cache.put(request.url, copy);
  }
  return { res, signedOut: false };
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Built JS, CSS and fonts never change for a given address. Keeping them means a kept home
  // page still works after a new version of the app goes live.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (req.mode !== "navigate" || !isHome(url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(PAGES);
      const kept = await cache.match(req.url);
      const keptAt = Number(kept?.headers.get("x-kept-at") || 0);
      if (kept && Date.now() - keptAt < MAX_AGE) {
        const refresh = fetchAndKeep(req).then(
          ({ signedOut }) => ({ signedOut }),
          () => ({ signedOut: false, offline: true }),
        );
        pending.set(req.url, refresh);
        event.waitUntil(refresh.finally(() => setTimeout(() => pending.delete(req.url), 60_000)));
        return kept;
      }
      try {
        // the real response, including a redirect to sign in
        return (await fetchAndKeep(req)).res;
      } catch {
        return kept || fetch(req);
      }
    })(),
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  const port = event.ports && event.ports[0];
  if (msg.type === "forget") {
    event.waitUntil(caches.delete(PAGES));
    return;
  }
  if (msg.type === "hello" && port) {
    const refresh = pending.get(msg.url);
    if (!refresh) {
      port.postMessage({ state: "live" });
      return;
    }
    pending.delete(msg.url);
    port.postMessage({ state: "kept" });
    event.waitUntil(refresh.then((r) => port.postMessage({ state: "fresh", ...r })));
  }
});
