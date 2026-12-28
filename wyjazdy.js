/* Krótki wyjazd w ramach długiego (pobytu), bez DOM. Leży w pobycie: t.wyc = [{ id, n, od, do, ppl }], a wpis ma tylko etykietę c.tr = id.
   Każdy wpis jest zapisany raz i rozliczany raz, w miesiącu pobytu; ekran krótkiego wyjazdu to ten sam wpis widziany drugi raz. */
import { wMiesiacu } from "./calc.js";

export const wyc = (t, id) => (t?.wyc || []).find(w => w.id === id);
const osoby = c => [c.by, ...(c.sh ? Object.keys(c.sh) : c.sp)];
/* kopia zawężona do krótkiego wyjazdu, tylko do czytania; bez spłat, bo te należą do miesiąca pobytu */
export function wWyjezdzie(t, w) {
  const costs = t.costs.filter(c => c.tr === w.id), on = new Set(["me", ...(w.ppl || []), ...costs.flatMap(osoby)]);
  const { mies, wyc: _w, ...reszta } = t;
  return { ...reszta, name: w.n, costs, settle: [], ppl: t.ppl.filter(p => on.has(p)) };
}
/* wpisy z dni wyjazdu, które do żadnego nie należą */
export const luzne = (t, w) => t.costs.filter(c => !c.tr && c.dt >= w.od && c.dt <= w.do);
/* krótkie wyjazdy, które widać w miesiącu: mają w nim dni albo wpisy */
export const wycMiesiaca = (t, m) => (t.wyc || []).filter(w => (w.od.slice(0, 7) <= m && w.do.slice(0, 7) >= m) || t.costs.some(c => c.tr === w.id && c.dt.slice(0, 7) === m))
  .sort((a, b) => (a.od < b.od ? 1 : -1));

/* osobny wyjazd t wchodzi do pobytu p jako w; kurs(waluta, dzień) = ile waluty pobytu za 1. Zwraca nowy pobyt */
export function dolacz(p, t, w, kurs) {
  const costs = t.costs.map(c => {
    const { fr, fm, ...o } = c;
    if (c.cu === p.cur) return { ...o, tr: w.id };
    return p.cur === t.cur ? { ...c, tr: w.id } : { ...o, fr: kurs(c.cu, c.dt), tr: w.id };
  });
  return { ...p, ppl: [...new Set([...p.ppl, ...t.ppl])], costs: [...p.costs, ...costs], wyc: [...(p.wyc || []), w] };
}
/* krótki wyjazd znika z pobytu: wpisy zostają w nim bez etykiety albo (zabierz) wychodzą */
export function bez(p, id, zabierz) {
  const costs = zabierz ? p.costs.filter(c => c.tr !== id) : p.costs.map(c => { if (c.tr !== id) return c; const { tr, ...o } = c; return o; });
  const { wyc: l, ...o } = p, w = (l || []).filter(x => x.id !== id);
  return { ...o, costs, ...(w.length ? { wyc: w } : {}) };
}
/* miesiąc ze spłatami już policzył te wpisy, więc nie wolno ich stamtąd zabrać */
export const splacone = (p, id) => [...new Set(p.costs.filter(c => c.tr === id).map(c => c.dt.slice(0, 7)))].some(m => wMiesiacu(p, m).settle.length);
export function osobno(p, id, at) {
  const w = wyc(p, id), { ppl, costs } = wWyjezdzie(p, w);
  return { id, name: w.n, cur: p.cur, at, ppl, costs: costs.map(({ tr, ...c }) => c), settle: [] };
}
