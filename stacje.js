/* Ceny paliw. Stacje: tylko Austria (E-Control, bez klucza). Kraje: tygodniowe średnie UE z ceny.json (tools/ceny.py). Szwajcaria i Liechtenstein nie mają otwartych danych. */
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
  } catch { throw new Error("Nie udało się pobrać cen"); }
  finally { clearTimeout(t); }
}
const txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const KRAJE = { AT: "Austria", DE: "Niemcy", CZ: "Czechy", PL: "Polska", SK: "Słowacja", IT: "Włochy", SI: "Słowenia", HU: "Węgry", HR: "Chorwacja", FR: "Francja", NL: "Holandia", BE: "Belgia", LU: "Luksemburg", DK: "Dania", SE: "Szwecja", ES: "Hiszpania" };

/* stacje w Austrii najbliżej punktu; API podaje ceny tylko najtańszych, reszta ma cena: null. rodzaj: "p" benzyna, "d" diesel */
export function czytajStacje(a) {
  return (Array.isArray(a) ? a : []).filter(s => s && s.location && isFinite(s.location.latitude) && isFinite(s.location.longitude)).map(s => {
    const c = s.prices && s.prices[0] && +s.prices[0].amount, m = txt(s.location.city, 40);
    return {
      n: txt(s.name, 60) || "Stacja", adres: txt(s.location.address, 80),
      m: m === m.toUpperCase() ? m.toLowerCase().replace(/(^|[\s-])\S/g, x => x.toUpperCase()) : m,
      lat: +s.location.latitude, lng: +s.location.longitude, km: isFinite(s.distance) ? +s.distance : null, otwarte: !!s.open, cena: c > 0.3 && c < 6 ? c : null
    };
  }).sort((x, y) => (x.cena ?? 99) - (y.cena ?? 99) || (x.km ?? 0) - (y.km ?? 0));
}
export async function stacje(lat, lng, rodzaj) {
  const l = czytajStacje(await get(`https://api.e-control.at/sprit/1.0/search/gas-stations/by-address?latitude=${(+lat).toFixed(4)}&longitude=${(+lng).toFixed(4)}&fuelType=${rodzaj === "d" ? "DIE" : "SUP"}&includeClosed=true`));
  return { kiedy: Date.now(), l };
}
export async function miejsca(q) {
  const j = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim().slice(0, 60))}&count=6&language=pl&format=json`);
  return (j.results || []).map(r => ({ n: txt(r.name, 40), kraj: r.country_code, region: txt(r.admin1, 40), lat: r.latitude, lng: r.longitude }));
}
export const tutaj = () => new Promise((ok, zle) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), e => zle(new Error(e.code === 1 ? "Brak zgody na lokalizację" : "Nie udało się ustalić położenia")), { timeout: 12000, maximumAge: 300000 })
  : zle(new Error("Ten telefon nie podaje położenia")));
/* { AT: { od: "2026-12-14", p, d } }; bez sieci ostatnio pobrane */
export async function kraje() {
  try { const j = await get("ceny.json", { cache: "no-store" }); if (j && j.kraje) { M.kraje = j.kraje; keep(); } } catch (e) { if (!M.kraje) throw e; }
  return M.kraje;
}
/* ostatnio wybrane miejsce i rodzaj paliwa */
export const pamiec = () => ({ rodzaj: M.rodzaj || "", miejsce: M.miejsce || null });
export function zapamietaj(o) { Object.assign(M, o); keep(); }
