/* Ceny w Niemczech na żywo (Tankerkönig, dane MTS-K, CC BY 4.0). Klucz wpisuje właściciel w Ustawieniach: zostaje tylko w telefonie.
   Zasady serwisu: pytania tylko po ruchu użytkownika, nie częściej niż raz na minutę; odpowiedzi trzymamy w pamięci otwartej aplikacji. */
import { t as _ } from "./jezyk.js";
import { odl } from "./droga.js";
const KEY = "paliwo.tk", PROMIEN = 15, BLISKO = 7, SWIEZE = 6e5, PRZERWA = 6e4;
let pamiec = [], ostatnie = 0, zlyKlucz = "";
export const klucz = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export function zapiszKlucz(k) {
  const v = String(k || "").trim().slice(0, 60);
  try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {}
  pamiec = []; ostatnie = 0; zlyKlucz = "";
}
const txt = (x, n) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const duze = x => (x === x.toUpperCase() ? x.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase()) : x);
export function czytajDE(a) {
  return (Array.isArray(a) ? a : []).filter(s => s && isFinite(s.lat) && isFinite(s.lng)).map(s => ({
    n: txt(s.brand || s.name, 60) || _("Stacja"), adres: txt([s.street, s.houseNumber].filter(Boolean).join(" "), 80), m: duze(txt(s.place, 40)),
    lat: +s.lat, lng: +s.lng, otwarte: !!s.isOpen, cena: s.price > 0.3 && s.price < 6 ? +s.price : null
  }));
}
/* jak stacje() dla Austrii: { kiedy, l } z odległością od punktu, najtańsze pierwsze */
export async function stacjeDE(lat, lng, rodzaj) {
  const k = klucz(), tu = [+lng, +lat], teraz = Date.now();
  const wynik = x => ({ kiedy: x.at, l: x.l.map(s => ({ ...s, km: odl(tu, [s.lng, s.lat]) })).sort((a, b) => (a.cena ?? 99) - (b.cena ?? 99) || a.km - b.km) });
  const jest = pamiec.find(x => x.rodzaj === rodzaj && teraz - x.at < SWIEZE && odl(tu, x.p) < BLISKO);
  if (jest) return wynik(jest);
  if (!k || k === zlyKlucz) throw new Error(_("Tankerkönig nie przyjął klucza. Sprawdź go w Ustawieniach."));
  if (teraz - ostatnie < PRZERWA) throw new Error(_("Ceny z Niemiec można pobrać najwyżej raz na minutę. Spróbuj za chwilę."));
  ostatnie = teraz;
  let j;
  try {
    const u = `https://creativecommons.tankerkoenig.de/json/list.php?lat=${(+lat).toFixed(3)}&lng=${(+lng).toFixed(3)}&rad=${PROMIEN}&sort=dist&type=${rodzaj === "d" ? "diesel" : "e5"}&apikey=${encodeURIComponent(k)}`;
    j = await (await fetch(u, { signal: AbortSignal.timeout(10000) })).json();
  } catch { throw new Error(_("Nie udało się pobrać cen")); }
  if (!j || !j.ok) {
    if (/apikey|api-key|key/i.test((j && j.message) || "")) { zlyKlucz = k; throw new Error(_("Tankerkönig nie przyjął klucza. Sprawdź go w Ustawieniach.")); }
    throw new Error(_("Nie udało się pobrać cen"));
  }
  const x = { rodzaj, p: tu, at: teraz, l: czytajDE(j.stations) };
  pamiec = [x, ...pamiec.filter(y => teraz - y.at < SWIEZE)].slice(0, 20);
  return wynik(x);
}
