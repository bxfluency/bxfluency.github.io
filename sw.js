/* Stimulus Studio offline support: keeps the app and its fonts on this device so it opens with no internet.
   The app page is checked for updates every time it opens with internet. */
const CACHE = "ss-shell-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "ss-fonts").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
      /* newest app when online, saved copy when offline or very slow */
      e.respondWith((async () => {
        const c = await caches.open(CACHE);
        try {
          const r = await Promise.race([fetch(req, { cache: "no-cache" }), timeout(6000)]);
          if (r && r.ok) { c.put("./index.html", r.clone()); c.put("./", r.clone()); }
          return r;
        } catch (err) {
          return (await c.match("./index.html")) || (await c.match("./")) || Response.error();
        }
      })());
      return;
    }
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone())); return r; })));
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open("ss-fonts").then(async c => {
      const m = await c.match(req); if (m) return m;
      const r = await fetch(req); if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r;
    }));
  }
});
