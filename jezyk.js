/* Język aplikacji: pl, en, de. Kluczem jest polski tekst, więc kod czyta się po polsku, a brak tłumaczenia pokazuje polski.
   t("Zostało {n} km", { n: 5 })        zwykły tekst; wartości wstawiane bez zmian (escapowanie po stronie wywołującego, jak dotąd)
   ile(5, "stacja", "stacje", "stacji")  „5 stacji”; w słownikach klucz to pierwsza forma, wartość [jedna, wiele]
   LOC                                   do Intl: pl-PL, en-GB, de-AT */
import { SLOWNIK } from "./slownik.js";
import { SLOWNIK_MAPA } from "./slownik-mapa.js";
export const JEZYKI = { pl: "Polski", en: "English", de: "Deutsch" };
const zapis = () => { try { return localStorage.getItem("paliwo.jezyk"); } catch { return null; } };
export function wykryj(zap = zapis(), lista = globalThis.navigator?.languages || []) {
  if (JEZYKI[zap]) return zap;
  for (const x of lista) { const k = String(x).slice(0, 2).toLowerCase(); if (JEZYKI[k]) return k; }
  return lista.length ? "en" : "pl";
}
const LOCS = { pl: "pl-PL", en: "en-GB", de: "de-AT" };
/* poza przeglądarką (testy) zawsze polski */
export const J = globalThis.document ? wykryj() : "pl";
export const LOC = LOCS[J];
const wstaw = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);
/* te same funkcje dla wskazanego języka (paragon dla pasażerów): { J, LOC, t, forma, ile } */
export function tlumacz(J) {
  const D = { ...(SLOWNIK[J] || {}), ...(SLOWNIK_MAPA[J] || {}) };
  const t = (pl, v) => wstaw(typeof D[pl] === "string" ? D[pl] : pl, v);
  const forma = (n, j, k, w) => {
    if (J !== "pl") { const x = D[j]; return Array.isArray(x) ? x[n === 1 ? 0 : 1] : typeof x === "string" ? x : w; }
    const a = Math.abs(n); return a === 1 ? j : Number.isInteger(a) && a % 10 >= 2 && a % 10 <= 4 && (a % 100 < 12 || a % 100 > 14) ? k : w;
  };
  return { J, LOC: LOCS[J], t, forma, ile: (n, j, k, w) => `${n}\u00a0${forma(n, j, k, w)}` };
}
export const { t, forma, ile } = tlumacz(J);
export function ustawJezyk(k) { try { localStorage.setItem("paliwo.jezyk", k); } catch {} location.reload(); }
if (globalThis.document) {
  document.documentElement.lang = J;
  document.querySelector("meta[name=description]")?.setAttribute("content", t("Dzielenie kosztów wyjazdu"));
}
