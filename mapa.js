/* Mapa paliw: stacje w okolicy i w trasie, plan tankowania, własne ceny z pylonu.
   Lista w arkuszu działa też bez mapy, bez Overpass i bez cen: każda usługa psuje się osobno. */
import { num } from "./calc.js";
import { esc, spokoj, press, cenaL, zFokusem } from "./ui.js";
import { IK } from "./znaki.js";
import { stacje, miejsca, dokladnie, najblizsze, kraje, tutaj, pamiec, zapamietaj, VADUZ } from "./stacje.js";
import { CELE, STARTY } from "./miejsca.js";
import { t, ile, LOC, J } from "./jezyk.js";
import { odl, droga, granice, odcinki, stacjeAT, osmTrasa, osmObszar, przy, punkt, krajPunktu, objazdy, ranking, miejscaPlanu, planOszczedny, planPrzezTanie, tanieDoPlanu, bezUlgi, klucz, zapiszCene, moje, mojaCena, wstawPunkt } from "./droga.js";
import { czytajLink, linkGoogle, MAX_PRZEZ, MAX_G } from "./link.js";
import { daneObszar, daneTrasa, klucze } from "./dane.js";
import { poziom, ONO, grupuj, rozloz, kandydaci, kosztS } from "./marki.js";

/* kraje, w których konkretne stacje mają ceny */
const Z_CENAMI = ["AT", "FR", "IT", "SI", "HR", "ES"];
const ZRODLO = { FR: "prix-carburants.gouv.fr", IT: "MIMIT", SI: "goriva.si", HR: "mzoe-gor.hr" };
const LITRY = 30, ZAPAS = 5, SWIEZE = 6e5, TLO = "https://tiles.openfreemap.org/styles/positron";
const NAKL = { AT: "A", DE: "D", IT: "I", SI: "SLO", HU: "H", FR: "F", BE: "B", LU: "L", SE: "S", ES: "E", LI: "FL" };
const WAL = { LI: "CHF", CH: "CHF", CZ: "CZK", PL: "PLN", HU: "HUF", DK: "DKK", SE: "SEK" };
const ZAKRES = { EUR: [0.5, 5], CHF: [0.5, 5], CZK: [15, 90], PLN: [2, 20], HUF: [200, 1500], DKK: [5, 30], SEK: [8, 40] };
const sel = s => document.querySelector("#mapa " + s);
const czek = ms => new Promise(r => setTimeout(r, ms));
const zew = (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`;
const naklejka = k => `<span class="naklejka" aria-hidden="true">${esc(NAKL[k] || k || "?")}</span>`;
const NAZWY = new Intl.DisplayNames([LOC], { type: "region", fallback: "none" });
const kraj = k => { try { return NAZWY.of(k) || ""; } catch { return ""; } };
const lb = (x, d = 1) => x.toLocaleString(LOC, { maximumFractionDigits: d });
const li = x => (x == null ? "" : String(x).replace(/[.,]/, J === "en" ? "." : ",")); /* liczba do pola albo ze stałą liczbą miejsc */
const euro = (x, d = 2) => x.toLocaleString(LOC, { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d });
const zaLitr = cu => t("{w} za litr", { w: cu });
const cenaE = (x, cu = "€") => cenaL(x, zaLitr(cu));
const kmT = x => lb(x, x < 10 ? 1 : 0) + "\u00a0km";
const czas = m => { const h = Math.floor(Math.round(m) / 60), r = Math.round(m) % 60; return (h ? h + "\u00a0h " : "") + (r || !h ? r + "\u00a0min" : ""); };
const dni = at => { const d = x => { const y = new Date(x); return Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()); }; return Math.round((d(Date.now()) - d(at)) / 864e5); };
const dzien = d => new Date(d + "T12:00:00").toLocaleDateString(LOC, { day: "numeric", month: "long" });
const kiedyS = s => (s.dz ? dzien(new Date(s.at).toISOString().slice(0, 10)) : kiedy(s.at));
const kiedy = at => { const n = dni(at), g = new Date(at).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }); return n < 1 ? t("dziś o {g}", { g }) : n === 1 ? t("wczoraj o {g}", { g }) : t("sprzed {n} dni", { n }); };

/* ---------- pamięć: auto, kursy, ostatnie ceny stacji ---------- */
const KEY = "paliwo.mapa";
let P = {};
try { P = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
P.kursy ||= {};
const zapisz = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} };
/* ceny z E-Control poznane w tej sesji i zapamiętane wcześniej: { p: Map(klucz -> stacja z `at`), d } */
const ZNANE = { p: new Map(), d: new Map() }, KOMORKI = new Map(), TRASY = new Map(), PRZY = new Map(), OBJ = new Map(); /* OBJ: zmierzone objazdy trasy */
/* ostatnia trasa przez punkty: { skad, cel, przez }; wraca po ponownym otwarciu mapy, do odświeżenia strony */
let SESJA = null;
for (const r of ["p", "d"]) for (const s of (P.st || {})[r] || []) if (isFinite(s.lat) && isFinite(s.lng) && s.cena > 0 && Date.now() - s.at < 7 * 864e5) ZNANE[r].set(klucz(s), { ...s, kraj: "AT", stare: true });
function poznaj(r, l, at = Date.now()) {
  for (const { km, naKm, bok, ...s } of l) ZNANE[r].set(klucz(s), { ...s, kraj: "AT", at });
  P.st = {};
  for (const k of ["p", "d"]) P.st[k] = [...ZNANE[k].values()].filter(s => s.cena).sort((a, b) => b.at - a.at).slice(0, 150).map(({ n, m, adres, lat, lng, cena, at }) => ({ n, m, adres, lat, lng, cena, at }));
  zapisz();
}
const kursTeraz = cu => (!cu || cu === "EUR" ? 1 : (P.kursy[cu] || {}).v || 0);
async function kurs(cu) {
  const x = P.kursy[cu];
  if (!cu || cu === "EUR" || (x && Date.now() - x.at < 12 * 36e5)) return kursTeraz(cu);
  const c = new AbortController(), tmr = setTimeout(() => c.abort(), 8000);
  try {
    const v = (await (await fetch(`https://api.frankfurter.dev/v1/latest?base=${cu}&symbols=EUR`, { signal: c.signal })).json()).rates.EUR;
    if (v > 0) { P.kursy[cu] = { v, at: Date.now() }; zapisz(); }
  } catch {} finally { clearTimeout(tmr); }
  return kursTeraz(cu);
}
const wEuro = s => (s.cena > 0 ? s.cena * kursTeraz(s.cu) : 0);

/* stacje z danych w widocznym prostokącie; Overpass tylko, gdy dane nie odpowiadają: { s, n, w, e, l, zapas } */
let OBSZAR = null;
/* data bez godziny (ceny zgłaszane ministerstwom): cena obowiązuje do zmiany, więc do 8 dni jest ważna, a od 2 dni ma datę */
const zDnia = d => (d ? Date.parse(d + "T12:00:00") : 0);
const stara = s => (s.dz ? dni(s.at) > 1 : dni(s.at) > 0);
/* Tank ONO wyróżnione z nazwy; w Brnie OSM nie podaje miejscowości */
const MIASTO = { "49.1833,16.6736": "Brno-Slatina", "49.1028,16.6033": "Popovice, Brno" };
const zDanych = r => ({ ceny, at, ...s }) => { const kd = zDnia(at), c = ceny ? ceny[r] : 0; return c > 0.5 && c < 5 && kd && dni(kd) <= 8 ? { ...s, cena: c, at: kd, dz: 1 } : { ...s, cena: null }; };

/* ---------- pliki ładowane dopiero tutaj ---------- */
const styl = u => new Promise(r => {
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

const NA = "maps/dir/?api=1&amp;destination=", SZKIELET = `<h2 class="sr" id="m-t">${t("Mapa paliw")}</h2><div class="m-mapa" id="m-mapa"></div>
<div class="m-gora"><div class="m-pas"><button type="button" class="m-kw" id="m-x" aria-label="${t("Zamknij mapę")}">${IK.zamknij}</button>
<div class="m-tryb" role="group" aria-label="${t("Widok")}"><button type="button" data-tryb="okolica"><span>${t("W okolicy")}</span></button><button type="button" data-tryb="trasa"><span>${t("W trasie")}</span></button></div></div>
<div class="m-tablica" id="m-kier" hidden><button type="button" data-szukaj="skad"><small>${t("Z")}</small><b id="m-skad"></b></button><button type="button" class="m-odwroc" id="m-odwroc" aria-label="${t("Zamień kierunek")}">${IK.strzalka}</button><button type="button" data-szukaj="cel"><small>${t("Do")}</small><b id="m-cel"></b></button><div class="m-przez" id="m-przez"><button type="button" id="m-punkty"><small>${t("Przez")}</small><b></b></button><button type="button" data-szukaj="przez" id="m-dodaj">${IK.plus}<span>${t("Dodaj punkt")}</span></button></div></div></div>
<section class="m-ark" id="m-ark" aria-label="${t("Stacje i ceny")}">
<div class="m-nad"><button type="button" class="m-pal" id="m-pal">${IK.dystrybutor}<span></span></button><button type="button" class="m-kw" id="m-tu" aria-label="${t("Pokaż, gdzie jestem")}">${IK.tutaj}</button><p class="m-atr">© ${zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")}, ${zew("https://openfreemap.org", "OpenFreeMap")}, ${zew("https://openmaptiles.org", "OpenMapTiles")}</p></div>
<div class="m-chwyt" id="m-chwyt"><button type="button" id="m-uchwyt" aria-label="${t("Rozwiń listę")}"><i></i></button><div class="m-nag" id="m-nag"></div></div>
<div class="m-tresc" id="m-tresc"></div><div class="sr" role="status" id="m-stan"></div></section>`;

export async function mapa({ rodzaj = "", dom, cel = null, zPrzejazdu = false, uzyj, lista, l100 } = {}) {
  if (document.querySelector("#mapa")) return;
  dom = dom && isFinite(dom.lat) && isFinite(dom.lng) ? dom : VADUZ;
  rodzaj = [rodzaj, pamiec().rodzaj].find(r => r === "p" || r === "d") || "";
  await Promise.all([styl("mapa.css"), styl("lib/maplibre-gl-5.24.2.css")]);
  if (document.querySelector("#mapa")) return;
  const d = document.createElement("dialog");
  d.id = "mapa";
  d.setAttribute("aria-labelledby", "m-t");
  d.innerHTML = SZKIELET;
  (document.querySelector("#toast") || document.body.lastChild).before(d);
  d.addEventListener("scroll", () => { d.scrollTop = 0; }); /* przewija się tylko lista; starsze Safari nie zna overflow: clip */
  d.showModal();

  const nag = sel("#m-nag"), tresc = sel("#m-tresc"), ark = sel("#m-ark"), chwyt = sel("#m-chwyt"), zyje = () => d.isConnected && d.open;
  let tryb = cel ? "trasa" : "okolica", widok = "lista", skad = dom, ja = null, wybrana = null, powrot = null, szukane = "",
    gr = null, sr = null, map = null, GL = null, tloBlad = false, bezMapy = false, ruszyl = false, dopas = false, seq = 0, T = null, poz = "pol", wiecej = false,
    przez = [], wiecejG = {}, tylkoTanie = false, wpis = false, uwaga = "", zapowiedz = "", zSesji = false, wTym = "", celH = 0, ec = { trwa: false, blad: false }, om = { trwa: false, blad: false }, bladTu = "";
  const pasuje = o => !cel || (klucz(o.skad) === klucz(dom) && klucz(o.cel) === klucz(cel));
  if (SESJA && pasuje(SESJA)) { ({ skad, cel, przez } = SESJA); zSesji = true; }
  /* z formularza: kilometry przez punkty wracają tylko dla tej samej trasy, którą tam wpisano */
  const zFormularza = tryb === "trasa" ? klucz(skad) + ";" + klucz(cel) : "";
  const auto = () => ({ bak: P.bak || 50, jest: Math.min(P.jest ?? 25, P.bak || 50), l100: P.l100 || (l100 > 0 ? +l100 : 7) });

  /* ---------- stacje: ceny z E-Control, własne, reszta bez ceny; ta sama stacja z dwóch źródeł tylko raz ---------- */
  const scal = l => {
    const siatka = new Map(), out = [], g = x => Math.floor(x / 0.002);
    for (const s of l) {
      const a = g(s.lat), b = g(s.lng);
      let jest = false;
      for (let i = -1; i < 2 && !jest; i++) for (let j = -1; j < 2 && !jest; j++) for (const x of siatka.get(a + i + "," + (b + j)) || []) if (odl([x.lng, x.lat], [s.lng, s.lat]) < 0.08 && (x.key === s.key || !(x.cena > 0 && s.cena > 0) || (x.n === s.n && x.cena === s.cena))) { jest = true; break; }
      if (jest) continue;
      const k = a + "," + b;
      siatka.has(k) ? siatka.get(k).push(s) : siatka.set(k, [s]);
      out.push(s);
    }
    return out;
  };
  const opisz = s => { const c = s.cena > 0 ? s : { ...s, ...(mojaCena(s, rodzaj) && { ...mojaCena(s, rodzaj), moja: true }) }, k = c.kraj || (gr ? krajPunktu(gr, [s.lng, s.lat]) : ""); const o = { ...c, kraj: k, key: klucz(s), eur: wEuro(c) }; if (ONO(o)) { o.n = "Tank ONO"; o.m ||= MIASTO[o.key] || ""; } if (k && !Z_CENAMI.includes(k)) o.poz = poziom(o); return o; };
  /* liczone raz na zmianę danych: przy przybliżaniu mapa pyta o to samo wiele razy na sekundę */
  let pam = null;
  const wszystkie = () => (pam ||= scalone());
  const scalone = () => {
    if (!rodzaj) return [];
    const e = [...ZNANE[rodzaj].values()].filter(s => (!s.stare && !dni(s.at)) || ec.blad), po = (tryb === "trasa" ? (T && T.osm) || [] : OBSZAR ? OBSZAR.l : []).map(zDanych(rodzaj));
    return scal([...e.filter(s => s.cena), ...po.filter(s => s.cena), ...moje(rodzaj), ...e.filter(s => !s.cena), ...po.filter(s => !s.cena)].map(opisz));
  };
  const najt = l => { const z = l.filter(s => s.eur > 0).sort((a, b) => (a.razem || a.eur) - (b.razem || b.eur)), sw = z.filter(s => s.dz || !dni(s.at)); return sw.find(s => s.moja || s.otwarte !== false) || sw[0] || z[0]; };

  /* ---------- okno mapy ---------- */
  const wym = () => { const h = d.clientHeight, g = sel(".m-gora").getBoundingClientRect().bottom - d.getBoundingClientRect().top; return { w: d.clientWidth, h, g }; };
  const szeroko = () => d.clientWidth >= 760;
  /* odsłonięta część mapy w pikselach */
  const okienko = () => { const { w, h, g } = wym(), a = wTym === "pelny" ? wys("pol") : celH || ark.offsetHeight; return szeroko() ? { x0: ark.offsetWidth + 14, y0: 0, x1: w, y1: h } : { x0: 0, y0: g, x1: w, y1: Math.max(g + 60, h - a) }; };
  const widac = () => {
    if (!map) { const c = tryb === "okolica" ? ja || dom : skad; return { s: c.lat - 0.18, n: c.lat + 0.18, w: c.lng - 0.26, e: c.lng + 0.26, lat: c.lat, lng: c.lng, z: 10.5 }; }
    const o = okienko(), a = map.unproject([o.x0, o.y1]), b = map.unproject([o.x1, o.y0]), c = map.unproject([(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2]);
    return { s: a.lat, n: b.lat, w: a.lng, e: b.lng, lat: c.lat, lng: c.lng, z: map.getZoom() };
  };
  /* za duży obszar na pytanie o stacje: tyle kafelków, ile przyjmuje daneObszar */
  const daleko = v => v.z < 8 || klucze(v.s, v.w, v.n, v.e).length > 12;
  const wPolu = (s, v) => s.lat > v.s && s.lat < v.n && s.lng > v.w && s.lng < v.e;
  const ruch = () => (spokoj() ? 0 : 450);
  const leci = (m, zoom) => {
    if (!map) return;
    const o = okienko(), { w, h } = wym();
    map.easeTo({ center: [m.lng, m.lat], zoom: zoom ?? map.getZoom(), offset: [(o.x0 + o.x1) / 2 - w / 2, (o.y0 + o.y1) / 2 - h / 2], duration: ruch() });
  };
  const obejmij = (pts, max = 13) => {
    if (!map || !pts.length) return;
    const o = okienko(), { w, h } = wym(), b = new GL.LngLatBounds();
    pts.forEach(p => b.extend(p));
    const px = Math.min(58, (o.x1 - o.x0) / 5), py = Math.min(50, (o.y1 - o.y0) / 5);
    try { map.fitBounds(b, { padding: { left: o.x0 + px, right: w - o.x1 + px, top: o.y0 + py + 8, bottom: h - o.y1 + py + (o.y1 - o.y0 > 260 ? 40 : 8) }, maxZoom: max, duration: ruch() }); } catch {}
  };

  const punktG = (s, p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [s.lng, s.lat] }, properties: p }), zbior = f => ({ type: "FeatureCollection", features: f });
  let kropki = [];
  const dane = () => ({
    "m-linia": zbior(tryb === "trasa" && T && T.l ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: T.l.pts } }] : []),
    "m-kropki": zbior(kropki),
    "m-konce": zbior([...(tryb === "trasa" && cel ? [punktG(skad, { t: "k" }), punktG(cel, { t: "k" })] : tryb === "okolica" && !ja ? [punktG(dom, { t: "k" })] : []), ...(ja ? [punktG(ja, { t: "ja" })] : [])])
  });
  const zoomem = (a, b) => ["interpolate", ["linear"], ["zoom"], 7, a, 13, b];
  /* droga jak w całej apce: asfalt, białe brzegi, przerywana linia */
  const WARSTWY = [
    { id: "m-brzeg", type: "line", source: "m-linia", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": zoomem(9, 14) } },
    { id: "m-asfalt", type: "line", source: "m-linia", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#22282B", "line-width": zoomem(6, 10) } },
    { id: "m-pasy", type: "line", source: "m-linia", layout: { "line-join": "round" }, paint: { "line-color": "#fff", "line-width": zoomem(1.2, 1.8), "line-dasharray": [5, 5] } },
    { id: "m-kropki", type: "circle", source: "m-kropki", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 7.5, ["case", ["get", "c"], 5, 0], 9.5, ["case", ["get", "c"], 5, 3], 13, ["case", ["get", "c"], 7, 5.5]], "circle-color": ["case", ["get", "c"], "#22282B", ["match", ["get", "p"], -1, "#FFC800", 1, "#B4BDC1", "#6B777D"]], "circle-stroke-color": ["case", ["all", ["!", ["get", "c"]], ["==", ["get", "p"], -1]], "#22282B", "#fff"], "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 7.5, ["case", ["get", "c"], 2, 0], 9.5, ["case", ["get", "c"], 2, 1.2]] } },
    { id: "m-halo", type: "circle", source: "m-konce", filter: ["==", ["get", "t"], "ja"], paint: { "circle-radius": 17, "circle-color": "#0A4DA6", "circle-opacity": 0.2 } },
    { id: "m-konce", type: "circle", source: "m-konce", paint: { "circle-radius": 7, "circle-color": ["case", ["==", ["get", "t"], "ja"], "#0A4DA6", "#fff"], "circle-stroke-color": ["case", ["==", ["get", "t"], "ja"], "#fff", "#22282B"], "circle-stroke-width": ["case", ["==", ["get", "t"], "ja"], 3, 4] } }
  ];
  const podklad = b => {
    const dn = dane(), j = b || { version: 8, sources: {}, layers: [{ id: "tlo", type: "background", paint: { "background-color": "#E9EDEE" } }] };
    return { ...j, sources: { ...j.sources, ...Object.fromEntries(Object.entries(dn).map(([k, data]) => [k, { type: "geojson", data }])) }, layers: [...j.layers, ...WARSTWY] };
  };
  const wlej = () => { if (map) try { for (const [k, x] of Object.entries(dane())) map.getSource(k)?.setData(x); } catch {} };

  /* ---------- znaki na mapie: najtańsza wygrywa, co się nie mieści, jest kropką ---------- */
  let znaki = new Map();
  const mala = x => { const [a, b] = x.toFixed(3).split("."); return `${a}${J === "en" ? "." : ","}${b.slice(0, 2)}<sup>${b[2]}</sup>`; };
  function rysuj(szybko) {
    if (!map) return;
    const l = pokazane(), naj = najt(tryb === "trasa" ? T?.rank || [] : l.filter(s => wPolu(s, widac()))), { w, h } = wym(), zaj = [], nowe = new Map(), zCena = new Set();
    /* okno na pół podziałki większe: znaki nie wyskakują przy krawędzi */
    const miejsce = (x, bw, bh) => { const r = [x.x - bw / 2, x.y - bh, x.x + bw / 2, x.y]; if (r[2] < -80 || r[0] > w + 80 || r[3] < -80 || r[1] > h + 80) return null; return zaj.some(z => r[0] < z[2] && r[2] > z[0] && r[1] < z[3] && r[3] > z[1]) ? false : r; };
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const dodaj = (id, poz, bw, bh, cls, html, klik, wys = 0, zawsze) => {
      if (nowe.size >= 60) return false;
      const p = map.project(poz), r = miejsce({ x: p.x, y: p.y + wys }, bw * rem, bh * rem);
      if (!r && !(zawsze && r === false)) return false;
      if (r) zaj.push(r);
      nowe.set(id, { poz, cls, html, klik });
      return true;
    };
    const stacja = s => {
      const wyb = wybrana && wybrana.key === s.key, tan = naj && naj.key === s.key;
      if (dodaj("s" + s.key, [s.lng, s.lat], (tan || wyb ? 82 : 66) + (s.moja ? 16 : 0), tan || wyb ? 52 : 42, `m-znak${tan ? " tania" : ""}${s.moja ? " moja" : ""}${wyb ? " wyb" : ""}${!s.dz && dni(s.at || Date.now()) ? " stara" : ""}`, `<span>${s.moja ? IK.edytuj : ""}<b>${mala(s.eur)}</b></span><i></i>`, s.key, 0, wyb || tan)) zCena.add(s.key);
    };
    const ceny = l.filter(s => s.eur > 0).sort((a, b) => a.eur - b.eur), wyb = wybrana && l.find(s => s.key === wybrana.key);
    if (wyb && wyb.eur) stacja(wyb);
    else if (wybrana && widok === "stacja") dodaj("w", [wybrana.lng, wybrana.lat], 40, 48, "m-znak wyb pusta", `<span>${IK.dystrybutor}</span><i></i>`, null, 0, true);
    if (naj && naj.key !== wybrana?.key) { const n = l.find(s => s.key === naj.key); if (n) stacja(n); }
    if (tryb === "trasa" && T && T.l) {
      const pl = policzPlan();
      if (pl && pl.r) pl.r.postoje.forEach((s, i) => dodaj("p" + i, punkt(T.l, s.km), 46, 34, "m-postoj", naklejka(s.kraj), "plan" + i, 17));
      przez.forEach((m, i) => dodaj("pv" + i, [m.lng, m.lat], 26, 26, "m-punkt", `<span>${i + 1}</span>`, "punkty", 13, true));
      dodaj("kc", [cel.lng, cel.lat], 22 + 8.5 * Math.min(16, cel.n.length), 46, "m-dokad", `<span>${esc(cel.n.slice(0, 18))}</span>`, null, -12);
      dodaj("ks", [skad.lng, skad.lat], 22 + 8.5 * Math.min(16, skad.n.length), 46, "m-dokad", `<span>${esc(skad.n.slice(0, 18))}</span>`, null, -12);
    }
    for (const s of ceny) if (!nowe.has("s" + s.key)) stacja(s);
    let ileT = 0;
    for (const s of tanieNaMape(l)) {
      if (ileT >= 14) break;
      const n = s.n.length > 14 ? s.n.slice(0, 13).trim() + "…" : s.n;
      if (dodaj("s" + s.key, [s.lng, s.lat], 16 + 7.6 * n.length, 33, "m-znak znana", `<span><b>${esc(n)}</b></span><i></i>`, s.key)) { ileT++; zCena.add(s.key); }
    }
    for (const [id, m] of znaki) if (!nowe.has(id)) { m.m.remove(); znaki.delete(id); }
    for (const [id, x] of nowe) {
      const o = znaki.get(id);
      if (o && o.html === x.html && o.cls === x.cls && String(o.poz) === String(x.poz)) continue;
      if (o) o.m.remove();
      const el = document.createElement("div");
      el.className = x.cls; el.innerHTML = x.html; el.setAttribute("aria-hidden", "true");
      if (x.klik) { el.dataset.klik = x.klik; el.onclick = e => { e.stopPropagation(); x.klik === "punkty" ? otworzPunkty() : x.klik.startsWith("plan") ? doPlanu(+x.klik.slice(4)) : otworz(x.klik); }; }
      znaki.set(id, { ...x, m: new GL.Marker({ element: el, anchor: id[0] === "p" ? "center" : "bottom", offset: id[0] === "k" ? [0, -12] : [0, 0] }).setLngLat(x.poz).addTo(map) });
      /* znaki są dla palca; klawiatura i czytnik mają te same stacje na liście */
      el.removeAttribute("aria-label"); el.removeAttribute("role"); el.removeAttribute("tabindex");
    }
    if (szybko && l.length > 300) return; /* w trakcie przybliżania setki kropek czekają na koniec ruchu */
    kropki = l.filter(s => !zCena.has(s.key) && s.key !== (widok === "stacja" && wybrana?.key)).sort((a, b) => waznosc(a) - waznosc(b)).map(s => punktG(s, { c: s.eur > 0, k: s.key, p: s.poz || 0 }));
    wlej();
  }
  const waznosc = s => (s.eur > 0 ? 2 : -(s.poz || 0));
  /* tanie bez ceny w kolejności do znaków: w trasie najpierw z planu, potem równo po drodze; w okolicy ONO i najbliższe środka */
  function tanieNaMape(l) {
    const v = widac(), w = l.filter(s => s.poz < 0 && !(s.eur > 0) && s.key !== wybrana?.key && wPolu(s, v));
    if (tryb !== "trasa" || !T || !T.l) return w.sort((a, b) => ONO(b) - ONO(a) || odl([v.lng, v.lat], [a.lng, a.lat]) - odl([v.lng, v.lat], [b.lng, b.lat]));
    const pl = policzPlan(), zPlanu = new Set(pl && pl.r ? pl.r.postoje.map(s => s.key) : []), m = w.map(zObj);
    return [...m.filter(s => zPlanu.has(s.key)), ...rozloz(m.filter(s => !zPlanu.has(s.key) && s.objazd <= 10), 14, T.l.km).sort((a, b) => kosztS(a) - kosztS(b))];
  }
  const pokazane = () => { const l = wszystkie(); return tryb === "trasa" ? (T && T.l ? l.filter(s => s.cena > 0 ? przyTrasie(s).bok <= 25 : true) : []) : l; };
  const przyTrasie = s => { const k = T.id + s.key; if (!PRZY.has(k)) { if (PRZY.size > 6000) PRZY.clear(); const w = przy(T.l, s.lng, s.lat); PRZY.set(k, { naKm: w.km, bok: w.bok }); } return PRZY.get(k); };

  /* objazd stacji na trasie: zmierzony albo szacunek */
  const zObj = s => { const p = { ...s, ...przyTrasie(s) }, o = T.obj && T.obj.get(s.key); return o != null ? { ...p, objazd: o } : { ...p, objazd: p.bok * 2.6, szac: true }; };
  /* stacje bez ceny w krajach bez cen; liczone raz na zmianę danych albo objazdów */
  let bezPam = {};
  function bezCen() {
    const w = wszystkie(), n = T.obj ? T.obj.size : 0;
    if (bezPam.w !== w || bezPam.n !== n || bezPam.id !== T.id) bezPam = { w, n, id: T.id, l: w.filter(s => s.poz != null && !(s.cena > 0)).map(zObj) };
    return bezPam.l;
  }

  /* ---------- w okolicy: pytania o ceny i stacje po zatrzymaniu mapy ---------- */
  let tm;
  const blisko = (a, b, r = 0.36) => !gr || [[0, 0], [r, 0], [-r, 0], [0, r * 1.4], [0, -r * 1.4], [r * 0.7, r], [r * 0.7, -r], [-r * 0.7, r], [-r * 0.7, -r]].some(([y, x]) => krajPunktu(gr, [b + x, a + y]) === "AT");
  const okr = x => Math.round(x * 20) / 20;
  /* zwraca true, gdy odpowiedź jest (świeża albo z pamięci) */
  async function komorka(lat, lng) {
    const a = okr(lat), b = okr(lng), r = rodzaj, k = r + a + "," + b, x = KOMORKI.get(k);
    if (!blisko(a, b)) return true;
    if (x && (x.p || Date.now() - x.at < (x.zle ? 3e4 : SWIEZE))) return x.p || !x.zle;
    const p = stacje(a, b, r).then(({ l }) => { poznaj(r, l); KOMORKI.set(k, { at: Date.now() }); return true; }, () => { KOMORKI.set(k, { at: Date.now(), zle: true }); return false; });
    KOMORKI.set(k, { p });
    return p;
  }
  async function dopytaj() {
    if (!zyje() || !rodzaj || tryb !== "okolica") return;
    const v = widac();
    if (ec.trwa) obszar();
    if (!ec.trwa) {
      ec.trwa = true;
      obszar();
      rysujListe();
      const ok = await komorka(v.lat, v.lng);
      ec = { trwa: false, blad: !ok };
      if (!zyje()) return;
      if (tryb === "okolica") {
        if (!ruszyl && !dopas) pokazNajblizsze();
        odswiez();
        /* w trakcie pytania mapa pojechała dalej */
        const n = widac();
        if (ok && (okr(n.lat) !== okr(v.lat) || okr(n.lng) !== okr(v.lng))) poRuchu();
      }
    }
  }
  async function obszar() {
    const v = widac(), O = OBSZAR;
    if (!zyje() || tryb !== "okolica" || !rodzaj || daleko(v) || om.trwa) return;
    if (O && O.s <= v.s && O.n >= v.n && O.w <= v.w && O.e >= v.e && Date.now() - O.at < (O.zapas ? 6e4 : 36e5)) return;
    if (om.blad && Date.now() - om.at < 6e4) return; /* oba źródła milczą: minuta przerwy, chyba że „Spróbuj ponownie” */
    om.trwa = true;
    const m = klucze(v.s - (v.n - v.s) * 0.3, v.w - (v.e - v.w) * 0.3, v.n + (v.n - v.s) * 0.3, v.e + (v.e - v.w) * 0.3).length > 12 ? 0 : 0.3, dy = (v.n - v.s) * m, dx = (v.e - v.w) * m, o = { s: v.s - dy, n: v.n + dy, w: v.w - dx, e: v.e + dx, at: Date.now() };
    try {
      try { o.l = await daneObszar(o.s, o.w, o.n, o.e); }
      catch (e) { if (v.z < 9.2) throw e; o.l = await osmObszar(o.s, o.w, o.n, o.e); o.zapas = true; }
      OBSZAR = o;
      om = { trwa: false, blad: false };
    } catch { om = { trwa: false, blad: true, at: Date.now() }; }
    if (!zyje() || tryb !== "okolica") return;
    odswiez();
    if (!ruszyl && !dopas && !ec.trwa) pokazNajblizsze();
    if (!om.blad) poRuchu(); /* mapa mogła w tym czasie pojechać dalej */
  }
  const poRuchu = () => { clearTimeout(tm); tm = setTimeout(dopytaj, 450); };
  /* pierwszy widok: miejsce startu i trzy najtańsze w pobliżu */
  function pokazNajblizsze() {
    pam = null; /* ceny przyszły przed chwilą, przed odswiez() */
    const c = ja || dom, l = wszystkie().filter(s => s.eur > 0 && odl([c.lng, c.lat], [s.lng, s.lat]) < 30).sort((a, b) => a.eur - b.eur).slice(0, 3);
    if (l.length) dopas = true, obejmij([[c.lng, c.lat], ...l.map(s => [s.lng, s.lat])], 12.5);
  }

  /* ---------- w trasie ---------- */
  async function jedz() {
    const my = ++seq, ok = () => my === seq && zyje() && tryb === "trasa";
    if (!cel || !rodzaj) return;
    const id = [skad, ...przez, cel].map(klucz).join(";"), r = rodzaj;
    const tr = T = { id, przez, faza: "trasa", osmStan: "czeka", at: "", objStan: "czeka", obj: OBJ.get(id) || new Map() };
    OBJ.set(id, tr.obj); wiecejG = {};
    wiecej = ruszyl = false;
    odswiez();
    const swiat = Promise.all([granice().then(g => (gr = g)).catch(() => null), srednie(), kurs("CHF")]);
    try { tr.l = TRASY.get(id) || (await droga(skad, cel, przez)); TRASY.set(id, tr.l); }
    catch (e) { await swiat; if (ok()) { tr.faza = "blad"; tr.blad = e.message; odswiez(); obejmij([skad, ...przez, cel].map(m => [m.lng, m.lat])); } return; }
    if (!ok()) return;
    tr.faza = "ceny";
    odswiez();
    obejmij(tr.l.pts);
    await swiat;
    if (!ok()) return;
    tr.odc = gr ? odcinki(gr, tr.l) : [];
    odswiez();
    /* ceny: wzdłuż austriackich odcinków i wokół startu (przed wyjazdem często warto zjechać kawałek w bok) */
    const at = tr.odc.some(o => o.kraj === "AT"), pam = "t" + r + id, swieze = KOMORKI.get(pam);
    let dobrze = true;
    const zDane = pobierzStacje(tr, ok);
    if (at && !(swieze && Date.now() - swieze.at < SWIEZE)) {
      const l = await stacjeAT(tr.l, tr.odc, r);
      if (l.length) { poznaj(r, l); KOMORKI.set(pam, { at: Date.now() }); } else dobrze = false;
    }
    if (!ok()) return;
    if (blisko(skad.lat, skad.lng, 0.2)) dobrze = (await komorka(skad.lat, skad.lng)) && dobrze;
    if (!ok()) return;
    await Promise.race([zDane, czek(9000)]);
    if (!ok()) return;
    ec.blad = !dobrze;
    tr.at = dobrze ? "" : "blad";
    await policzRanking(tr, ok);
    if (!ok()) return;
    tr.faza = "gotowe";
    odswiez();
    policzObjazdy(tr, ok);
    /* najtańsza bywa poza trasą: ma być widać i ją */
    const n = tr.rank && tr.rank[0], v = widac();
    if (n && !ruszyl && widok === "lista" && !wPolu(n, { ...v, n: v.n - (v.n - v.s) * 0.15 })) obejmij([...tr.l.pts, [n.lng, n.lat]]);
  }
  /* stacje z danych do 3 km od trasy i, dla cen, wokół startu; Overpass w zapasie już nie wstrzymuje rankingu */
  async function pobierzStacje(tr, ok) {
    tr.osmStan = "trwa";
    try {
      const [l, st] = await Promise.all([daneTrasa(tr.l, 3), daneObszar(skad.lat - 0.2, skad.lng - 0.3, skad.lat + 0.2, skad.lng + 0.3).catch(() => [])]), k = new Set(l.map(s => s.id));
      for (const s of l) PRZY.set(tr.id + klucz(s), { naKm: s.naKm, bok: s.bok });
      tr.osm = [...l, ...st.filter(s => !k.has(s.id) && (s.ceny.p || s.ceny.d))];
      tr.osmStan = "";
      policzObjazdy(tr, ok);
    } catch { zapasTrasy(tr, ok); }
  }
  async function zapasTrasy(tr, ok) {
    try { const l = await osmTrasa(tr.l); tr.osm = l.map(s => ({ ...s, kraj: gr ? krajPunktu(gr, [s.lng, s.lat]) : "" })); tr.osmStan = "zapas"; }
    catch { tr.osmStan = "blad"; }
    if (ok()) odswiez();
    policzObjazdy(tr, ok);
  }
  /* prawdziwy objazd stacji bez ceny: jedno zapytanie na trasę, o wybrane po całej drodze i te przy postojach z planu */
  async function policzObjazdy(tr, ok) {
    if (!ok() || tr.faza !== "gotowe" || !tr.osm || tr.objStan !== "czeka") return;
    tr.objStan = "trwa"; pam = null;
    const l = bezCen(), pl = policzPlan(), zPlanu = pl && pl.r0 ? pl.r0.postoje.filter(s => s.srednia).flatMap(s => taniePrzy(s).slice(0, 5)) : [], k = kandydaci(l, tr.l.km, 66, [...new Set(zPlanu)]).filter(s => !tr.obj.has(s.key));
    if (k.length) (await objazdy(skad, cel, k, tr.przez, tr.l.wezly)).forEach(s => { if (!s.szac) tr.obj.set(s.key, s.objazd); });
    tr.objStan = "";
    if (ok()) odswiez();
  }
  /* zwykle tanie stacje na postój ze średnią krajową, od najlepszej */
  const taniePrzy = s => { const w = x => kosztS(x) + Math.abs(x.naKm - s.km) * 0.1; return bezCen().filter(x => x.poz < 0 && x.kraj === s.kraj && x.objazd <= 10 && Math.abs(x.naKm - s.km) <= 40).sort((a, b) => w(a) - w(b)).slice(0, 8); };
  async function policzRanking(tr, ok = () => T === tr && zyje()) {
    pam = null;
    const a = auto(), k = wszystkie().filter(s => s.eur > 0).map(s => ({ ...s, ...przyTrasie(s) })).filter(s => s.bok <= 25)
      .sort((x, y) => x.eur * (1 + (x.bok * 2.6 * a.l100) / 100 / LITRY) - y.eur * (1 + (y.bok * 2.6 * a.l100) / 100 / LITRY)).slice(0, 12);
    tr.rank = ranking(k.map(s => ({ ...s, objazd: s.bok * 2.6, szac: true })), LITRY, a.l100);
    if (ok()) odswiez();
    const kl = k.map(s => s.key).join(";");
    if (!k.length) return;
    if (k.some(s => !tr.obj.has(s.key)) && tr.klucze !== kl) { tr.klucze = kl; (await objazdy(skad, cel, k, tr.przez, tr.l.wezly)).forEach(s => { if (!s.szac) tr.obj.set(s.key, s.objazd); }); }
    tr.rank = ranking(k.map(s => (tr.obj.has(s.key) ? { ...s, objazd: tr.obj.get(s.key) } : { ...s, objazd: s.bok * 2.6, szac: true })), LITRY, a.l100);
    if (ok()) odswiez();
  }
  /* na długiej trasie setki stacji z ceną: na każde 15 km zostaje najtańsza (z dojazdem); własne ceny zawsze */
  const przerzedz = (l, l100) => {
    const k = new Map(), koszt = s => s.eur * (1 + (s.bok * 2.6 * l100) / 100 / LITRY);
    for (const s of l) if (s.bok <= 3) { const x = s.moja ? "m" + s.key : s.kraj + Math.floor(s.naKm / 15), y = k.get(x); if (!y || koszt(s) < koszt(y)) k.set(x, s); }
    return [...k.values()];
  };
  /* rysuj() i lista proszą o ten sam plan: liczy się raz */
  let planPam = {};
  function policzPlan() {
    if (!T || !T.l || !T.odc || T.l.km <= 150 || !["gotowe", "ceny"].includes(T.faza)) return null;
    const a = auto(), k = JSON.stringify([T.id, a, rodzaj, T.faza, !!T.osm, (T.rank || []).map(s => [s.key, s.eur]), kursTeraz("CHF"), !!sr, T.obj.size]);
    if (planPam.k !== k) {
      const z = przerzedz(wszystkie().filter(s => s.eur > 0).map(zObj).map(s => (s.szac ? s : { ...s, bok: Math.min(s.bok, s.objazd / 2.6) })), a.l100), /* zmierzony objazd mówi więcej niż odległość od linii */
        m = [...miejscaPlanu(T.l, T.odc, z, T.osm || [], sr || {}, kursTeraz("CHF"))(rodzaj), ...tanieDoPlanu(bezCen().filter(s => s.poz < 0).map(s => ({ ...s, ono: ONO(s) })), k => { const e = sredniaE(k); return e < 99 ? e : 0; })];
      const o = { km: T.l.km, bak: a.bak, jest: a.jest, l100: a.l100, zapas: ZAPAS }, r0 = bezUlgi(planOszczedny(m, o));
      planPam = { k, r0, r: planPrzezTanie(r0, taniePrzy, o), a };
    }
    return planPam;
  }
  function doPlanu(i) { pozycja("pelny"); const x = tresc.querySelectorAll(".m-droga [data-p]")[i]; if (x) { tresc.scrollTop += x.getBoundingClientRect().top - tresc.getBoundingClientRect().top - 90; x.focus({ preventScroll: true }); } }
  const srednie = async () => { if (!sr) try { sr = await kraje(); } catch {} return sr; };

  /* ---------- arkusz ---------- */
  const wierszS = (s, naj, opis, zl) => `<div class="stacja${naj ? " naj" : ""}"><button type="button" data-s="${esc(s.key)}"><span class="m"><b>${esc(s.n)}</b><small>${opis.filter(Boolean).join(", ")}</small>${zl ? `<small>${zl}</small>` : ""}</span>${s.eur ? cenaE(s.eur) : `<span class="cena">${esc(li(s.cena))} ${esc(s.cu)}</span>`}</button></div>`;
  const zrodlo = s => [s.moja ? `<em>${t("Twoja cena")}, ${kiedy(s.at)}</em>` : stara(s) ? `<em>${s.dz ? t("cena z {d}", { d: kiedyS(s) }) : t("cena {k}", { k: kiedy(s.at) })}</em>` : s.otwarte === false ? t("zamknięte") : "", s.cu && s.cu !== "EUR" && s.eur ? `${li(s.cena.toFixed(2))}\u00a0${esc(s.cu)}` : ""];
  const sredniaE = k => { const x = sr && sr[k]; return x && x[rodzaj] ? x[rodzaj] * kursTeraz(x.cu) : 99; };
  const krajW = (k, pod, sam) => {
    const x = sr && sr[k], c = x && x[rodzaj], chf = x && x.cu === "CHF", eur = c && (chf ? c * kursTeraz("CHF") : c), od = x && /^\d{4}-\d\d-\d\d$/.test(x.od) ? dzien(x.od) : "";
    if (!c && !pod) return "";
    return `<div class="row kraj">${naklejka(k)}<span class="m">${esc(kraj(k))}<small>${[pod, chf ? (eur ? `${li(c.toFixed(2))}\u00a0CHF` : t("w CHF")) : "", c ? (sam ? t("średnia") + ", " : "") + t("tydzień od {d}", { d: od }) : t("brak średniej")].filter(Boolean).join(", ")}</small></span>${c ? cenaE(eur || c, eur ? "€" : "CHF") : ""}${zPrzejazdu && c ? `<button type="button" class="btn maly" data-uk="${esc(k)}" aria-label="${t("Użyj średniej: {k}", { k: esc(kraj(k)) })}">${t("Użyj")}</button>` : ""}</div>`;
  };
  const panelKrajow = l => { const w = l.map(([k, p]) => krajW(k, p)).join(""); return w ? `<h3>${t("Średnie w krajach")}</h3><div class="panel">${w}</div>` : ""; };
  /* stacje bez cen na żywo: grupy z nagłówkami; g = [[klucz grupy, nagłówek, stacje, ile na początek]] */
  const poziomT = s => (s.mop && s.poz > 0 ? t("autostrada, zwykle drogo") : s.poz > 0 ? t("zwykle drogo") : "");
  const wierszB = (s, opis) => `<button type="button" class="row" data-s="${esc(s.key)}"><span class="m">${ONO(s) ? `<span class="m-ono">${esc(s.n)}</span>` : esc(s.n)}<small>${opis.filter(Boolean).join(", ")}</small></span>${IK.strzalka}</button>`;
  const ocenaOd = () => `<p class="od">${t("Ocena po marce i położeniu, nie aktualna cena.")}</p>`;
  const grupa = (k, tyt, l, widoczne, wiersz) => l.length ? `<h4 id="m-g${k}">${tyt}</h4>${widoczne.length ? `<div class="panel" data-g4="${k}">${widoczne.map(wiersz).join("")}</div>` : ""}${widoczne.length < l.length ? `<button type="button" class="btn m-wiecej" data-wg="${k}" aria-describedby="m-g${k}">${t("Pokaż więcej")}</button>` : ""}` : "";
  const ILE = [4, 12, 36, 108, 1e4];
  function bezCenTrasa() {
    const l = bezCen();
    if (!l.length) return "";
    const g = grupuj(l), km = T.l.km, czeka = T.faza !== "gotowe" || T.objStan;
    if (!g.t.length && !g.p.length && !g.z.length) return "";
    const tanie = tylkoTanie && g.t.length, w = s => wierszB(s, [`km\u00a0${Math.round(s.naKm)}`, esc(kraj(s.kraj)), s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s), poziomT(s)]);
    const gr1 = (k, tyt) => { const n = ILE[wiecejG[k] || 0]; return grupa(k, tyt, g[k], rozloz(g[k], n, km, wiecejG[k] ? 0 : Math.min(5, km / 20)), w); };
    return `<section class="m-bez" aria-labelledby="m-bh"><h3 id="m-bh">${t("Bez cen na żywo")}</h3>${ocenaOd()}${czeka ? `<p class="pusto">${t("Sprawdzam objazdy…")}</p>` : `${g.t.length && (g.p.length || g.z.length) ? `<div class="m-filtr" role="group" aria-label="${t("Pokaż stacje")}"><button type="button" data-tt="1" aria-pressed="${!!tanie}"><span>${t("Tanie")}</span></button><button type="button" data-tt="0" aria-pressed="${!tanie}"><span>${t("Wszystkie")}</span></button></div>` : ""}${gr1("t", t("Lekki zjazd, zwykle tanio"))}${tanie ? "" : gr1("p", t("Przy samej trasie")) + gr1("z", t("Lekki zjazd"))}`}</section>`;
  }
  const zrodla = od => `<p class="zrodla">${od ? t("Odległości w linii prostej od: {m}.", { m: esc(od) }) + " " : ""}${t("Źródła")}: E-Control, prix-carburants.gouv.fr, MIMIT, goriva.si, mzoe-gor.hr, ${t("Komisja Europejska")}, ${zew("https://openvan.camp/", "OpenVan.camp")} (CC BY 4.0), ${zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")}, OSRM, Frankfurter, Open-Meteo. ${zew("https://benzin.tcs.ch", t("Ceny w Szwajcarii (TCS)"))}</p>`;
  const objazdT = s => t(s.szac ? "objazd ok. {k}" : "objazd {k}", { k: kmT(s.objazd) }).replaceAll(" ", "\u00a0");
  const klopot = (tekst, co) => `<div class="m-klopot"><p>${esc(tekst)}</p>${co ? `<button type="button" class="btn maly" data-znow="${co}">${t("Spróbuj ponownie")}</button>` : ""}</div>`;
  const klopoty = () => [
    bezMapy ? klopot(t("Mapa się nie wczytała, lista działa bez niej.")) : tloBlad && navigator.onLine !== false ? klopot(t("Tło mapy się nie wczytało, ceny i lista działają.")) : "",
    bladTu ? klopot(bladTu) : ""
  ].join("");
  const offline = () => navigator.onLine === false ? klopot(t("Brak internetu. Widać to, co zostało w telefonie.")) : "";
  const naglowek = (tyt, pod = "", wstecz) => `${wstecz ? `<button type="button" class="ib" data-wstecz aria-label="${t("Wstecz do listy")}">${IK.wstecz}</button>` : ""}<div class="m-ty"><h2 id="m-h" tabindex="-1">${tyt}</h2>${pod ? `<p>${pod}</p>` : ""}</div>${wstecz ? "" : `<button type="button" class="lk" id="m-lista">${t("Lista")}</button>`}`;

  const maDane = k => k !== "AT" && Z_CENAMI.includes(k);
  function okolica() {
    const v = widac(), c = ja || dom, z = wszystkie().map(s => ({ ...s, od: odl([c.lng, c.lat], [s.lng, s.lat]) })), tu = z.filter(s => s.cena > 0 && wPolu(s, v)).sort((a, b) => (a.eur || 99) - (b.eur || 99)),
      blisk = tu.length ? tu : z.filter(s => s.cena > 0 && odl([v.lng, v.lat], [s.lng, s.lat]) < 40).sort((a, b) => odl([v.lng, v.lat], [a.lng, a.lat]) - odl([v.lng, v.lat], [b.lng, b.lat])).slice(0, 5),
      naj = tu.length ? najt(tu) : null, l = naj ? [naj, ...tu.filter(s => s !== naj)] : blisk, limit = wiecej ? 40 : 8,
      dy = (v.n - v.s) / 4, dx = (v.e - v.w) / 4, bez = z.filter(s => s.poz != null && !(s.cena > 0) && wPolu(s, { s: v.s - dy, n: v.n + dy, w: v.w - dx, e: v.e + dx })).sort((a, b) => a.od - b.od),
      kr = gr ? [...new Set([...(wPolu(c, v) ? [krajPunktu(gr, [c.lng, c.lat])] : []), ...[0.02, 0.25, 0.5, 0.75, 0.98].flatMap(x => [0.02, 0.25, 0.5, 0.75, 0.98].map(y => krajPunktu(gr, [v.w + (v.e - v.w) * x, v.s + (v.n - v.s) * y])))].filter(Boolean))].sort((a, b) => sredniaE(a) - sredniaE(b)) : [];
    const srodek = l.length ? `<div class="pylon">${l.slice(0, limit).map(s => wierszS(s, s === naj, [esc(s.m), kmT(s.od), ...zrodlo(s)])).join("")}</div>${l.length > limit ? `<button type="button" class="btn m-wiecej" data-wiecej>${t("Pokaż wszystkie ({n})", { n: l.length })}</button>` : ""}`
      : ec.trwa || om.trwa ? `<div class="m-szukam"><p class="pusto">${t("Szukam cen…")}</p></div>` : ec.blad ? "" : `<p class="pusto">${daleko(v) ? t("Przybliż mapę, żeby zobaczyć stacje.") : t("Nie ma tu stacji z ceną. Mają je Austria, Francja, Włochy, Słowenia i Chorwacja.")}</p>`;
    /* bez cen na żywo: od zwykle tanich do drogich, w grupie od najbliższej */
    const same = !l.length && bez.length > 0 && !(ec.trwa || om.trwa), po = [[-1, "t", t("Zwykle tanio")], [0, "p", t("Przeciętnie")], [1, "z", t("Zwykle drogo")]].map(([p, k, tyt]) => { const g = bez.filter(s => s.poz === p), n = ILE[wiecejG[k] || 0]; return grupa(k, tyt, g, g.slice(0, n), s => wierszB(s, [esc(s.m), kmT(s.od), s.mop ? t("przy autostradzie") : ""])); }).join(""),
      bezH = po ? `<section class="m-bez">${same ? "" : `<h3>${t("Bez cen na żywo")}</h3>`}${ocenaOd()}${po}</section>` : "";
    return {
      nag: naglowek(same ? t("Bez cen na żywo") : l.length && !tu.length ? t("Najbliżej z ceną") : t("Najtaniej w okolicy"), ec.trwa && l.length ? t("Odświeżam ceny…") : ""),
      tresc: `${offline() || (ec.blad && !ec.trwa ? klopot(l.length ? t("Nie udało się odświeżyć cen.") : t("Nie udało się pobrać cen stacji."), "ceny") : "")}${same ? "" : srodek}${klopoty()}${bezH}${panelKrajow(kr.map(k => [k]))}${om.blad ? klopot(t("Nie udało się pobrać listy stacji."), "osm") : OBSZAR?.zapas && kr.some(maDane) ? klopot(t("Nie udało się pobrać cen stacji."), "osm") : daleko(v) && l.length ? `<p class="od m-pod">${t("Przybliż mapę, żeby zobaczyć stacje.")}</p>` : ""}${zrodla(c === ja ? t("Twoje położenie") : c.n)}`,
      stan: ec.trwa ? "" : l.length ? `${ile(l.length, "stacja z ceną", "stacje z ceną", "stacji z ceną")}, ${t("najtaniej {c}", { c: euro(l[0].eur) })}` : t("Brak stacji z ceną")
    };
  }
  function planH(pl) {
    const a = auto(), r = pl.r, ost = r && r.postoje.at(-1), koniec = r && a.jest + r.litry - (T.l.km * a.l100) / 100;
    const pola = `<details class="m-auto" data-auto${r ? "" : " open"}><summary><span>${t("Bak {b} l, w nim {j} l, pali {s} l/100 km", { b: lb(a.bak), j: lb(a.jest), s: lb(a.l100) })}</span></summary><div class="m-pola"><div><label for="m-bak">${t("Bak, litry")}</label><input class="in" id="m-bak" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.bak)}"></div><div><label for="m-l100">${t("Spalanie na 100 km")}</label><input class="in" id="m-l100" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.l100)}"></div></div>
      <label for="m-jest" class="m-ile"><span>${t("Teraz w baku")}</span><output id="m-jest-o">${lb(a.jest)} l</output></label><input type="range" id="m-jest" min="0" max="${a.bak}" step="1" value="${a.jest}" style="--p:${(100 * a.jest) / a.bak}%" aria-valuetext="${t("{n} litrów", { n: lb(a.jest) })}"><div class="m-skala" aria-hidden="true"><span>${t("pusty")}</span><span>½</span><span>${t("pełny")}</span></div></details>`;
    const wynik = !r ? `<p class="pusto">${T.faza !== "gotowe" ? t("Układam plan…") : t("Z tym bakiem nie da się ułożyć planu: na części trasy brakuje cen.")}</p>`
      : !r.postoje.length ? `<p class="m-suma"><b>${t("Starczy do celu")}</b><span>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</span></p>`
        : `<p class="m-suma"><b>${t("ok. {x}", { x: euro(r.koszt, 0) })}</b><span>${lb(r.litry, 0)} l, ${ile(r.postoje.length, "postój", "postoje", "postojów")}</span></p>`;
    const drogaP = r && r.postoje.length ? `<ol class="m-droga"><li class="m-kon"><b>${esc(skad.n)}</b><small>${t("w baku {n} l", { n: lb(a.jest) })}</small></li>${r.postoje.map((s, i) => `<li data-p="${i}" tabindex="-1">${naklejka(s.kraj)}<span class="m"><b>${s.tania ? (ONO(s) ? `<span class="m-ono">${esc(s.n)}</span>` : esc(s.n)) : s.srednia ? esc(kraj(s.kraj)) : esc(s.n)}</b><small>km ${Math.round(s.km)}, ${t("dolej {n}", { n: `<strong>${lb(s.litry, 0)}\u00a0l</strong>` })}</small>${s.tania ? `<small>${[esc(s.m), esc(kraj(s.kraj)), t("zwykle tanio"), s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s)].filter(Boolean).join(", ")}</small>` : ""}<small>${s.srednia ? t("średnia w kraju {c}", { c: euro(s.eur) }) : `${s.moja ? t("Twoja cena") : esc([s.m, kraj(s.kraj)].filter(Boolean).join(", "))}, ${euro(s.eur, 3)}${stara(s) ? ", " + kiedyS(s) : ""}`}</small></span><span class="v">${s.srednia ? t("ok. {x}", { x: euro(s.koszt, 0) }) : euro(s.koszt, 0)}</span></li>`).join("")}<li class="m-kon"><b>${esc(cel.n)}</b><small>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</small></li></ol>` : "";
    return `<section aria-labelledby="m-ph"><h3 id="m-ph">${t("Plan tankowania")}</h3>${wynik}${pola}${drogaP}${ost ? `<p class="od m-pod">${t("W baku zawsze zostaje co najmniej {n} l. Kwoty „ok.” są ze średnich krajowych.", { n: ZAPAS })}</p>` : ""}</section>`;
  }
  /* cała trasa do nawigacji: stacje z planu, także zwykle tanie (sama średnia krajowa to nie miejsce), i punkty Przez */
  const doGoogle = (stacje, od) => linkGoogle({ skad, cel, przez: przez.map((m, i) => ({ ...m, km: T.l.wezly[i + 1] })), stacje, od, bezStartu: !!skad.tu || (!!ja && odl([ja.lng, ja.lat], [skad.lng, skad.lat]) < 0.3) });
  const nazwy = l => l.map(m => esc(m.n)).join(", ");
  const pominG = g => g.pominiete.length ? `<p class="od m-gpod">${t("Google przyjmuje najwyżej {n} punkty, pominięto: {s}", { n: MAX_G, s: nazwy(g.pominiete) })}</p>` : "";
  function googleH(pl) {
    const g = doGoogle(T.faza === "gotowe" && pl && pl.r ? pl.r.postoje.filter(s => !s.srednia || s.tania).map(s => ({ n: s.n, lat: s.lat, lng: s.lng, km: s.km })) : []);
    return `<div class="m-google"><a class="btn" id="m-google" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${t("Otwórz w Google Maps")}</a>${g.punkty.length ? `<p class="od m-gpod">${t("Po drodze: {s}", { s: nazwy(g.punkty) })}</p>` : ""}${pominG(g)}</div>`;
  }
  function punktyH() {
    const n = przez.length, b = (i, co, ikona, naz, nie) => `<button type="button" class="ib" data-${co}="${i}" aria-label="${naz}"${nie ? " disabled" : ""}>${ikona}</button>`;
    return {
      nag: naglowek(t("Przez co jedziesz?"), !T || T.faza === "trasa" ? t("Liczę trasę…") : T.l ? `${kmT(T.l.km)}, ${czas(T.l.min)}` : esc(T.blad), true),
      tresc: `<ol class="panel m-lista">${przez.map((m, i) => `<li><span class="m-nr" aria-hidden="true">${i + 1}</span><b>${esc(m.n)}</b>${n > 1 ? b(i, "wyzej", IK.strzalka, t("Wcześniej: {m}", { m: esc(m.n) }), !i) + b(i, "nizej", IK.strzalka, t("Później: {m}", { m: esc(m.n) }), i === n - 1) : ""}${b(i, "usun", IK.zamknij, t("Usuń punkt: {m}", { m: esc(m.n) }))}</li>`).join("")}</ol>${n < MAX_PRZEZ ? `<button type="button" class="btn m-wiecej" data-dodaj>${t("Dodaj punkt")}</button>` : `<p class="od">${t("Najwyżej {n} punktów", { n: MAX_PRZEZ })}</p>`}`, stan: ""
    };
  }
  function wTrasie() {
    if (!T || T.faza === "trasa") return { nag: naglowek(t("Liczę trasę…")), tresc: `${offline()}<div class="m-szukam"></div>${klopoty()}`, stan: "" };
    if (T.faza === "blad") return { nag: naglowek(t("Nie ma trasy")), tresc: offline() + klopot(T.blad, "trasa") + klopoty() + panelKrajow([...new Set([gr && krajPunktu(gr, [skad.lng, skad.lat]), cel.kraj].filter(Boolean))].map(k => [k])) + zrodla(), stan: T.blad };
    const l = T.rank || [], limit = wiecej ? 12 : 4, pl = policzPlan(), odc = new Map();
    for (const o of T.odc || []) { const x = odc.get(o.kraj); if (x) x.km += o.do - o.od; else odc.set(o.kraj, { od: o.od, km: o.do - o.od }); }
    const kr = [...odc].map(([k, o]) => [k, kmT(o.km)]);
    /* porównanie z najtańszą średnią w krajach bez cen stacji */
    const sred = [...odc.keys()].filter(k => !Z_CENAMI.includes(k)).map(k => { const x = sr && sr[k]; return { k, eur: x && x[rodzaj] ? x[rodzaj] * kursTeraz(x.cu) : 0 }; }).filter(x => x.eur).sort((a, b) => a.eur - b.eur)[0], roz = sred && l[0] ? (sred.eur - l[0].razem) * LITRY : 0,
      por = Math.abs(roz) >= 1 && T.l.km <= 150 ? `<p class="m-por">${naklejka(sred.k)}<span>${t(roz > 0 ? "{k} średnio: {c}, czyli drożej o {r}" : "{k} średnio: {c}, czyli taniej o {r}", { k: esc(kraj(sred.k)), c: euro(sred.eur * LITRY), r: `<b>${euro(Math.abs(roz))}</b>` })}</span></p>` : "";
    const rk = l.length ? `<h3>${t("Najtaniej z objazdem")}</h3><p class="od">${t("Razem: {n} l i paliwo na dojazd do stacji", { n: LITRY })}</p><div class="pylon">${l.slice(0, limit).map((s, i) => wierszS(s, !i, [esc(s.m), s.naKm < 1 ? t("przy starcie") : "km\u00a0" + Math.round(s.naKm), s.objazd < 0.3 ? t("po drodze") : objazdT(s), ...zrodlo(s)], t("razem {c}", { c: `<strong>${euro(s.razem * LITRY)}</strong>` }))).join("")}</div>${l.length > limit ? `<button type="button" class="btn m-wiecej" data-wiecej>${t("Pokaż wszystkie ({n})", { n: l.length })}</button>` : ""}${por}`
      : T.faza !== "gotowe" ? `<div class="m-szukam"><p class="pusto">${t("Szukam cen po drodze…")}</p></div>` : T.at === "blad" ? "" : `<p class="pusto">${t("Przy tej trasie nie ma stacji z ceną.")}</p>`;
    return {
      nag: naglowek(`${kmT(T.l.km)}, ${czas(T.l.min)}`, T.faza === "ceny" ? t("Szukam cen po drodze…") : ""),
      tresc: `${uwaga ? `<p class="od m-uwaga">${esc(uwaga)}</p>` : ""}${googleH(pl)}${offline() || (T.at === "blad" ? klopot(l.length ? t("Nie udało się odświeżyć wszystkich cen.") : t("Nie udało się pobrać cen stacji."), "trasa") : "")}${pl && pl.r && !pl.r.postoje.length ? rk + planH(pl) : (pl ? planH(pl) : "") + rk}${klopoty()}${bezCenTrasa()}${panelKrajow(kr)}${T.osmStan === "blad" ? klopot(t("Nie udało się pobrać listy stacji."), "osm") : T.osmStan === "zapas" && [...odc.keys()].some(maDane) ? klopot(t("Nie udało się pobrać cen stacji."), "osm") : ""}${zrodla()}`,
      stan: T.faza !== "gotowe" ? "" : `${t("Trasa {k} km.", { k: lb(T.l.km, 0) })} ${l[0] ? t("Najtaniej: {s}", { s: l[0].n }) : t("Brak stacji z ceną")}`
    };
  }
  function stacjaH() {
    const s = wybrana, x = s.cena > 0, wsp = `${+s.lat},${+s.lng}`, cu = s.cu || WAL[s.kraj] || "EUR", rank = tryb === "trasa" && T && (T.rank || []).find(y => y.key === s.key), g = tryb === "trasa" && T && T.l ? doGoogle([{ n: s.n, lat: s.lat, lng: s.lng, km: przyTrasie(s).naKm }], przyTrasie(s).naKm) : null, wl = [...new Set([cu, "EUR", ...(["AT", "LI", "CH"].includes(s.kraj) ? ["CHF"] : [])])];
    const form = `<form id="m-form" novalidate${wpis ? "" : " hidden"}><label for="m-cena">${x ? t("Nowa cena z pylonu") : t("Wpisz cenę z pylonu")}</label><div class="m-wpis"><input id="m-cena" inputmode="decimal" autocomplete="off" maxlength="7" placeholder="${li("0.000")}" value="${s.moja ? li(s.cena) : ""}" aria-describedby="m-cb"><select id="m-cu" aria-label="${t("Waluta")}">${wl.map(c => `<option${c === cu ? " selected" : ""}>${c}</option>`).join("")}</select></div><div class="err" id="m-cb" role="alert"></div><button type="submit" class="btn pri">${t("Zapisz cenę")}</button></form>`;
    /* bez ceny: ocena słowem i dlaczego */
    const oc = !x && s.poz != null ? [[t("Zwykle tanio"), t("Przeciętnie"), t("Zwykle drogo")][s.poz + 1], ONO(s) ? t("Sieć znana z jednych z najniższych cen w Czechach.") : s.poz < 0 ? t("Ta marka ma zwykle niskie ceny.") : s.poz && s.mop ? t("Stacja przy autostradzie, tam zwykle jest najdrożej.") : s.poz ? t("Ta marka ma zwykle wyższe ceny.") : t("Marka i położenie nie wskazują, że jest tania albo droga.")] : null, tr = !x && tryb === "trasa" && T && T.l ? zObj(s) : null;
    return {
      nag: naglowek(esc(s.n), [esc([s.adres, s.m].filter(Boolean).join(", ")), esc(kraj(s.kraj))].filter(Boolean).join(", "), true),
      tresc: `${x ? `<div class="m-cena${s.moja ? " moja" : ""}"><div>${s.eur ? cenaE(s.eur) : `<span class="cena">${li(s.cena)}</span>`}<i aria-hidden="true">${s.eur ? "€" : esc(s.cu)}</i></div><p>${s.moja ? `${IK.edytuj}<span>${t("Twoja cena z pylonu")}, ${kiedy(s.at)}${s.cu !== "EUR" ? `, ${li(s.cena.toFixed(3))}\u00a0${esc(s.cu)}` : ""}</span>` : `<span>${s.dz ? `${ZRODLO[s.kraj] || t("Dane publiczne")}, ${t("cena z {d}", { d: kiedyS(s) })}` : `E-Control, ${kiedy(s.at)}`}${dni(s.at) || s.otwarte == null ? "" : ", " + (s.otwarte ? t("otwarte") : t("teraz zamknięte"))}</span>`}</p></div>` : ""}
      ${oc ? `<div class="m-ocena${s.poz < 0 ? " tanio" : ""}"><b>${oc[0]}</b><p>${oc[1]}</p></div>` : x ? "" : `<p class="m-fakt">${t("Nie ma aktualnej ceny tej stacji.")}</p>`}${tr ? `<p class="m-fakt">${tr.naKm < 1 ? t("Przy starcie") : t("Kilometr {n} trasy", { n: Math.round(tr.naKm) })}, ${tr.objazd < 0.3 && !tr.szac ? t("bez objazdu") : objazdT(tr)}</p>` : ""}${!x && sr && sr[s.kraj] ? `<div class="panel">${krajW(s.kraj, "", true)}</div>` : ""}
      ${rank ? `<p class="m-fakt">${rank.naKm < 1 ? t("Przy starcie") : t("Kilometr {n} trasy", { n: Math.round(rank.naKm) })}, ${rank.objazd < 0.3 ? t("bez objazdu") : objazdT(rank)}. ${t("{n} l z dojazdem: {c}", { n: LITRY, c: `<b>${euro(rank.razem * LITRY)}</b>` })}</p>` : ""}
      <div class="acts"><a class="btn${g ? " m-przezst" : ""}" href="${g ? esc(g.url) : `https://www.google.com/${NA}${wsp}`}" target="_blank" rel="noopener noreferrer">${g ? t("Nawiguj przez tę stację do celu") : t("Nawiguj")}</a>${zPrzejazdu && x ? `<button type="button" class="btn pri" id="m-uzyj">${t("Użyj ceny")}</button>` : ""}</div>${g ? pominG(g) : ""}${!x && s.poz != null ? `<a class="lk m-sprawdz" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${s.n} ${wsp}`)}" target="_blank" rel="noopener noreferrer">${t("Sprawdź cenę w Google Maps")}</a>` : ""}
      ${s.moja ? `<div class="m-zmien"><button type="button" class="lk" id="m-zm">${t("Zmień cenę")}</button><button type="button" class="lk" id="m-us">${t("Usuń cenę")}</button></div>${form}` : x ? "" : `<div class="m-zmien"${wpis ? " hidden" : ""}><button type="button" class="lk" id="m-zm">${t("Wpisz cenę")}</button></div>${form}`}`,
      stan: ""
    };
  }
  function szukajH() {
    const co = szukane === "skad" ? STARTY.filter(m => m.n !== dom.n) : CELE, l = szukane === "skad" ? [dom, ...co] : co;
    return {
      nag: naglowek(szukane === "przez" ? t("Przez co jedziesz?") : szukane === "cel" ? t("Dokąd jedziesz?") : t("Skąd ruszasz?"), "", true),
      tresc: `<input class="in" id="m-q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="8000" placeholder="${t("Miejscowość, adres albo sklep")}" aria-label="${szukane === "przez" ? t("Przez") : szukane === "cel" ? t("Dokąd") : t("Skąd")}"${szukane === "cel" ? ` aria-describedby="m-ql0"` : ""}>${szukane === "cel" ? `<p class="od m-gpod" id="m-ql0">${t("Możesz też wkleić link z trasą z Google Maps.")}</p>` : ""}<div class="err" id="m-qe" role="alert"></div><div id="m-ql"></div>
      <div class="chips m-gotowe">${szukane === "skad" ? `<button type="button" class="chip" data-tu>${IK.tutaj}<span>${t("Tu, gdzie jestem")}</span></button>` : ""}${l.map((m, i) => `<button type="button" class="chip" data-g="${i}"><span>${esc(m.n)}</span></button>`).join("")}</div>`, stan: "", l
    };
  }
  const paliwoH = () => ({ nag: `<div class="m-ty"><h2 id="m-h" tabindex="-1">${t("Co tankujesz?")}</h2></div>`, tresc: `<div class="rodzaj paliwa" role="group" aria-label="${t("Paliwo")}"><button type="button" data-r="p" aria-pressed="false"><b>${t("Benzyna")}</b></button><button type="button" data-r="d" aria-pressed="false"><b>${t("Diesel")}</b></button></div>`, stan: "" });

  const ostatni = {};
  let gotowe = [], pamSkrol = 0;
  function rysujListe() {
    if (!zyje()) return;
    const w = !rodzaj ? paliwoH() : widok === "stacja" ? stacjaH() : widok === "szukaj" ? szukajH() : widok === "punkty" ? punktyH() : tryb === "trasa" ? wTrasie() : okolica();
    /* nic nie skacze, gdy nic się nie zmieniło; w polach z kursorem lista czeka */
    const pisze = tresc.contains(document.activeElement) && document.activeElement.matches("input,select") && ostatni.widok === widok;
    if (w.nag !== ostatni.nag) zFokusem(nag, () => (nag.innerHTML = ostatni.nag = w.nag));
    if (w.tresc !== ostatni.tresc && !(pisze && widok === "szukaj")) {
      const o = {}, sk = tresc.scrollTop, stary = document.activeElement, poz2 = pisze && stary.type !== "range" ? [stary.selectionStart, stary.value] : null;
      for (const x of ["data-auto"]) { const e = tresc.querySelector(`[${x}]`); if (e) o[x] = e.open; }
      const wart = widok === "stacja" && ostatni.widok === widok && ostatni.st === wybrana.key && !wybrana.moja && !(wybrana.cena > 0) ? tresc.querySelector("#m-cena")?.value : null;
      zFokusem(tresc, () => (tresc.innerHTML = ostatni.tresc = w.tresc));
      for (const [x, on] of Object.entries(o)) { const e = tresc.querySelector(`[${x}]`); if (e) e.open = on; }
      if (wart) tresc.querySelector("#m-cena").value = wart;
      if (poz2 && document.activeElement.id === stary.id) { document.activeElement.value = poz2[1]; try { document.activeElement.setSelectionRange(poz2[0], poz2[0]); } catch {} }
      tresc.scrollTop = ostatni.widok === widok ? sk : widok === "lista" ? pamSkrol : 0;
      if (widok === "szukaj") { gotowe = w.l; szukanie(); }
    }
    ostatni.widok = widok; ostatni.st = wybrana?.key;
    const st = sel("#m-stan"), mow = zapowiedz || w.stan;
    zapowiedz = ""; if (mow && st.textContent !== mow) st.textContent = mow;
    d.classList.toggle("bez-wyboru", !rodzaj);
    ustaw();
  }
  function gora() {
    d.querySelectorAll("[data-tryb]").forEach(b => press(b, b.dataset.tryb === tryb));
    const k = sel("#m-kier"); k.hidden = tryb !== "trasa";
    sel("#m-skad").textContent = skad.n; sel("#m-cel").textContent = cel ? cel.n : t("Wybierz");
    sel("#m-odwroc").disabled = !cel;
    sel("#m-przez").hidden = !cel;
    const pk = sel("#m-punkty"), nz = przez.map(m => m.n).join(", ");
    pk.hidden = !przez.length; pk.lastElementChild.textContent = nz; pk.setAttribute("aria-label", t("Przez: {s}. Zmień punkty", { s: nz }));
    const dp = sel("#m-dodaj"); dp.disabled = przez.length >= MAX_PRZEZ; dp.classList.toggle("sam", !przez.length); dp.setAttribute("aria-label", dp.disabled ? t("Najwyżej {n} punktów", { n: MAX_PRZEZ }) : t("Dodaj punkt"));
    const p = sel("#m-pal"), pal = rodzaj === "d" ? t("Diesel") : t("Benzyna");
    p.hidden = !rodzaj; p.lastElementChild.textContent = pal; p.setAttribute("aria-label", rodzaj === "d" ? t("Paliwo: Diesel. Zmień na benzynę") : t("Paliwo: Benzyna. Zmień na diesel"));
  }
  const odswiez = () => { if (!zyje()) return; pam = null; if (wybrana) { const n = pokazane().find(s => s.key === wybrana.key); if (n) wybrana = { ...n }; } gora(); rysujListe(); rysuj(); };

  /* ---------- wysokość arkusza ---------- */
  const wys = p => {
    const { h, g } = wym(), pas = sel(".m-pas").getBoundingClientRect().bottom - d.getBoundingClientRect().top, ch = chwyt.offsetHeight, pelny = h - pas - 8;
    if (szeroko()) return p === "zwin" ? ch + 8 : pelny + pas - 6;
    if (p === "pelny") return pelny;
    const s = tresc.querySelector(".stacja,.m-bez .row,.m-suma,.pusto,.m-klopot"), pierwszy = s ? s.getBoundingClientRect().bottom - tresc.getBoundingClientRect().top + tresc.scrollTop + 4 : 76, zwin = ch + Math.min(pierwszy, h * 0.3);
    if (p === "zwin") return Math.min(zwin, h * 0.45);
    if (p === "tresc") return Math.min(ch + Math.max(...[...tresc.children].map(e => e.getBoundingClientRect().bottom)) /* ukryty formularz ma 0 */ - tresc.getBoundingClientRect().top + tresc.scrollTop + parseFloat(getComputedStyle(tresc).paddingBottom), Math.max(h - g - 90, h * 0.55));
    return Math.max(h * (h < 700 ? 0.42 : 0.47), Math.min(zwin, h * 0.6));
  };
  function ustaw() {
    const p = widok === "szukaj" ? "pelny" : widok === "stacja" || widok === "punkty" || !rodzaj ? "tresc" : poz;
    if (ark.classList.contains("ciagnie")) return; /* palec trzyma arkusz: odpowiedź z sieci mu go nie wyrywa */
    celH = Math.round(wys(p));
    ark.style.setProperty("--h", celH + "px");
    ark.classList.toggle("cala", p === "pelny" && !szeroko());
    wTym = p;
    /* duży tekst na małym ekranie: przyciski nad arkuszem nie wchodzą na górne tablice */
    ark.classList.toggle("ciasno", !szeroko() && wym().h - celH - wym().g < sel(".m-nad").offsetHeight + 6);
    const u = sel("#m-uchwyt");
    u.hidden = p !== poz; u.setAttribute("aria-label", poz === "pelny" ? t("Zwiń listę") : t("Rozwiń listę")); u.setAttribute("aria-expanded", poz !== "zwin");
  }
  function pozycja(p) { poz = p; ustaw(); setTimeout(() => zyje() && tryb === "okolica" && widok === "lista" && rysujListe(), ruch() ? 260 : 0); }
  sel("#m-uchwyt").onclick = () => pozycja(poz === "pol" ? "pelny" : poz === "pelny" ? "zwin" : "pol");
  sel("#m-uchwyt").onkeydown = e => { const i = ["zwin", "pol", "pelny"], n = i.indexOf(poz) + (e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0); if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); if (i[n]) pozycja(i[n]); } };
  /* przeciąganie: palcem za całość, dopóki nie jest rozwinięty; myszą za górę */
  {
    let g = null, poCiagu = false;
    const start = (x, y, cel) => { poCiagu = false; g = { x, y, h: ark.offsetHeight, w: chwyt.contains(cel), t: 0, y1: y, on: null, t0: performance.now() }; };
    const ciag = (x, y) => {
      if (!g) return false;
      const dy = y - g.y, dx = x - g.x;
      if (g.on === null) { if (Math.hypot(dx, dy) < 7) return false; g.on = Math.abs(dy) > Math.abs(dx) && wTym === poz && !szeroko() && (g.w || poz !== "pelny" || (tresc.scrollTop <= 0 && dy > 0)); if (g.on) ark.classList.add("ciagnie"); }
      if (!g.on) return false;
      const n = performance.now(); g.v = (y - g.y1) / Math.max(1, n - (g.t1 || g.t0)); g.y1 = y; g.t1 = n;
      ark.style.setProperty("--h", Math.max(60, Math.min(wys("pelny"), g.h - dy)) + "px");
      return true;
    };
    const stop = () => {
      if (g && g.on) {
        ark.classList.remove("ciagnie"); poCiagu = true;
        const h = ark.offsetHeight, l = ["zwin", "pol", "pelny"].map(p => [p, wys(p)]), i = l.findIndex(x => x[0] === poz);
        const szybko = Math.abs(g.v || 0) > 0.45 && performance.now() - g.t1 < 80;
        pozycja(szybko ? (l.filter(x => (g.v < 0 ? x[1] > g.h + 4 : x[1] < g.h - 4)).sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0] || l[i])[0] : l.sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0][0]);
      }
      g = null;
    };
    ark.addEventListener("pointerdown", () => { poCiagu = false; }, true);
    ark.addEventListener("touchstart", e => { if (e.touches.length === 1 && !e.target.closest("input,select,.m-nad")) start(e.touches[0].clientX, e.touches[0].clientY, e.target); else g = null; }, { passive: true });
    ark.addEventListener("touchmove", e => { if (ciag(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
    ark.addEventListener("touchend", stop); ark.addEventListener("touchcancel", stop);
    chwyt.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch" || e.button) return;
      start(e.clientX, e.clientY, e.target);
      const m = x => ciag(x.clientX, x.clientY), k = () => { ["pointerup", "pointercancel"].forEach(z => removeEventListener(z, k)); removeEventListener("pointermove", m); stop(); };
      addEventListener("pointermove", m); addEventListener("pointerup", k); addEventListener("pointercancel", k);
    });
    d.addEventListener("dragstart", e => e.preventDefault());
    ark.addEventListener("click", e => { if (poCiagu && e.detail) { poCiagu = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- czynności ---------- */
  function otworz(key) {
    const s = (tryb === "trasa" && T ? pokazane() : wszystkie()).find(x => x.key === key);
    if (!s) return;
    if (widok === "lista") { pamSkrol = tresc.scrollTop; powrot = tresc.contains(document.activeElement) ? key : null; }
    widok = "stacja"; wybrana = s; dopas = true; wpis = false;
    kurs(s.cu || WAL[s.kraj]).then(() => zyje() && wybrana?.key === key && odswiez());
    odswiez();
    sel("#m-h").focus({ preventScroll: true });
    const o = okienko(), p = map && map.project([s.lng, s.lat]);
    if (p && (p.x < o.x0 + 40 || p.x > o.x1 - 40 || p.y < o.y0 + 60 || p.y > o.y1 - 84)) leci(s);
  }
  function doListy() {
    if (widok === "szukaj" && !cel && tryb === "trasa") tryb = "okolica";
    widok = "lista"; wybrana = null;
    odswiez();
    const p = powrot && tresc.querySelector(`[data-s="${CSS.escape(powrot)}"]`);
    powrot = null;
    (p || sel("#m-h"))?.focus({ preventScroll: true });
    if (tryb === "okolica") poRuchu();
  }
  function otworzSzukanie(k) { szukane = k; widok = "szukaj"; wybrana = null; ostatni.tresc = null; odswiez(); sel("#m-q").focus({ preventScroll: true }); }
  function wybierzMiejsce(m) {
    const x = { n: String(m.n).slice(0, 40), lat: +m.lat, lng: +m.lng, kraj: m.kraj || "" };
    if (m === ja) x.tu = 1;
    if (szukane === "przez" && cel) return dodajPunkt(x);
    if (szukane === "cel") cel = x; else skad = x;
    przez = []; uwaga = "";
    tryb = "trasa"; widok = "lista"; poz = "pol"; pamSkrol = 0;
    if (!cel) return otworzSzukanie("cel");
    jedz(); odswiez();
    sel("#m-h").focus({ preventScroll: true });
  }
  /* ---------- punkty Przez ---------- */
  function otworzPunkty() { if (!przez.length) return; widok = "punkty"; wybrana = null; zdejmijWybor(); odswiez(); sel("#m-h").focus({ preventScroll: true }); }
  function dodajPunkt(x) {
    if (przez.length >= MAX_PRZEZ) return;
    przez = wstawPunkt(skad, przez, cel, x); uwaga = "";
    zapowiedz = t("Dodano punkt {i}: {m}.", { i: przez.indexOf(x) + 1, m: x.n });
    tryb = "trasa"; widok = "lista"; wybrana = null; poz = "pol"; pamSkrol = 0;
    jedz(); odswiez();
    sel("#m-h").focus({ preventScroll: true });
  }
  function zmienPunkty(l, tekst, fokus) {
    przez = l; uwaga = ""; zapowiedz = tekst;
    if (!l.length) widok = "lista";
    jedz(); odswiez();
    (fokus.map(x => tresc.querySelector(x)).find(e => e && !e.disabled) || sel("#m-h")).focus({ preventScroll: true });
  }
  function przesun(i, o) {
    const l = [...przez], [m] = l.splice(i, 1), n = i + o;
    l.splice(n, 0, m);
    zmienPunkty(l, t("{m}: punkt {i} z {n}.", { m: m.n, i: n + 1, n: l.length }), o < 0 ? [`[data-wyzej="${n}"]`, `[data-nizej="${n}"]`] : [`[data-nizej="${n}"]`, `[data-wyzej="${n}"]`]);
  }
  /* nazwa punktu z mapy albo ze współrzędnych: gotowe miejsce obok, inaczej miejscowość z Photona; bez odpowiedzi zostaje „Punkt na mapie” */
  const obok = x => [dom, ...CELE, ...STARTY].find(m => m.n !== t("Moje położenie") && odl([m.lng, m.lat], [x.lng, x.lat]) < 1.5)?.n;
  async function nazwij(x) {
    const n = await najblizsze(x.lat, x.lng).catch(() => "");
    if (!n || !zyje()) return;
    x.n = n;
    odswiez();
  }
  const zWspolrzednych = p => { const n = obok(p), x = { n: n || t("Punkt na mapie"), lat: +(+p.lat).toFixed(5), lng: +(+p.lng).toFixed(5), kraj: "" }; if (!n) nazwij(x); return x; };
  /* ---------- wklejony link z Google Maps ---------- */
  async function zLinku(lk, wazne, blad) {
    if (lk.blad) return blad(lk.blad === "krotki" ? t("Skróconego linku nie da się tu odczytać. Wybierz cel, a potem dodaj punkty ręcznie.") : t("W tym linku nie ma trasy, którą da się odczytać."));
    try {
      const l = await Promise.all(lk.punkty.map(async p => {
        if (p.tu) { const m = await gdzieJestem(); return m ? { ...m, kraj: "", tu: 1 } : skad; }
        const krotka = (p.n || "").split(",")[0].trim().slice(0, 40);
        if (p.lat != null) return krotka ? { n: krotka, lat: p.lat, lng: p.lng, kraj: "" } : p;
        const w = (await dokladnie(p.n).catch(() => []))[0] || (await miejsca(p.n, skad))[0] || (krotka !== p.n && (await miejsca(krotka, skad))[0]);
        if (!w) throw new Error(t("Nie udało się znaleźć: {m}", { m: p.n }));
        return { n: String(w.n).slice(0, 40), lat: +w.lat, lng: +w.lng, kraj: w.kraj || "" };
      }));
      if (!wazne()) return;
      const [a, ...sr] = l.map(p => (p.n ? p : zWspolrzednych(p))), b = sr.pop();
      skad = a; cel = b; przez = sr;
      uwaga = [lk.za ? t("Z linku zostało {n} punktów, więcej się nie mieści.", { n: MAX_PRZEZ }) : "", lk.bezCiagu ? t("Punktów przeciągniętych w Google nie udało się odczytać, dodaj je ręcznie.") : ""].filter(Boolean).join(" ");
      zapowiedz = [t("Trasa z Google Maps wczytana."), uwaga].filter(Boolean).join(" ");
      tryb = "trasa"; widok = "lista"; wybrana = null; poz = "pol"; pamSkrol = 0; bladTu = "";
      jedz(); odswiez();
      sel("#m-h").focus({ preventScroll: true });
    } catch (e) { if (wazne()) blad(e.message); }
  }
  /* ---------- przytrzymanie palca (albo prawy przycisk) na mapie ---------- */
  let wybor = null, poPrzytrzymaniu = false;
  const zdejmijWybor = () => { wybor?.remove(); wybor = null; };
  function pokazWybor(x, y) {
    if (!map || tryb !== "trasa" || !cel || !rodzaj) return;
    zdejmijWybor();
    const m = map.unproject([x, y]), { w } = wym(), o = okienko(), pelno = przez.length >= MAX_PRZEZ, el = document.createElement("div"), b = document.createElement("button");
    el.className = "m-tedy"; b.type = "button"; b.textContent = pelno ? t("Najwyżej {n} punktów", { n: MAX_PRZEZ }) : t("Jedź tędy"); b.disabled = pelno;
    b.onclick = e => { e.stopPropagation(); zdejmijWybor(); dodajPunkt(zWspolrzednych(m)); };
    el.append(b);
    const pion = y - o.y0 < 84 ? "top" : "bottom", bok = x < 90 ? "-left" : x > w - 90 ? "-right" : "";
    el.classList.add(pion === "top" ? "dol" : "gora");
    wybor = new GL.Marker({ element: el, anchor: pion + bok, offset: [bok === "-left" ? -14 : bok ? 14 : 0, 0] }).setLngLat(m).addTo(map);
    ["aria-label", "role", "tabindex"].forEach(k => el.removeAttribute(k));
    sel("#m-stan").textContent = b.textContent;
  }
  function przytrzymanie(k) {
    let p = null, tp;
    const stop = () => { clearTimeout(tp); p = null; }, na = e => { const r = k.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    k.addEventListener("pointerdown", e => {
      const drugi = !e.isPrimary;
      stop(); poPrzytrzymaniu = false;
      if (drugi || e.button || e.target.closest(".maplibregl-marker")) return;
      p = { x: e.clientX, y: e.clientY };
      tp = setTimeout(() => { p = null; if (tryb === "trasa" && cel) { poPrzytrzymaniu = true; pokazWybor(...na(e)); } }, 500);
    }, true);
    k.addEventListener("pointermove", e => { if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) stop(); }, true);
    for (const z of ["pointerup", "pointercancel", "wheel"]) k.addEventListener(z, stop, { capture: true, passive: true });
    k.addEventListener("contextmenu", e => { if (tryb !== "trasa" || e.target.closest(".maplibregl-marker")) return; e.preventDefault(); stop(); if (!poPrzytrzymaniu) pokazWybor(...na(e)); }, true);
  }
  function szukanie() {
    const q = sel("#m-q"), box = sel("#m-ql"), er = sel("#m-qe");
    let nr = 0, tmr, l = [];
    const szukaj = async () => {
      const x = q.value.trim(), my = ++nr, lk = czytajLink(x);
      if (lk) {
        l = []; box.innerHTML = lk.blad ? "" : `<p class="pusto">${t("Odczytuję trasę…")}</p>`;
        return void zLinku(lk, () => my === nr && box.isConnected && zyje(), m => { box.innerHTML = ""; er.textContent = m; });
      }
      if (x.length < 3) return;
      try {
        const y = await miejsca(x, skad);
        if (my !== nr || !box.isConnected) return;
        l = y; pokaz(true);
      } catch (e) { if (my === nr && box.isConnected) er.textContent = e.message; }
    };
    const wiecejM = async () => {
      const x = q.value.trim(), my = ++nr;
      box.querySelector("[data-dokl]")?.setAttribute("aria-busy", "true");
      try { const y = await dokladnie(x); if (my !== nr || !box.isConnected) return; l = y; pokaz(false); q.focus({ preventScroll: true }); }
      catch { if (my === nr && box.isConnected) { er.textContent = t("Nie udało się wyszukać miejsca"); box.querySelector("[data-dokl]")?.removeAttribute("aria-busy"); } }
    };
    const pokaz = dalej => {
        box.innerHTML = (l.length ? `<div class="panel">${l.map((m, i) => `<button type="button" class="row" data-j="${i}"><span class="m">${esc(m.n)}<small>${esc([m.region, kraj(m.kraj)].filter(Boolean).join(", "))}</small></span></button>`).join("")}</div>` : `<p class="pusto">${t("Nie ma takiego miejsca")}</p>`) + (dalej ? `<button type="button" class="lk" data-dokl>${t("Szukaj dokładniej")}</button>` : "");
    };
    q.oninput = () => { er.textContent = ""; nr++; clearTimeout(tmr); if (q.value.trim().length < 3) { l = []; box.innerHTML = ""; } else tmr = setTimeout(szukaj, 350); };
    q.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (l[0] && !czytajLink(q.value)) wybierzMiejsce(l[0]); else { clearTimeout(tmr); szukaj(); } } };
    box.onclick = e => { if (e.target.closest("[data-dokl]")) return void wiecejM(); const b = e.target.closest("[data-j]"); if (b) wybierzMiejsce(l[b.dataset.j]); };
  }
  async function gdzieJestem() {
    const b = sel("#m-tu");
    b.setAttribute("aria-busy", "true"); bladTu = "";
    try { const m = await tutaj(); ja = { n: t("Moje położenie"), lat: +m.lat.toFixed(3), lng: +m.lng.toFixed(3) }; return zyje() ? ja : null; }
    catch (e) { bladTu = e.message; return null; }
    finally { b.removeAttribute("aria-busy"); if (zyje()) { b.classList.toggle("jest", !!ja && !bladTu); odswiez(); if (bladTu) sel("#m-stan").textContent = bladTu; } }
  }
  const oddaj = (cena, cu, sk) => { const e = !["EUR", "CHF"].includes(cu || "EUR"); uzyj?.(e ? +(cena * kursTeraz(cu)).toFixed(3) : cena, e ? "EUR" : cu || "EUR", sk, ...(przez.length && T && T.l && zFormularza === klucz(skad) + ";" + klucz(cel) ? [Math.max(0.1, Math.round(T.l.km * 10) / 10)] : [])); zamknij(); };
  function znow(co) {
    if (co === "trasa") return void jedz();
    if (co === "osm") { if (tryb === "trasa") return void jedz(); om.blad = false; OBSZAR = null; return void obszar(); }
    for (const [k, x] of KOMORKI) if (x.zle) KOMORKI.delete(k);
    dopytaj();
  }
  sel("#m-x").onclick = () => zamknij();
  d.querySelector(".m-tryb").onclick = e => {
    const b = e.target.closest("[data-tryb]");
    if (!b || (b.dataset.tryb === tryb && widok === "lista")) return;
    zdejmijWybor();
    tryb = b.dataset.tryb; widok = "lista"; wybrana = null; wiecej = false; wiecejG = {}; pamSkrol = 0;
    if (tryb === "trasa" && !cel && rodzaj) return otworzSzukanie("cel");
    odswiez();
    if (tryb === "trasa") jedz(); else { seq++; leci(ja || dom, 10.5); ruszyl = dopas = false; poRuchu(); }
  };
  sel("#m-kier").onclick = e => { const b = e.target.closest("[data-szukaj]"); if (!rodzaj) return; if (b) otworzSzukanie(b.dataset.szukaj); else if (e.target.closest("#m-punkty")) otworzPunkty(); };
  sel("#m-odwroc").onclick = () => { if (!cel) return; [skad, cel] = [cel, skad]; przez = [...przez].reverse(); uwaga = ""; widok = "lista"; wybrana = null; jedz(); odswiez(); };
  sel("#m-pal").onclick = () => zPaliwem(rodzaj === "p" ? "d" : "p");
  sel("#m-tu").onclick = async () => { const m = await gdzieJestem(); if (!m) return; ruszyl = false; dopas = true; leci(m, Math.max(map?.getZoom() || 0, 11.5)); if (tryb === "okolica") poRuchu(); };
  function zPaliwem(r) {
    rodzaj = r; zapamietaj({ rodzaj: r });
    if (widok === "stacja") { widok = "lista"; wybrana = null; }
    if (tryb === "trasa") { if (cel) jedz(); else return otworzSzukanie("cel"); }
    odswiez();
    if (tryb === "okolica") dopytaj();
  }
  nag.onclick = e => { if (e.target.closest("[data-wstecz]")) doListy(); else if (e.target.closest("#m-lista")) lista?.(); };
  tresc.onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    const x = b.dataset;
    if (x.s) otworz(x.s);
    else if (x.usun) { const i = +x.usun; zmienPunkty(przez.filter((_, j) => j !== i), t("Usunięto punkt: {m}.", { m: przez[i].n }), [`[data-usun="${i}"]`, `[data-usun="${i - 1}"]`]); }
    else if (x.wyzej) przesun(+x.wyzej, -1);
    else if (x.nizej) przesun(+x.nizej, 1);
    else if ("dodaj" in x) otworzSzukanie("przez");
    else if (x.r) { zPaliwem(x.r); sel("#m-h")?.focus({ preventScroll: true }); }
    else if (x.znow) znow(x.znow);
    else if ("wiecej" in x) { wiecej = true; rysujListe(); tresc.querySelectorAll("[data-s]")[tryb === "trasa" ? 4 : 8]?.focus({ preventScroll: true }); }
    else if (x.tt) { tylkoTanie = x.tt === "1"; rysujListe(); }
    else if (x.wg) {
      const juz = new Set([...tresc.querySelectorAll(`[data-g4="${x.wg}"] [data-s]`)].map(e => e.dataset.s));
      wiecejG[x.wg] = (wiecejG[x.wg] || 0) + 1; rysujListe();
      [...tresc.querySelectorAll(`[data-g4="${x.wg}"] [data-s]`)].find(e => !juz.has(e.dataset.s))?.focus({ preventScroll: true });
    }
    else if (x.g) wybierzMiejsce(gotowe[x.g]);
    else if ("tu" in x) { b.disabled = true; const m = await gdzieJestem(); if (!zyje() || widok !== "szukaj") return; b.disabled = false; if (m) wybierzMiejsce(m); else sel("#m-qe").textContent = bladTu; }
    else if (x.uk) { const k = sr[x.uk]; oddaj(k[rodzaj], k.cu, kraj(x.uk) + ", " + t("średnia z tygodnia")); }
    else if (b.id === "m-uzyj") { const s = wybrana; oddaj(s.cena, s.cu, s.n + (s.m && !s.n.toLowerCase().includes(s.m.toLowerCase()) ? ", " + s.m : "") + ", " + (stara(s) || s.dz ? kiedyS(s) : dni(s.at) ? kiedy(s.at) : t("dziś"))); }
    else if (b.id === "m-zm") { wpis = true; rysujListe(); sel("#m-cena").select(); sel("#m-form").scrollIntoView({ block: "nearest" }); }
    else if (b.id === "m-us") { zapiszCene(wybrana, rodzaj, 0); wybrana = { ...wybrana, cena: null, moja: false, cu: "", eur: 0 }; poCenie(); }
  };
  const poCenie = () => { wpis = false; planPam = {}; odswiez(); if (tryb === "trasa" && T && T.l) policzRanking(T); sel("#m-h").focus({ preventScroll: true }); };
  tresc.addEventListener("submit", async e => {
    e.preventDefault();
    const cu = sel("#m-cu").value, [a, b] = ZAKRES[cu] || [0.3, 2000], w = num(sel("#m-cena").value);
    /* „1789” z klawiatury bez przecinka to 1,789 */
    const c = ["EUR", "CHF"].includes(cu) ? [w, w / 100, w / 1000].find(x => x >= a && x <= b && (x === w || w >= 100)) : w;
    if (!(c >= a && c <= b)) { sel("#m-cb").textContent = t("Wpisz cenę za litr w {w}, np. {p}", { w: cu, p: li({ CHF: "1.789", EUR: "1.619", CZK: "38.90", PLN: "5.99", HUF: "609" }[cu] || a * 2) }); ustaw(); return void sel("#m-cena").focus(); }
    const s = wybrana;
    document.activeElement?.blur();
    zapiszCene(s, rodzaj, +c.toFixed(3), cu);
    wybrana = opisz({ ...s, cena: null, moja: false });
    poCenie();
    await kurs(cu);
    if (zyje() && wybrana?.key === s.key) { wybrana = opisz({ ...s, cena: null, moja: false }); poCenie(); }
  });
  /* dane auta: suwak od razu pokazuje litry, plan liczy się po puszczeniu */
  tresc.addEventListener("input", e => { const i = e.target; if (i.id === "m-jest") { i.style.setProperty("--p", (100 * i.value) / i.max + "%"); i.setAttribute("aria-valuetext", t("{n} litrów", { n: i.value })); sel("#m-jest-o").textContent = i.value + " l"; } if (i.id === "m-cena") sel("#m-cb").textContent = ""; });
  tresc.addEventListener("change", e => {
    const i = e.target, a = auto();
    if (!["m-bak", "m-l100", "m-jest"].includes(i.id)) return;
    const v = num(i.value);
    if (i.id === "m-bak" && v >= 10 && v <= 200) { a.jest = Math.min(v, a.jest); a.bak = Math.round(v); }
    if (i.id === "m-l100" && v >= 1 && v <= 40) a.l100 = v;
    if (i.id === "m-jest") a.jest = +i.value;
    if (i.id !== "m-jest") i.value = li(i.id === "m-bak" ? a.bak : a.l100);
    Object.assign(P, a); zapisz();
    const o = tresc.querySelector("[data-auto]")?.open;
    odswiez();
    if (o) tresc.querySelector("[data-auto]").open = true;
    if (i.id === "m-l100" && T && T.l) policzRanking(T);
  });
  tresc.addEventListener("wheel", e => { if (!szeroko() && poz !== "pelny" && wTym === poz && e.deltaY > 0) pozycja("pelny"); }, { passive: true });

  /* ---------- zamykanie: X, Esc i wstecz ---------- */
  let zHist = false;
  const wstecz = () => { zHist = true; if (widok !== "lista" && rodzaj) { try { history.pushState({ mapa: 1 }, ""); zHist = false; } catch {} doListy(); } else zamknij(); };
  try { history.pushState({ mapa: 1 }, ""); } catch {}
  const siec = () => { odswiez(); if (navigator.onLine !== false) { if (tloBlad) wczytajTlo(); znow(tryb === "trasa" ? "trasa" : "ceny"); } };
  const rozmiar = () => { ustaw(); rysuj(); };
  addEventListener("popstate", wstecz); addEventListener("online", siec); addEventListener("offline", siec); addEventListener("resize", rozmiar);
  function zamknij() { if (d.open) d.close(); }
  d.addEventListener("cancel", e => { if (e.target !== d) return; if (widok !== "lista" && rodzaj) { e.preventDefault(); doListy(); } });
  d.addEventListener("close", () => {
    seq++; clearTimeout(tm);
    if (przez.length) SESJA = { skad, cel, przez }; else if (zSesji) SESJA = null;
    removeEventListener("popstate", wstecz); removeEventListener("online", siec); removeEventListener("offline", siec); removeEventListener("resize", rozmiar);
    try { map?.remove(); } catch {}
    map = null; d.remove();
    if (!zHist && history.state?.mapa) history.back();
  });

  /* ---------- start ---------- */
  async function wczytajTlo() {
    const c = new AbortController(), tmr = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(TLO, { signal: c.signal }); if (!r.ok) throw 0;
      const j = await r.json(); if (!Array.isArray(j.layers)) throw 0;
      /* woda i ląd w odcieniach apki, żeby tablice były najmocniejsze */
      for (const w of j.layers) { if (w.type === "background") w.paint = { ...w.paint, "background-color": "#EDF0F0" }; if (w.id === "water" && w.type === "fill") w.paint = { ...w.paint, "fill-color": "#B9CDD8" }; }
      if (map) { tloBlad = false; map.setStyle(podklad(j), { diff: false }); }
    } catch { tloBlad = true; }
    clearTimeout(tmr);
    if (zyje()) rysujListe();
  }
  async function wczytajMape() {
    try {
      GL = await silnik();
      if (!zyje()) return;
      map = new GL.Map({ container: sel("#m-mapa"), style: podklad(), center: [dom.lng, dom.lat], zoom: 10, minZoom: 2, maxZoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, renderWorldCopies: false, pixelRatio: Math.min(devicePixelRatio || 1, 2), fadeDuration: spokoj() ? 0 : 200, locale: { "Map.Title": t("Mapa stacji. Te same stacje są na liście.") } });
      map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
      map.on("error", e => { if (e.sourceId && !String(e.sourceId).startsWith("m-") && !tloBlad) { tloBlad = true; rysujListe(); } });
      map.on("style.load", wlej);
      let r = 0;
      przytrzymanie(map.getCanvasContainer());
      map.on("movestart", e => { if (e.originalEvent) { ruszyl = true; zdejmijWybor(); } });
      map.on("zoom", () => { const n = performance.now(); if (n - r > 140) { r = n; rysuj(true); } });
      map.on("moveend", () => { if (!zyje()) return; if (tryb === "okolica") { if (widok === "lista") rysujListe(); poRuchu(); } rysuj(); });
      map.on("click", e => {
        if (poPrzytrzymaniu) { poPrzytrzymaniu = false; return; }
        if (wybor) return zdejmijWybor();
        const p = e.point;
        let f = [];
        try { f = map.queryRenderedFeatures([[p.x - 20, p.y - 20], [p.x + 20, p.y + 20]], { layers: ["m-kropki"] }); } catch {}
        const n = f.map(x => { const q = map.project(x.geometry.coordinates); return { k: x.properties.k, d: Math.hypot(q.x - p.x, q.y - p.y) - (x.properties.c ? 6 : 0) }; }).sort((a, b) => a.d - b.d)[0];
        if (n) otworz(n.k); else if (widok === "stacja" || widok === "punkty") doListy();
      });
      map.on("mousemove", "m-kropki", () => (map.getCanvas().style.cursor = "pointer")); map.on("mouseleave", "m-kropki", () => (map.getCanvas().style.cursor = ""));
      leciNaStart();
      if (tryb === "trasa" && cel) obejmij(T && T.l ? T.l.pts : [skad, ...przez, cel].map(m => [m.lng, m.lat]));
      wczytajTlo();
      rysuj();
    } catch (e) { console.warn("mapa:", e?.message || e); /* najczęściej brak WebGL */ map = null; bezMapy = true; if (zyje()) { d.classList.add("bez-mapy"); rysujListe(); } }
  }
  const leciNaStart = () => { const o = okienko(), { w, h } = wym(), c = ja || dom; map.jumpTo({ center: [c.lng, c.lat], zoom: 10.2 }); map.panBy([w / 2 - (o.x0 + o.x1) / 2, h / 2 - (o.y0 + o.y1) / 2], { duration: 0 }); };
  odswiez();
  sel("#m-x").focus({ preventScroll: true });
  const mapaGotowa = wczytajMape();
  const swiat = Promise.all([granice().then(g => (gr = g)).catch(() => {}), srednie(), kurs("CHF"), ...new Set(["p", "d"].flatMap(r => moje(r).map(s => s.cu))).values()].map(x => (typeof x === "string" ? kurs(x) : x))).then(() => zyje() && odswiez());
  if (tryb === "trasa") { jedz(); await mapaGotowa; }
  else {
    /* zgoda już jest: mapa zaczyna tam, gdzie stoisz; bez zgody nie pyta sama */
    navigator.permissions?.query({ name: "geolocation" }).then(async p => { if (p.state !== "granted" || !zyje()) return; const m = await gdzieJestem(); if (m && map && !ruszyl && tryb === "okolica" && widok === "lista") { leci(m, 11); poRuchu(); } }).catch(() => {});
    await Promise.race([Promise.all([mapaGotowa, swiat]), czek(4000)]);
    dopytaj();
  }
}
