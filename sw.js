/* Cała aplikacja z pamięci telefonu (działa bez zasięgu). Po każdej zmianie plików podbij V. */
const V = "paliwo-13";
const FILES = ["./", "app.css", "app.js", "calc.js", "merge.js", "cloud.js", "stacje.js", "droga.js", "link.js", "dane.js", "marki.js", "jezyk.js", "slownik.js", "slownik-mapa.js", "miejsca.js", "mapa.js", "mapa.css", "granice.json", "mountained.js", "manifest.webmanifest", "icon.svg", "icon-192.png",
  "ui.js", "znaki.js", "paragon.js", ...["overpass", "overpass-mono"].flatMap(f => [`fonts/${f}-latin-wght-normal.woff2`, `fonts/${f}-latin-ext-wght-normal.woff2`])];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("paliwo-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const root = [new URL("./", location).pathname, new URL("index.html", location).pathname].includes(new URL(e.request.url).pathname);
  if (e.request.mode === "navigate" && !root) return;
  const key = root ? "./" : e.request;
  e.respondWith(caches.open(V).then(c => c.match(key)).then(m => m || fetch(e.request)));
});
