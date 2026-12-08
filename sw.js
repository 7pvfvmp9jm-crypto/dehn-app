// Service Worker: macht die App offline nutzbar.
// App-Dateien: zuerst Cache, im Hintergrund aktualisieren. Übungsbilder: einmal laden, dann aus dem Cache.
// GitHub-API (deine Daten) wird hier nicht zwischengespeichert, das macht die App selbst.
const VERSION = "v2";
const APP = `app-${VERSION}`;
const BILDER = "bilder-v1";
const DATEIEN = [
  "./", "./index.html", "./styles.css", "./manifest.webmanifest",
  "./js/app.js", "./js/regeln.js", "./js/uebungen.js", "./js/daten.js", "./js/speicher.js", "./js/timer.js",
  "./beispieldaten/tage.csv", "./beispieldaten/aktivitaeten.csv", "./beispieldaten/stand.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== APP && k !== BILDER) await caches.delete(k);
    await self.clients.claim();
    // Alle Übungsbilder vorab laden, damit die Routine auch offline Bilder zeigt
    try {
      const { UEBUNGEN } = await import("./js/uebungen.js");
      const c = await caches.open(BILDER);
      for (const src of UEBUNGEN.flatMap((u) => u.bild || [])) {
        if (!(await c.match(src))) {
          const r = await fetch(src, { mode: "no-cors" }).catch(() => null);
          if (r) await c.put(src, r);
        }
      }
    } catch { /* offline beim ersten Start: Bilder kommen später */ }
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.hostname === "huggingface.co" || url.hostname.endsWith(".hf.co")) {
    e.respondWith(caches.open(BILDER).then(async (c) => (await c.match(e.request.url)) ||
      fetch(e.request).then((r) => { c.put(e.request.url, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(APP).then(async (c) => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => alt);
    return alt || neu;
  }));
});
