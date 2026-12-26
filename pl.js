/* Ceny stacji w Polsce (nakordoni.eu, fuel-cheapest), w złotych. Klucz wpisuje właściciel w Ustawieniach: zostaje tylko w telefonie.
   Darmowy plan: 1000 pytań o paliwo dziennie, 2 na sekundę. Przy danych musi być odnośnik „Data by nakordoni.eu”. */
import { t as _ } from "./jezyk.js";
import { odl, punkt, przy } from "./droga.js";
const KEY = "paliwo.nk", SWIEZE = 36e5, ODSTEP = 600, PROMIEN = 15;
let pamiec = [], kolej = Promise.resolve(), zlyKlucz = "";
export const klucz = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export function zapiszKlucz(k) {
  const v = String(k || "").trim().slice(0, 60);
  try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {}
  pamiec = []; zlyKlucz = "";
}
const txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function czytajPL(a, rodzaj) {
  const g = rodzaj === "d" ? "diesel" : "e5";
  return (Array.isArray(a) ? a : []).map(s => {
    const lat = +(s?.lat ?? NaN), lng = +(s?.lng ?? s?.lon ?? NaN), p = s?.prices?.[g], c = p && !p.stale && (!p.currency || p.currency === "PLN") ? +p.price : 0;
    return { n: txt(s?.brand || s?.name, 60) || _("Stacja"), adres: txt(s?.address, 80), m: txt(s?.city || s?.town, 40), lat, lng, otwarte: null, cena: c > 2 && c < 20 ? c : null, cu: "PLN" };
  }).filter(s => isFinite(s.lat) && isFinite(s.lng));
}
/* pytania idą po kolei, z odstępem */
function pobierz(u) {
  const w = kolej.then(() => fetch(u, { headers: { Authorization: "Bearer " + klucz() }, signal: AbortSignal.timeout(10000) }));
  kolej = w.catch(() => {}).then(() => new Promise(r => setTimeout(r, ODSTEP)));
  return w;
}
/* jak stacje() dla Austrii: { kiedy, l } z odległością od punktu, najtańsze pierwsze */
export async function stacjePL(lat, lng, rodzaj) {
  const k = klucz(), tu = [+lng, +lat], teraz = Date.now(), id = rodzaj + (+lat).toFixed(2) + "," + (+lng).toFixed(2);
  const zly = () => new Error(_("Nakordoni nie przyjął klucza. Sprawdź go w Ustawieniach."));
  const wynik = x => ({ kiedy: x.at, l: x.l.map(s => ({ ...s, km: odl(tu, [s.lng, s.lat]) })).sort((a, b) => (a.cena ?? 99) - (b.cena ?? 99) || a.km - b.km) });
  const jest = pamiec.find(x => x.id === id && teraz - x.at < SWIEZE);
  if (jest) return wynik(jest);
  if (!k || k === zlyKlucz) throw zly();
  let r, j;
  try {
    r = await pobierz(`https://nakordoni.eu/api/v2/data/fuel-cheapest?lat=${(+lat).toFixed(3)}&lon=${(+lng).toFixed(3)}&radius_km=${PROMIEN}&fuel_type=${rodzaj === "d" ? "diesel" : "e5"}&limit=20`);
    j = await r.json();
  } catch { throw new Error(_("Nie udało się pobrać cen")); }
  if (r.status === 401 || r.status === 403) { zlyKlucz = k; throw zly(); }
  if (!j || !j.ok) throw new Error(_("Nie udało się pobrać cen"));
  const x = { id, at: teraz, l: czytajPL(j.data?.stations, rodzaj) };
  pamiec = [x, ...pamiec.filter(y => y.id !== id)].slice(0, 80);
  return wynik(x);
}
/* wzdłuż polskich odcinków trasy: co ok. 20 km, najwyżej 16 miejsc; zostają stacje do 5 km od trasy */
export async function stacjePLTrasa(l, odc, rodzaj) {
  const pl = odc.filter(o => o.kraj === "PL"), krok = Math.max(20, pl.reduce((a, o) => a + o.do - o.od, 0) / 15), map = new Map();
  const gdzie = pl.flatMap(o => { const out = []; for (let k = o.od + Math.min(krok, o.do - o.od) / 2; k <= o.do; k += krok) out.push(k); return out; }).slice(0, 16);
  for (const km of gdzie) {
    const [lng, lat] = punkt(l, km);
    try { for (const s of (await stacjePL(lat, lng, rodzaj)).l) map.set(s.lat + "," + s.lng, s); } catch { if (klucz() === zlyKlucz) break; }
  }
  return [...map.values()].map(s => { const w = przy(l, s.lng, s.lat); return { ...s, naKm: w.km, bok: w.bok }; }).filter(s => s.cena && s.bok <= 5);
}
