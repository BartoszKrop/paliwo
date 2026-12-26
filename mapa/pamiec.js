/* Co mapa pamięta: P w localStorage „paliwo.mapa” (auto, kursy, ostatnie ceny), pamięć na czas otwartej aplikacji (ZNANE, KOMORKI, TRASY, PRZY, OBJ, MIEDZY), kurs walut i ceny z gałęzi „dane” (zDanych). */
import { klucz } from "../droga.js";
import { dni } from "./format.js";

export const SWIEZE = 6e5;
const KEY = "paliwo.mapa";
export let P = {};
try { P = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
P.kursy ||= {};
export const zapisz = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} };
/* ceny z E-Control poznane w tej sesji i zapamiętane wcześniej: { p: Map(klucz -> stacja z `at`), d } */
export const ZNANE = { p: new Map(), d: new Map() };
export const KOMORKI = new Map();
export const TRASY = new Map();
export const PRZY = new Map();
export const OBJ = new Map(); /* OBJ: zmierzone objazdy trasy */
/* między otwarciami mapy, do odświeżenia strony: sesja = ostatnia trasa przez punkty albo z wybranymi stacjami { skad, cel, przez, wybraneT, wybraneDla },
   obszar = stacje z danych w widocznym prostokącie { s, n, w, e, l, zapas }; Overpass tylko, gdy dane nie odpowiadają */
export const MIEDZY = { sesja: null, obszar: null };
for (const r of ["p", "d"])
  for (const s of (P.st || {})[r] || [])
    if (isFinite(s.lat) && isFinite(s.lng) && s.cena > 0 && Date.now() - s.at < 7 * 864e5) ZNANE[r].set(klucz(s), { ...s, kraj: "AT", stare: true });
export function poznaj(r, l, at = Date.now(), kraj = "AT") {
  for (const { km, naKm, bok, ...s } of l) ZNANE[r].set(klucz(s), { ...s, kraj, at });
  P.st = {};
  for (const k of ["p", "d"])
    P.st[k] = [...ZNANE[k].values()].filter(s => s.cena && s.kraj === "AT").sort((a, b) => b.at - a.at).slice(0, 150)
      .map(({ n, m, adres, lat, lng, cena, at }) => ({ n, m, adres, lat, lng, cena, at }));
  zapisz();
}
export const kursTeraz = cu => (!cu || cu === "EUR" ? 1 : (P.kursy[cu] || {}).v || 0);
export async function kurs(cu) {
  const x = P.kursy[cu];
  if (!cu || cu === "EUR" || (x && Date.now() - x.at < 12 * 36e5)) return kursTeraz(cu);
  const c = new AbortController(), tmr = setTimeout(() => c.abort(), 8000);
  try {
    const v = (await (await fetch(`https://api.frankfurter.dev/v1/latest?base=${cu}&symbols=EUR`, { signal: c.signal })).json()).rates.EUR;
    if (v > 0) { P.kursy[cu] = { v, at: Date.now() }; zapisz(); }
  } catch {} finally { clearTimeout(tmr); }
  return kursTeraz(cu);
}
export const wEuro = s => (s.cena > 0 ? s.cena * kursTeraz(s.cu) : 0);
/* data bez godziny (ceny zgłaszane ministerstwom): cena obowiązuje do zmiany, więc do 8 dni jest ważna, a od 2 dni ma datę */
const zDnia = d => (d ? Date.parse(d + "T12:00:00") : 0);
/* Tank ONO wyróżnione z nazwy; w Brnie OSM nie podaje miejscowości */
export const MIASTO = { "49.1833,16.6736": "Brno-Slatina", "49.1028,16.6033": "Popovice, Brno" };
export const zDanych = r =>
  ({ ceny, at, ...s }) => {
    const kd = zDnia(at), c = ceny ? ceny[r] : 0;
    return c > 0.5 && c < 5 && kd && dni(kd) <= 8 ? { ...s, cena: c, at: kd, dz: 1 } : { ...s, cena: null };
  };
