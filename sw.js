// Service Worker: macht die App offline nutzbar.
// App-Dateien: zuerst Cache, im Hintergrund aktualisieren. Animationen sind Teil der App (keine Bilder von außen).
// GitHub-API (deine Daten) wird hier nicht zwischengespeichert, das macht die App selbst.
const VERSION = "v3";
const APP = `app-${VERSION}`;
const DATEIEN = [
  "./", "./index.html", "./styles.css", "./manifest.webmanifest",
  "./js/app.js", "./js/regeln.js", "./js/uebungen.js", "./js/daten.js", "./js/speicher.js", "./js/timer.js", "./js/figur.js", "./js/animationen.js",
  "./beispieldaten/tage.csv", "./beispieldaten/aktivitaeten.csv", "./beispieldaten/stand.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(APP).then(async (c) => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => alt);
    return alt || neu;
  }));
});
