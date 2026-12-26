/* Czy marka jest zwykle tania (-1), przeciętna (0) czy droga (1): ogólna reguła dla krajów bez cen poszczególnych stacji.
   Hipermarkety, sieci samoobsługowe i dyskontowe są zwykle tańsze, wielkie koncerny droższe, a stacja na autostradzie droga niezależnie od marki. */
const T = {
  CZ: ["ono|eurobit|prim|globus|makro|tesco|km.?-? ?prona|f1", "shell|omv"],
  PL: ["auchan|carrefour|intermarch[eé]|e\\.? ?leclerc|leclerc|makro|huzar|kaufland", "shell|bp"],
  DE: ["jet|hem|globus|kaufland|oil!|classic|sb tank|sb-tank|bft|freie tankstelle|hoyer|nordoel|ed|tankpool24|supermarkt|v-markt|famila", "aral|shell"],
  CH: ["ruedi r[uü]ssel|rudi r[uü]ssel|mini ?prix|landi|bebeco|jubin|combustia|coop.*", "shell|bp"],
  LI: ["coop.*", "shell"],
  SK: ["tesco|jurki|dalioil|metro|realk", "shell|omv"],
  HU: ["auchan|oil!|envi|m\\.? ?petrol|mobil ?petrol|metro", "shell|omv"],
  NL: ["tango|tinq|firezone|argos|haan|tamoil", "shell|bp|esso"],
  BE: ["dats ?24|colruyt|octa\\+?|maes|q8 easy", "shell|esso|totalenergies|total"]
};
const R = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.map(x => new RegExp("(^|[^a-z0-9ąćęłńóśźżäöüß])(" + x + ")($|[^a-z0-9ąćęłńóśźżäöüß])", "i"))]));
export const ONO = s => s.kraj === "CZ" && R_ONO.test(s.n);
const R_ONO = /(^|\s)ono(\s|$)/i;
/* -1 zwykle tanio, 0 przeciętnie, 1 zwykle drogo */
export function poziom(s) {
  if (ONO(s)) return -1;
  if (s.mop) return 1;
  const r = R[s.kraj]; return !r ? 0 : r[0].test(s.n) ? -1 : r[1].test(s.n) ? 1 : 0;
}

/* ---------- podział stacji bez ceny na trasie; st: [{ naKm, bok, mop?, poz, objazd, szac? }], poz = poziom(s) ---------- */
const PRZY_TRASIE = 0.6, LEKKI = 5, LEKKI_TANI = 10; /* objazd w km, tam i z powrotem */
/* { t: tanie z lekkim zjazdem, p: przy samej trasie, z: reszta z lekkim zjazdem }; dalsze odpadają */
export function grupuj(st) {
  const g = { t: [], p: [], z: [] };
  for (const s of st) if (s.objazd <= (s.poz < 0 ? LEKKI_TANI : LEKKI)) g[s.poz < 0 ? "t" : s.mop || s.objazd < PRZY_TRASIE ? "p" : "z"].push(s);
  return g;
}
/* im mniej, tym lepiej: Tank ONO wygrywa z innymi, zmierzony objazd z szacunkiem, przeciętna z drogą */
export const kosztS = s => s.objazd - (ONO(s) ? 15 : 0) + (s.szac ? 3 : 0) + (s.poz > 0 ? 1 : 0);
/* najwyżej n stacji równo po trasie, w kolejności jazdy: najlepsza z każdego z n odcinków, potem w największe luki, ale nie bliżej niż `min` km od wybranej */
export function rozloz(l, n, km, min = 0) {
  const r = [...l].sort((a, b) => a.naKm - b.naKm);
  if (r.length <= n && !min) return r;
  const k = new Map();
  for (const s of r) { const i = Math.min(n - 1, Math.floor((s.naKm / km) * n)), y = k.get(i); if (!y || kosztS(s) < kosztS(y)) k.set(i, s); }
  const w = new Set(k.values()), luka = new Map(r.filter(s => !w.has(s)).map(s => [s, Math.min(...[...w].map(x => Math.abs(x.naKm - s.naKm)))]));
  while (w.size < n && luka.size) {
    let naj = null;
    for (const [s, d] of luka) if (!naj || d > luka.get(naj) + 1 || (d > luka.get(naj) - 1 && kosztS(s) < kosztS(naj))) naj = s;
    if (luka.get(naj) < min) break;
    luka.delete(naj); w.add(naj);
    for (const [s, d] of luka) luka.set(s, Math.min(d, Math.abs(s.naKm - naj.naKm)));
  }
  return r.filter(s => w.has(s));
}
/* o które stacje zapytać o prawdziwy objazd: `pewne` (z planu), potem ok. połowa tanich, reszta po równo; niewykorzystane miejsca biorą inni */
export function kandydaci(st, km, n = 66, pewne = []) {
  const w = new Set(pewne.slice(0, n)), g = grupuj(st);
  for (const [k, ile] of [["t", 0.5], ["p", 0.25], ["z", 0.25], ["t", 1], ["p", 1], ["z", 1]]) for (const s of rozloz(g[k].filter(s => !w.has(s)), Math.max(1, Math.round(n * ile)), km)) if (w.size < n) w.add(s);
  return [...w];
}
/* Stacje do wyboru na jedno tankowanie koło kilometra `km`, nie dalej niż `max` (dokąd starczy paliwa); z `od` cały zakres od..max, a odległość od `km` prawie się nie liczy. Najpierw z ceną, wg kosztu litrów z objazdem;
   potem bez ceny: najpierw kraj, w którym średnio jest wyraźnie taniej, a w nim Tank ONO, zwykle tanie, przeciętne, zwykle drogie. Bez `od`: promień 40 km, a gdy są w nim mniej niż 3, szerzej. */
export function opcjeTankowania(st, { km, od, max, litry, l100, srednia = () => 0 }) {
  const l = st.filter(s => s.naKm <= max + 0.01 && s.objazd <= (s.eur > 0 || s.poz < 0 ? 25 : LEKKI_TANI)), koszt = s => s.eur * (litry + (s.objazd * l100) / 100),
    grupa = s => (s.eur > 0 ? 0 : ONO(s) ? 1 : s.poz < 0 ? 2 : s.poz > 0 ? 4 : 3), w = s => (s.eur > 0 ? koszt(s) : kosztS(s) + Math.abs(s.naKm - km) * (od == null ? 0.1 : 0.03));
  let r = od == null ? [] : l.filter(s => s.naKm >= od - 0.01);
  if (od == null) for (const d of [40, 60, 90, 140]) { r = l.filter(s => Math.abs(s.naKm - km) <= d); if (r.length > 2) break; }
  /* przy granicy różnica między krajami jest większa niż między markami; do 5 % to za mało, żeby o tym decydować */
  const sr = r.map(s => srednia(s.kraj)).filter(x => x > 0 && x < 99), min = Math.min(...sr), drogi = s => { const x = srednia(s.kraj); return s.eur > 0 || !sr.length ? 0 : x > 0 && x < 99 ? Math.floor((x / min - 1) * 20 + 1e-9) : 99; };
  return r.sort((a, b) => (grupa(a) ? 1 : 0) - (grupa(b) ? 1 : 0) || drogi(a) - drogi(b) || grupa(a) - grupa(b) || w(a) - w(b));
}
