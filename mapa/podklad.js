/* Mapa MapLibre: silnik() i styl() doczytują pliki, wczytajMape(M) tworzy mapę i jej zdarzenia, wczytajTlo(M) tło; widoczny obszar, przesuwanie, warstwy trasy i kropek. */
import { klucze } from "../dane.js";
import { wycinek } from "../droga.js";
import { t } from "../jezyk.js";
import { spokoj } from "../ui.js";
import { wys, rysujListe } from "./arkusz.js";
import { otworz, doListy } from "./czynnosci.js";
import { sel } from "./format.js";
import { poRuchu } from "./okolica.js";
import { przytrzymanie, zdejmijWybor } from "./punkty.js";
import { zyje } from "./stan.js";
import { wybierzT } from "./tankowanie.js";
import { rysuj } from "./znaki-mapy.js";

const TLO = "https://tiles.openfreemap.org/styles/positron";
export const styl = u => new Promise(r => {
  if (document.querySelector(`link[href="${u}"]`)) return r();
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = u; l.onload = r; l.onerror = () => { l.remove(); r(); };
  document.head.append(l);
});
let lib;
const silnik = () => (lib ||= new Promise((ok, zle) => {
  if (window.maplibregl) return ok(window.maplibregl);
  const s = document.createElement("script");
  s.src = "lib/maplibre-gl-5.24.2.js"; s.onload = () => ok(window.maplibregl); s.onerror = () => { s.remove(); lib = null; zle(new Error(t("Mapa się nie wczytała"))); };
  document.head.append(s);
}));
export const wym = (M) => {
  const h = M.d.clientHeight, g = sel(".m-gora").getBoundingClientRect().bottom - M.d.getBoundingClientRect().top;
  return { w: M.d.clientWidth, h, g };
};
export const szeroko = (M) => M.d.clientWidth >= 760;
/* odsłonięta część mapy w pikselach */
export const okienko = (M) => {
  const { w, h, g } = wym(M), a = M.wTym === "pelny" ? wys(M, "pol") : M.celH || M.ark.offsetHeight;
  return szeroko(M) ? { x0: M.ark.offsetWidth + 14, y0: 0, x1: w, y1: h } : { x0: 0, y0: g, x1: w, y1: Math.max(g + 60, h - a) };
};
export const widac = (M) => {
  if (!M.map) {
    const c = M.tryb === "okolica" ? M.ja || M.dom : M.skad;
    return { s: c.lat - 0.18, n: c.lat + 0.18, w: c.lng - 0.26, e: c.lng + 0.26, lat: c.lat, lng: c.lng, z: 10.5 };
  }
  const o = okienko(M), a = M.map.unproject([o.x0, o.y1]), b = M.map.unproject([o.x1, o.y0]), c = M.map.unproject([(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2]);
  return { s: a.lat, n: b.lat, w: a.lng, e: b.lng, lat: c.lat, lng: c.lng, z: M.map.getZoom() };
};
/* za duży obszar na pytanie o stacje: tyle kafelków, ile przyjmuje daneObszar */
export const daleko = v => v.z < 8 || klucze(v.s, v.w, v.n, v.e).length > 12;
export const wPolu = (s, v) => s.lat > v.s && s.lat < v.n && s.lng > v.w && s.lng < v.e;
export const ruch = () => (spokoj() ? 0 : 450);
export const leci = (M, m, zoom) => {
  if (!M.map) return;
  const o = okienko(M), { w, h } = wym(M);
  M.map.easeTo({ center: [m.lng, m.lat], zoom: zoom ?? M.map.getZoom(), offset: [(o.x0 + o.x1) / 2 - w / 2, (o.y0 + o.y1) / 2 - h / 2], duration: ruch() });
};
export const obejmij = (M, pts, max = 13) => {
  if (!M.map || !pts.length) return;
  const o = okienko(M), { w, h } = wym(M), b = new M.GL.LngLatBounds();
  pts.forEach(p => b.extend(p));
  const px = Math.min(58, (o.x1 - o.x0) / 5), py = Math.min(50, (o.y1 - o.y0) / 5);
  try {
    M.map.fitBounds(b, { padding: { left: o.x0 + px, right: w - o.x1 + px, top: o.y0 + py + 8, bottom: h - o.y1 + py + (o.y1 - o.y0 > 260 ? 40 : 8) },
      maxZoom: max, duration: ruch() });
  } catch {}
};
export const punktG = (s, p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [s.lng, s.lat] }, properties: p });
const zbior = f => ({ type: "FeatureCollection", features: f });
const dane = (M) => ({
  "m-linia": zbior(M.tryb === "trasa" && M.T && M.T.l ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: M.T.l.pts } }] : []),
  /* zakres otwartego postoju; gdy nic nie jest otwarte, mapa zostaje czysta */
  "m-zakres": zbior(M.tryb === "trasa" && M.T?.l && M.tank?.z && M.widok !== "lista"
    ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: wycinek(M.T.l, M.tank.z.od, M.tank.z.do) } }] : []),
  "m-kropki": zbior(M.kropki),
  "m-konce": zbior([...(M.tryb === "trasa" && M.cel ? [punktG(M.skad, { t: "k" }), punktG(M.cel, { t: "k" })]
    : M.tryb === "okolica" && !M.ja ? [punktG(M.dom, { t: "k" })] : []),
    ...(M.ja ? [punktG(M.ja, { t: "ja" })] : [])])
});
const zoomem = (a, b) => ["interpolate", ["linear"], ["zoom"], 7, a, 13, b];
/* droga jak w całej apce: asfalt, białe brzegi, przerywana linia */
const WARSTWY = [
  { id: "m-brzeg", type: "line", source: "m-linia", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": zoomem(9, 14) } },
  { id: "m-asfalt", type: "line", source: "m-linia", layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#22282B", "line-width": zoomem(6, 10) } },
  { id: "m-pasy", type: "line", source: "m-linia", layout: { "line-join": "round" },
    paint: { "line-color": "#fff", "line-width": zoomem(1.2, 1.8), "line-dasharray": [5, 5] } },
  { id: "m-zakres", type: "line", source: "m-zakres", layout: { "line-join": "round" }, paint: { "line-color": "#FFC800", "line-width": zoomem(4, 7) } },
  { id: "m-kropki", type: "circle", source: "m-kropki",
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 7.5, ["case", ["get", "c"], 5, 0], 9.5, ["case", ["get", "c"], 5, 3],
      13, ["case", ["get", "c"], 7, 5.5]],
      "circle-color": ["case", ["get", "c"], "#22282B", ["match", ["get", "p"], -1, "#FFC800", 1, "#B4BDC1", "#6B777D"]],
        "circle-stroke-color": ["case", ["all", ["!", ["get", "c"]], ["==", ["get", "p"], -1]], "#22282B", "#fff"],
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 7.5, ["case", ["get", "c"], 2, 0], 9.5, ["case", ["get", "c"], 2, 1.2]] } },
  { id: "m-halo", type: "circle", source: "m-konce", filter: ["==", ["get", "t"], "ja"],
    paint: { "circle-radius": 17, "circle-color": "#0A4DA6", "circle-opacity": 0.2 } },
  { id: "m-konce", type: "circle", source: "m-konce",
    paint: { "circle-radius": 7, "circle-color": ["case", ["==", ["get", "t"], "ja"], "#0A4DA6", "#fff"],
      "circle-stroke-color": ["case", ["==", ["get", "t"], "ja"], "#fff", "#22282B"], "circle-stroke-width": ["case", ["==", ["get", "t"], "ja"], 3, 4] } }
];
const podklad = (M, b) => {
  const dn = dane(M), j = b || { version: 8, sources: {}, layers: [{ id: "tlo", type: "background", paint: { "background-color": "#E9EDEE" } }] };
  return { ...j, sources: { ...j.sources, ...Object.fromEntries(Object.entries(dn).map(([k, data]) => [k, { type: "geojson", data }])) },
    layers: [...j.layers, ...WARSTWY] };
};
export const wlej = (M) => { if (M.map) try { for (const [k, x] of Object.entries(dane(M))) M.map.getSource(k)?.setData(x); } catch {} };
export async function wczytajTlo(M) {
  const c = new AbortController(), tmr = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(TLO, { signal: c.signal }); if (!r.ok) throw 0;
    const j = await r.json(); if (!Array.isArray(j.layers)) throw 0;
    /* woda i ląd w odcieniach apki, żeby tablice były najmocniejsze */
    for (const w of j.layers) {
      if (w.type === "background") w.paint = { ...w.paint, "background-color": "#EDF0F0" };
      if (w.id === "water" && w.type === "fill") w.paint = { ...w.paint, "fill-color": "#B9CDD8" };
    }
    if (M.map) { M.tloBlad = false; M.map.setStyle(podklad(M, j), { diff: false }); }
  } catch { M.tloBlad = true; }
  clearTimeout(tmr);
  if (zyje(M)) rysujListe(M);
}
export async function wczytajMape(M) {
  try {
    M.GL = await silnik();
    if (!zyje(M)) return;
    M.map = new M.GL.Map({ container: sel("#m-mapa"), style: podklad(M), center: [M.dom.lng, M.dom.lat], zoom: 10, minZoom: 2, maxZoom: 18,
      attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, renderWorldCopies: false,
        pixelRatio: Math.min(devicePixelRatio || 1, 2), fadeDuration: spokoj() ? 0 : 200, locale: { "Map.Title": t("Mapa stacji. Te same stacje są na liście.") } });
    M.map.touchZoomRotate.disableRotation(); M.map.keyboard.disableRotation();
    M.map.on("error", e => { if (e.sourceId && !String(e.sourceId).startsWith("m-") && !M.tloBlad) { M.tloBlad = true; rysujListe(M); } });
    M.map.on("style.load", () => wlej(M));
    let r = 0;
    przytrzymanie(M, M.map.getCanvasContainer());
    M.map.on("movestart", e => { if (e.originalEvent) { M.ruszyl = true; zdejmijWybor(M); } });
    M.map.on("zoom", () => { const n = performance.now(); if (n - r > 140) { r = n; rysuj(M, true); } });
    M.map.on("moveend", () => { if (!zyje(M)) return; if (M.tryb === "okolica") { if (M.widok === "lista") rysujListe(M); poRuchu(M); } rysuj(M); });
    M.map.on("click", e => {
      if (M.poPrzytrzymaniu) { M.poPrzytrzymaniu = false; return; }
      if (M.wybor) return zdejmijWybor(M);
      const p = e.point;
      let f = [];
      try { f = M.map.queryRenderedFeatures([[p.x - 20, p.y - 20], [p.x + 20, p.y + 20]], { layers: ["m-kropki"] }); } catch {}
      const n = f.map(x => {
        const q = M.map.project(x.geometry.coordinates);
        return { k: x.properties.k, d: Math.hypot(q.x - p.x, q.y - p.y) - (x.properties.c ? 6 : 0) };
      })
        .sort((a, b) => a.d - b.d)[0];
      if (n) M.widok === "opcje" ? wybierzT(M, n.k) : otworz(M, n.k); else if (M.widok === "stacja" || M.widok === "punkty") doListy(M);
    });
    M.map.on("mousemove", "m-kropki", () => (M.map.getCanvas().style.cursor = "pointer"));
    M.map.on("mouseleave", "m-kropki", () => (M.map.getCanvas().style.cursor = ""));
    leciNaStart(M);
    if (M.tryb === "trasa" && M.cel) obejmij(M, M.T && M.T.l ? M.T.l.pts : [M.skad, ...M.przez, M.cel].map(m => [m.lng, m.lat]));
    wczytajTlo(M);
    rysuj(M);
  } catch (e) {
    console.warn("mapa:", e?.message || e); /* najczęściej brak WebGL */
    M.map = null;
    M.bezMapy = true;
    if (zyje(M)) { M.d.classList.add("bez-mapy"); rysujListe(M); }
  }
}
const leciNaStart = (M) => {
  const o = okienko(M), { w, h } = wym(M), c = M.ja || M.dom;
  M.map.jumpTo({ center: [c.lng, c.lat], zoom: 10.2 });
  M.map.panBy([w / 2 - (o.x0 + o.x1) / 2, h / 2 - (o.y0 + o.y1) / 2], { duration: 0 });
};
