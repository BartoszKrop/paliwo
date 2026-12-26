/* Ceny stacji z nakordoni.eu (fuel-cheapest): Polska, Czechy, Szwajcaria, Liechtenstein, Niemcy, w walucie kraju. Klucz wpisuje właściciel w Ustawieniach: zostaje tylko w telefonie.
   Darmowy plan: 1000 pytań o paliwo dziennie, 2 na sekundę. Przy danych musi być odnośnik „Data by nakordoni.eu”. */
import { t as _ } from "./jezyk.js";
import { odl, punkt, przy } from "./droga.js";
const KEY = "paliwo.nk", SWIEZE = 36e5, ODSTEP = 600, PROMIEN = 15, ODMOWA = 3e5;
let pamiec = [], kolej = Promise.resolve(), zlyKlucz = "", odmowy = new Map();
export const klucz = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export function zapiszKlucz(k) {
  const v = String(k || "").trim().slice(0, 60);
  try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {}
  pamiec = []; zlyKlucz = ""; odmowy.clear();
}
/* waluta kraju i sensowny zakres ceny litra: spoza niego to błąd w danych */
export const NK = { PL: ["PLN", 2, 20], CZ: ["CZK", 15, 90], CH: ["CHF", 0.5, 5], LI: ["CHF", 0.5, 5], DE: ["EUR", 0.5, 5] };
const txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function czytajNK(a, rodzaj, kraj) {
  const [waluta, od, do_] = NK[kraj];
  return (Array.isArray(a) ? a : []).map(s => {
    const lat = +(s?.lat ?? NaN), lng = +(s?.lng ?? s?.lon ?? NaN), ceny = s?.prices || {};
    /* „95” bywa u nich E5 albo E10, zależnie od kraju */
    const p = rodzaj === "d" ? ceny.diesel : ceny.e5 || ceny.e10, c = p && !p.stale && (!p.currency || p.currency === waluta) ? +p.price : 0;
    return { n: txt(s?.brand || s?.name, 60) || _("Stacja"), adres: txt(s?.address, 80), m: txt(s?.city || s?.town, 40), lat, lng, otwarte: null,
      cena: c >= od && c <= do_ ? c : null, cu: waluta, zr: "nakordoni.eu" };
  }).filter(s => isFinite(s.lat) && isFinite(s.lng));
}
/* pytania idą po kolei, z odstępem */
function pobierz(u) {
  const w = kolej.then(() => fetch(u, { headers: { Authorization: "Bearer " + klucz() }, signal: AbortSignal.timeout(10000) }));
  kolej = w.catch(() => {}).then(() => new Promise(r => setTimeout(r, ODSTEP)));
  return w;
}
/* jak stacje() dla Austrii: { kiedy, l } z odległością od punktu, najtańsze pierwsze */
export async function stacjeNK(lat, lng, rodzaj, kraj) {
  const k = klucz(), tu = [+lng, +lat], teraz = Date.now(), id = rodzaj + kraj + (+lat).toFixed(2) + "," + (+lng).toFixed(2);
  const zly = () => new Error(_("Nakordoni nie przyjął klucza. Sprawdź go w Ustawieniach."));
  const wynik = x => ({ kiedy: x.at, l: x.l.map(s => ({ ...s, km: odl(tu, [s.lng, s.lat]) })).sort((a, b) => (a.cena ?? 99) - (b.cena ?? 99) || a.km - b.km) });
  const jest = pamiec.find(x => x.id === id && teraz - x.at < SWIEZE);
  if (jest) return wynik(jest);
  if (!k || k === zlyKlucz) throw zly();
  /* odmowę dla kraju pamiętamy chwilę, żeby trasa nie pytała o niego kilkanaście razy */
  const odmowa = odmowy.get(kraj);
  if (odmowa && teraz - odmowa.at < ODMOWA) throw new Error(odmowa.tekst);
  let r, j;
  try {
    r = await pobierz(`https://nakordoni.eu/api/v2/data/fuel-cheapest?lat=${(+lat).toFixed(3)}&lon=${(+lng).toFixed(3)}&radius_km=${PROMIEN}&fuel_type=${rodzaj === "d" ? "diesel" : "e5"}&limit=20`);
    j = await r.json().catch(() => null);
  } catch { throw new Error(_("Nie udało się pobrać cen")); }
  if (r.status === 401) { zlyKlucz = k; throw zly(); }
  /* 403 to nie zły klucz (np. niezatwierdzony kraj): pokazujemy, co odpowiedzieli, a inne kraje działają dalej */
  if (r.status === 403) {
    const powod = txt([j?.error?.code, j?.error?.message].filter(Boolean).join(": "), 300) || "403";
    const tekst = _("Nakordoni odmówił cen dla kraju {kraj}. Ich odpowiedź: {powod}", { kraj, powod });
    odmowy.set(kraj, { at: teraz, tekst });
    throw new Error(tekst);
  }
  if (!j || !j.ok) throw new Error(_("Nie udało się pobrać cen"));
  const x = { id, at: teraz, l: czytajNK(j.data?.stations, rodzaj, kraj) };
  pamiec = [x, ...pamiec.filter(y => y.id !== id)].slice(0, 80);
  return wynik(x);
}
/* wzdłuż odcinków trasy w podanych krajach: co ok. 25 km, najwyżej 24 miejsca; zostają stacje z ceną do 5 km od trasy.
   blad = któreś pytanie się nie udało (brak stacji w kraju to nie błąd) */
export async function stacjeNKTrasa(l, odc, rodzaj, kraje) {
  const moje = odc.filter(o => kraje.includes(o.kraj)), krok = Math.max(25, moje.reduce((a, o) => a + o.do - o.od, 0) / 23), map = new Map();
  const gdzie = moje.flatMap(o => { const out = []; for (let k = o.od + Math.min(krok, o.do - o.od) / 2; k <= o.do; k += krok) out.push([k, o.kraj]); return out; }).slice(0, 24);
  let blad = false;
  for (const [km, kraj] of gdzie) {
    const [lng, lat] = punkt(l, km);
    try { for (const s of (await stacjeNK(lat, lng, rodzaj, kraj)).l) map.set(s.lat + "," + s.lng, { ...s, kraj }); } catch { blad = true; if (klucz() === zlyKlucz) break; }
  }
  return { blad, l: [...map.values()].map(s => { const w = przy(l, s.lng, s.lat); return { ...s, naKm: w.km, bok: w.bok }; }).filter(s => s.cena && s.bok <= 5) };
}
