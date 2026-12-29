/* Trasa z mapy jako odcisk jazdy: odcisk(pts) zamienia linię drogi na kierunek co 100 m, taki jak z auta; szukajJazd() znajduje jazdy najbardziej do niej podobne;
   lustro() sprawdza, w którą stronę auto liczy skręt. Czyste funkcje. */
import { podobienstwo, wspolne, odwroc, dzieli, PROG } from "./trasy.js";

const R = Math.PI / 180;
/* pts: [[lng, lat]]. Skręt w lewo dodatni. Punkty bliżej niż 5 m zlewają się, bo ich kierunek to sam błąd mapy; długa droga ma odcisk co 0,5 km jak z auta */
export function odcisk(pts, km) {
  const p = [];
  for (const [lng, lat] of pts) {
    const q = [lng * 111.32 * Math.cos(pts[0][1] * R), lat * 111.2], o = p.at(-1);
    if (!o || Math.hypot(q[0] - o[0], q[1] - o[1]) >= 0.005) p.push(q);
  }
  if (p.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const dl = km > 0 ? km : cum.at(-1), sk = dl / cum.at(-1), kr = dl > 100 ? 0.5 : 0.1, z = [0];
  let h = 0, prz = null, cel = kr;
  for (let i = 1; i < p.length; i++) {
    const g = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) / R;
    if (prz !== null) { let q = g - prz; q -= 360 * Math.round(q / 360); h += q; }
    prz = g;
    while (cum[i] * sk >= cel - 1e-9) { z.push(Math.round(h)); cel += kr; }
  }
  return { z, kr, km: Math.round(dl * 10) / 10, p: { sz: pts[0][1], dl: pts[0][0] }, k: { sz: pts.at(-1)[1], dl: pts.at(-1)[0] } };
}
export const odbij = j => ({ ...j, z: j.z.map(x => -x || 0) });
/* procent: cała droga zgodna albo ile jest wspólnej */
function ocen(j, w) {
  const c = podobienstwo(j, w), u = wspolne(j, w);
  const cala = (c.s >= PROG && c.zakr > 1) || (u.s >= 0.9 && u.zakr >= 4);
  return { s: cala ? Math.max(u.s, 0.95) : u.zakr >= 3 ? u.s : 0, cala, zakr: Math.max(c.zakr, u.zakr) };
}
/* warianty = odciski z mapy, już w zwrocie auta. Zwraca [{ j, s, cala, wr: powrót, nr: wariant, miejsce }], najpodobniejsze pierwsze; od = najmniejsza wspólna część */
export function szukajJazd(jazdy, warianty, od = 0.5) {
  const wsz = warianty.flatMap((w, nr) => [{ w, nr, wr: false }, { w: odwroc(w), nr, wr: true }]);
  return jazdy.flatMap(j => {
    let naj = null;
    for (const { w, nr, wr } of wsz) {
      const x = { ...ocen(j, w), nr, wr }, d = dzieli(j.k, w.k), dp = dzieli(j.p, w.p);
      /* punkt z mapy to często środek miejscowości: to samo miejsce do 0,6 km, na pewno inne od 3 km */
      x.miejsce = d === null ? null : d <= 0.6 ? true : d >= 3 ? false : null;
      if (x.miejsce === false || (dp !== null && dp >= 3)) x.s *= 0.6;
      if (!naj || x.s + (x.miejsce ? 0.05 : 0) > naj.s + (naj.miejsce ? 0.05 : 0)) naj = x;
    }
    return naj && naj.s >= od ? [{ j, ...naj }] : [];
  }).sort((a, b) => b.s - a.s || b.j.s - a.j.s);
}
/* 1: auto liczy skręt w lewo jako dodatni (jak odcisk), -1: odwrotnie, 0: jeszcze nie wiadomo. Rozstrzyga jazda zgodna w całości, której odbicie nie pasuje wcale */
export function lustro(jazdy, warianty) {
  let g = 0;
  for (const j of jazdy) for (const w of warianty.flatMap(x => [x, odwroc(x)])) {
    const a = wspolne(j, w), b = wspolne(j, odbij(w)), l = a.s > b.s ? a : b;
    if (l.s >= 0.75 && l.zakr >= 5 && Math.abs(a.s - b.s) >= 0.3) g += a.s > b.s ? 1 : -1;
  }
  return Math.sign(g);
}
