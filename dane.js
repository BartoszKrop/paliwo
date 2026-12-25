/* Stacje z gałęzi „dane” (tools/stacje.py, trzy razy dziennie): kafelki 1 x 1 stopień.
   FR, IT, SI, HR (i ES, gdy źródło odpowiada) mają ceny w EUR, reszta to same stacje z OpenStreetMap. */
import { t } from "./jezyk.js";
import { przy } from "./droga.js";
import { poziom } from "./marki.js";
const URL_ = "https://raw.githubusercontent.com/BartoszKrop/paliwo/dane/", K = new Map(), SWIEZE = 3 * 36e5;
export const czytajKafel = l => (Array.isArray(l) ? l : []).filter(s => Array.isArray(s) && isFinite(s[0]) && isFinite(s[1])).map(([lat, lng, n, m, b, d, at, kraj, mop]) => ({
  id: "d" + (+lat).toFixed(5) + "," + (+lng).toFixed(5), lat: +lat, lng: +lng, n: String(n || m || t("Stacja")), m: n ? String(m || "") : "", kraj: String(kraj || ""), ...(mop ? { mop: true } : {}),
  ceny: { p: +b || 0, d: +d || 0 }, at: /^\d{4}-\d\d-\d\d$/.test(at) ? at : "" }));
function kafel(a, b) {
  const k = a + "_" + b, x = K.get(k);
  if (x && Date.now() - x.at < SWIEZE) return x.p;
  /* brak pliku = nie ma tam stacji; brak sieci = błąd, następnym razem pyta od nowa */
  const p = fetch(URL_ + "k" + k + ".json", { signal: AbortSignal.timeout(20000) }).then(r => { if (r.status === 404) return []; if (!r.ok) throw new Error(t("Nie udało się pobrać stacji")); return r.json().then(czytajKafel); });
  K.set(k, { at: Date.now(), p }); p.catch(() => K.delete(k));
  return p;
}
export function klucze(s, w, n, e) { const r = []; for (let a = Math.floor(s); a <= Math.floor(n); a++) for (let b = Math.floor(w); b <= Math.floor(e); b++) r.push([a, b]); return r; }
/* wszystkie stacje w prostokącie (do 12 kafelków, dalej mapa jest za daleko, żeby je pokazywać) */
export async function daneObszar(s, w, n, e) {
  const k = klucze(s, w, n, e); if (k.length > 12) return [];
  return (await Promise.all(k.map(x => kafel(...x)))).flat().filter(x => x.lat >= s && x.lat <= n && x.lng >= w && x.lng <= e);
}
/* stacje do `promien` km od trasy, a zwykle tanie do `tanie` km; naKm, bok jak w droga.js */
export async function daneTrasa(l, promien = 3, tanie = 5) {
  const p = Math.max(promien, tanie) / 111, q = p * 1.6, k = new Map();
  for (const [x, y] of l.pts) for (const [a, b] of klucze(y - p, x - q, y + p, x + q)) k.set(a + "_" + b, [a, b]);
  const st = (await Promise.all([...k.values()].map(x => kafel(...x)))).flat();
  /* wstępne sito po siatce 0,1 stopnia: porównanie każdej stacji z każdym odcinkiem trwałoby sekundy */
  const g = new Set(); let pop = null;
  for (const [x, y] of l.pts) {
    const ile = pop ? Math.max(1, Math.ceil(Math.max(Math.abs(x - pop[0]), Math.abs(y - pop[1])) / 0.05)) : 1;
    for (let i = 1; i <= ile; i++) { const X = pop ? pop[0] + ((x - pop[0]) * i) / ile : x, Y = pop ? pop[1] + ((y - pop[1]) * i) / ile : y; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) g.add((Math.floor(Y * 10) + a) + "_" + (Math.floor(X * 10) + b)); }
    pop = [x, y];
  }
  return st.filter(s => g.has(Math.floor(s.lat * 10) + "_" + Math.floor(s.lng * 10))).map(s => { const w = przy(l, s.lng, s.lat); return { ...s, naKm: w.km, bok: w.bok }; }).filter(s => s.bok <= promien || (s.bok <= tanie && poziom(s) < 0));
}
