/* Ceny paliw. Stacje: tylko Austria (E-Control, bez klucza). Kraje: tygodniowe średnie UE z ceny.json (tools/ceny.py). Liechtenstein i Szwajcaria: tygodniowe średnie OpenVan.camp (w CHF), też w ceny.json. */
import { t as _, J, LOC } from "./jezyk.js";
const KEY = "paliwo.ceny";
let M = {};
try { M = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch {} };
async function get(u, o) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 10000);
  try {
    const r = await fetch(u, { ...o, signal: c.signal });
    if (!r.ok) throw 0;
    return await r.json();
  } catch { throw new Error(_("Nie udało się pobrać cen")); }
  finally { clearTimeout(t); }
}
const txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const KRAJE = { AT: "Austria", DE: "Niemcy", CZ: "Czechy", PL: "Polska", SK: "Słowacja", IT: "Włochy", SI: "Słowenia", HU: "Węgry", HR: "Chorwacja", FR: "Francja", NL: "Holandia", BE: "Belgia", LU: "Luksemburg", DK: "Dania", SE: "Szwecja", ES: "Hiszpania", LI: "Liechtenstein", CH: "Szwajcaria" };
/* w innym języku nazwy krajów z przeglądarki */
if (J !== "pl") try { const n = new Intl.DisplayNames(LOC, { type: "region" }); for (const k in KRAJE) KRAJE[k] = n.of(k); } catch {}

/* stacje w Austrii najbliżej punktu; API podaje ceny tylko najtańszych, reszta ma cena: null. rodzaj: "p" benzyna, "d" diesel */
export function czytajStacje(a) {
  return (Array.isArray(a) ? a : []).filter(s => s && s.location && isFinite(s.location.latitude) && isFinite(s.location.longitude)).map(s => {
    const c = s.prices && s.prices[0] && +s.prices[0].amount, m = txt(s.location.city, 40);
    return {
      n: txt(s.name, 60) || _("Stacja"), adres: txt(s.location.address, 80),
      m: m === m.toUpperCase() ? m.toLowerCase().replace(/(^|[\s-])\S/g, x => x.toUpperCase()) : m,
      lat: +s.location.latitude, lng: +s.location.longitude, km: isFinite(s.distance) ? +s.distance : null, otwarte: !!s.open, cena: c > 0.3 && c < 6 ? c : null
    };
  }).sort((x, y) => (x.cena ?? 99) - (y.cena ?? 99) || (x.km ?? 0) - (y.km ?? 0));
}
export async function stacje(lat, lng, rodzaj) {
  const l = czytajStacje(await get(`https://api.e-control.at/sprit/1.0/search/gas-stations/by-address?latitude=${(+lat).toFixed(4)}&longitude=${(+lng).toFixed(4)}&fuelType=${rodzaj === "d" ? "DIE" : "SUP"}&includeClosed=true`));
  return { kiedy: Date.now(), l };
}
const EU = m => m.lat > 27 && m.lat < 72 && m.lng > -25 && m.lng < 46; /* mapa i ceny są tylko dla Europy, a „Milano” jest też w Teksasie */
/* podpowiedzi miejsc: miejscowości po polsku (Open-Meteo), adresy i sklepy (Photon, OpenStreetMap); blisko = { lat, lng } */
export function czytajMiejsca(om, ph) {
  const out = [], juz = new Set(), add = m => { const k = m.n.toLowerCase() + Math.round(m.lat * 50) + "," + Math.round(m.lng * 50); if (m.n && isFinite(m.lat) && isFinite(m.lng) && EU(m) && !juz.has(k)) { juz.add(k); out.push(m); } };
  const M = ((om && om.results) || []).map(r => ({ n: txt(r.name, 40), kraj: txt(r.country_code, 2).toUpperCase(), region: txt(r.admin1, 40), lat: +r.latitude, lng: +r.longitude }));
  const P = ((ph && ph.features) || []).filter(f => f && f.geometry && f.properties).map(({ geometry: g, properties: p }) => {
    const ulica = [p.street, p.housenumber].filter(Boolean).join(" ");
    return { n: txt(p.name || ulica, 40), kraj: txt(p.countrycode, 2).toUpperCase(), region: txt([p.name && ulica, p.city || p.county || p.state].filter((x, i, a) => x && x !== p.name && a.indexOf(x) === i).join(", "), 60), lat: +g.coordinates[1], lng: +g.coordinates[0] };
  });
  M.slice(0, 3).forEach(add); P.slice(0, 5).forEach(add); M.slice(3).forEach(add);
  return out.slice(0, 7);
}
export async function miejsca(q, blisko) {
  const s = encodeURIComponent(q.trim().slice(0, 60)), nic = () => null;
  const [om, ph] = await Promise.all([
    get(`https://geocoding-api.open-meteo.com/v1/search?name=${s}&count=10&language=${J}&format=json`).catch(nic),
    get(`https://photon.komoot.io/api/?q=${s}&limit=5${blisko ? `&lat=${(+blisko.lat).toFixed(3)}&lon=${(+blisko.lng).toFixed(3)}` : ""}`).catch(nic)
  ]);
  if (!om && !ph) throw new Error(_("Nie udało się wyszukać miejsca"));
  return czytajMiejsca(om, ph);
}
/* pełne wyszukiwanie OSM (Nominatim): tylko na wyraźne polecenie, nie podczas pisania, najwyżej raz na sekundę (zasady serwisu) */
export const czytajNom = j => (Array.isArray(j) ? j : []).map(r => { const a = r.address || {}, d = String(r.display_name || "").split(", "); return { n: txt(r.name || d.slice(0, 2).join(" "), 40), kraj: txt(a.country_code, 2).toUpperCase(), region: txt([a.road !== r.name && a.road, a.city || a.town || a.village || a.municipality, a.state || a.region].filter((x, i, l) => x && x !== r.name && l.indexOf(x) === i).slice(0, 2).join(", "), 60), lat: +r.lat, lng: +r.lon }; }).filter(m => m.n && isFinite(m.lat) && isFinite(m.lng) && EU(m)).filter((m, i, l) => l.findIndex(x => x.n === m.n && Math.hypot(x.lat - m.lat, x.lng - m.lng) < 0.2) === i);
let nomKolej = Promise.resolve();
export function dokladnie(q) {
  const w = nomKolej.then(() => get(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q.trim().slice(0, 150))}&format=jsonv2&limit=5&addressdetails=1&viewbox=-25,72,46,27&bounded=1&accept-language=${J}`)).then(czytajNom);
  nomKolej = w.catch(() => {}).then(() => new Promise(r => setTimeout(r, 1100)));
  return w;
}
/* ulica z numerem (albo nazwa miejsca) i miejscowość przy punkcie (Photon); "" gdy nie wiadomo */
export async function adres({ lat, lng }) {
  const p = (((await get(`https://photon.komoot.io/reverse?lat=${(+lat).toFixed(5)}&lon=${(+lng).toFixed(5)}&limit=1`)).features || [])[0] || {}).properties || {},
    ul = p.street ? [p.street, p.housenumber].filter(Boolean).join(" ") : p.name || "";
  return [ul, p.city || p.town || p.village || p.district || ""].filter((x, i, l) => x && l.indexOf(x) === i).join(", ").slice(0, 80);
}
/* nazwa miejscowości przy punkcie (Photon); "" gdy nie wiadomo */
export async function najblizsze(lat, lng) {
  const p = (((await get(`https://photon.komoot.io/reverse?lat=${(+lat).toFixed(3)}&lon=${(+lng).toFixed(3)}&limit=1`)).features || [])[0] || {}).properties || {};
  return txt(p.city || p.town || p.village || (["city", "town", "village", "locality", "district"].includes(p.type) ? p.name : "") || p.county, 40);
}
/* kilometry autem w jedną stronę (OpenStreetMap); wynik zostaje w telefonie */
export const VADUZ = { n: "Vaduz", lat: 47.141, lng: 9.5209 };
export async function trasa(a, b) {
  const p = x => (+x.lng).toFixed(4) + "," + (+x.lat).toFixed(4), k = p(a) + ";" + p(b);
  M.trasy ||= {};
  if (M.trasy[k]) return M.trasy[k];
  for (const u of ["https://router.project-osrm.org/route/v1/driving/", "https://routing.openstreetmap.de/routed-car/route/v1/driving/"]) {
    try {
      const m = (await get(u + k + "?overview=false")).routes[0].distance;
      if (!(m > 0)) continue;
      const v = Math.max(0.1, Math.round(m / 100) / 10), ks = Object.keys(M.trasy);
      if (ks.length > 80) delete M.trasy[ks[0]];
      M.trasy[k] = v; keep();
      return v;
    } catch {}
  }
  throw new Error(_("Nie udało się policzyć trasy"));
}
/* którą cenę wziąć: stacja z ceną najbliżej celu (do 15 km), inaczej średnia kraju celu; Liechtenstein i Szwajcaria tylko, gdy taniej.
   kurs = ile EUR za 1 CHF. Zwraca { cena, cu, eur, skad, typ: "stacja"|"kraj", inne: [{ kraj, cena, cu, eur }] } albo null */
export function wybierz(l, sr, cel, rodzaj, kurs) {
  const opc = [], kraj = k => {
    const x = sr && sr[k], c = x && x[rodzaj];
    if (!c) return null;
    const cu = x.cu || "EUR", eur = cu === "EUR" ? c : cu === "CHF" && kurs > 0 ? c * kurs : null;
    return eur ? { typ: "kraj", kraj: k, skad: KRAJE[k], cena: c, cu, eur } : null;
  };
  const st = (l || []).filter(s => s.cena && s.km != null && s.km <= 15).sort((a, b) => a.km - b.km)[0];
  if (st) opc.push({ typ: "stacja", kraj: "AT", skad: st.n + (st.m ? ", " + st.m : ""), cena: st.cena, cu: "EUR", eur: st.cena, st });
  else if (cel && cel.kraj !== "LI" && cel.kraj !== "CH" && kraj(cel.kraj)) opc.push(kraj(cel.kraj));
  const po = ["LI", "CH"].map(kraj).filter(Boolean), naj = [...opc, ...po].sort((a, b) => a.eur - b.eur)[0];
  return naj ? { ...naj, inne: [...opc, ...po].filter(x => x !== naj) } : null;
}
/* gdy przy celu nie ma stacji z ceną (np. Laax, Arosa), liczą się austriackie do 20 km od startu: tam zwykle się tankuje.
   wlasne = ceny z pylonu dopisane ręcznie [{ n, m, lat, lng, cena, cu, kraj }] */
const kmProsto = (a, b) => Math.hypot((a.lng - b.lng) * Math.cos(((+a.lat + +b.lat) / 2) * (Math.PI / 180)), a.lat - b.lat) * 111.19;
export async function cenaDla(cel, rodzaj, kurs, start, wlasne = []) {
  const nic = () => null, [s, sr] = await Promise.all([stacje(cel.lat, cel.lng, rodzaj).catch(nic), kraje().catch(nic)]);
  let l = s && s.l, brak = !s;
  if (start && !(l || []).some(x => x.cena && x.km <= 15)) {
    const q = await stacje(start.lat, start.lng, rodzaj).catch(nic);
    if (q) { brak = false; l = q.l.filter(x => x.km <= 20).map(x => ({ ...x, km: Math.min(x.km, 15) })); } else brak = true;
  }
  return dolozWlasne(wybierz(l, sr, cel, rodzaj, kurs), wlasne, cel, start, kurs, brak);
}
/* własna cena wygrywa ze średnią tego samego kraju, a z resztą, gdy taniej */
export function dolozWlasne(w, wlasne, cel, start, kurs, brak) {
  const m = wlasne.map(x => ({ ...x, eur: x.cu === "CHF" ? (kurs > 0 ? x.cena * kurs : 0) : x.cu === "EUR" ? x.cena : 0 })).filter(x => x.eur && (kmProsto(x, cel) <= 15 || (start && kmProsto(x, start) <= 15)))
    .map(x => ({ typ: "moja", kraj: x.kraj, skad: x.n + (x.m ? ", " + x.m : ""), cena: x.cena, cu: x.cu, eur: x.eur, at: x.at }));
  if (!w && !m.length) throw new Error(_("Nie udało się pobrać ceny"));
  const kr = new Set(m.map(x => x.kraj)), opc = [...(w ? [w, ...w.inne] : []).filter(x => x.typ === "stacja" || !kr.has(x.kraj)), ...m].sort((a, b) => a.eur - b.eur), naj = opc[0];
  const { inne, ...czyste } = naj;
  return { ...czyste, inne: opc.slice(1).map(({ inne: _, ...x }) => x), ...(brak && naj.typ !== "moja" ? { bezStacji: true } : {}) };
}
export const tutaj = () => new Promise((ok, zle) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), e => zle(new Error(e.code === 1 ? _("Brak zgody na lokalizację") : _("Nie udało się ustalić położenia"))), { timeout: 12000, maximumAge: 300000 })
  : zle(new Error(_("Ten telefon nie podaje położenia"))));
/* { AT: { od: "2026-12-14", p, d }, LI: { od, p, d, cu: "CHF" } }; bez cu to EUR; bez sieci ostatnio pobrane */
export async function kraje() {
  try { const j = await get("ceny.json", { cache: "no-store" }); if (j && j.kraje) { M.kraje = j.kraje; keep(); } } catch (e) { if (!M.kraje) throw e; }
  return M.kraje;
}
/* ostatnio wybrane miejsce i rodzaj paliwa; start = kiedy zmieniono start pobytu */
export const pamiec = () => ({ rodzaj: M.rodzaj || "", miejsce: M.miejsce || null, start: M.start || {} });
export function zapamietaj(o) { Object.assign(M, o); keep(); }
