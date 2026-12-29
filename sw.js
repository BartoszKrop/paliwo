/* Cała aplikacja z pamięci telefonu (działa bez zasięgu). Po każdej zmianie plików podbij V. */
const V = "paliwo-40";
/* pełna lista modułów; pilnuje jej test/pliki.test.mjs. Bez lib/ (duża, pobiera się i zapisuje z pierwszą mapą) i ceny.json (zawsze świeże) */
const FILES = [
  "./", "app.css", "mapa.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "granice.json",
  "app.js", "stan.js", "pobyt.js", "wyjazdy.js", "calc.js", "merge.js", "cloud.js", "stacje.js", "droga.js", "link.js", "dane.js", "marki.js", "de.js", "nk.js", "goog.js",
  "miejsca.js", "auto.js", "jazdy.js", "trasy.js", "trasa-mapy.js", "mountained.js", "jezyk.js", "slownik.js", "slownik-mapa.js", "ui.js", "znaki.js", "paragon.js",
  "ekrany/auto.js", "ekrany/dane-auta.js", "ekrany/historia-jazd.js", "ekrany/szukaj-trasy.js", "ekrany/jazdy.js", "ekrany/ceny.js", "ekrany/dane.js", "ekrany/edycja.js", "ekrany/miejsca.js", "ekrany/mountained.js", "ekrany/osoby.js", "ekrany/podsumowanie.js", "ekrany/pola.js", "ekrany/powtorz.js", "ekrany/przeglad.js", "ekrany/przesun.js", "ekrany/rachunek.js", "ekrany/ruch.js",
  "ekrany/przejazd.js", "ekrany/start.js", "ekrany/szkice.js", "ekrany/widok.js", "ekrany/wycieczka.js", "ekrany/wydatek.js", "ekrany/wyjazd.js", "ekrany/wyslij.js",
  "mapa/arkusz.js", "mapa/auto.js", "mapa/czynnosci.js", "mapa/format.js", "mapa/karta.js", "mapa/kawalki.js", "mapa/mapa.js", "mapa/okolica.js",
  "mapa/pamiec.js", "mapa/pasek.js", "mapa/plan.js", "mapa/podklad.js", "mapa/punkty.js", "mapa/stan.js", "mapa/szukanie.js", "mapa/tankowanie.js",
  "mapa/trasa.js", "mapa/zbior.js", "mapa/znaki-mapy.js",
  ...["overpass", "overpass-mono"].flatMap(f => [`fonts/${f}-latin-wght-normal.woff2`, `fonts/${f}-latin-ext-wght-normal.woff2`])
];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("paliwo-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const root = [new URL("./", location).pathname, new URL("index.html", location).pathname].includes(new URL(e.request.url).pathname);
  if (e.request.mode === "navigate" && !root) return;
  const key = root ? "./" : e.request;
  e.respondWith(caches.open(V).then(async c => {
    const m = await c.match(key);
    if (m) return m;
    const r = await fetch(e.request);
    /* biblioteka mapy nie jest w FILES (duża): zostaje po pierwszym pobraniu, więc mapa rusza też bez zasięgu */
    if (r.status === 200 && new URL(e.request.url).pathname.includes("/lib/")) e.waitUntil(c.put(e.request, r.clone()));
    return r;
  }));
});
