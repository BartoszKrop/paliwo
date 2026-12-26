/* Pasek całej trasy: pasekH(M, l) droga z postojami i zakresami tankowania, zakresyH(M, l) same zakresy (pod suwakiem). Grafika; te same dane są słowem w postojach. */
import { lb } from "./format.js";

const REM = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
/* zakresy, które na siebie zachodzą, idą do osobnych rzędów */
function rzedy(l) {
  const kon = [];
  return l.map(s => { let i = kon.findIndex(x => x <= s.z.od + 0.5); if (i < 0) i = kon.length; kon[i] = s.z.do; return i; });
}
/* podpisy tylko tam, gdzie się mieszczą: najpierw zakresy, potem końce trasy */
function podpisy(M, l) {
  /* drugi rząd podpisów, gdy zakresy na siebie zachodzą */
  const km = M.T.l.km, w = Math.max(200, M.tresc.clientWidth - 36), zn = REM() * 0.47, zaj = [], out = [];
  const dodaj = (srodek, tekst) => {
    const sz = tekst.length * zn, x = Math.max(sz / 2, Math.min(w - sz / 2, srodek * w));
    const r = [0, 1].find(r => !zaj.some(z => z.r === r && Math.abs(z.x - x) < (z.sz + sz) / 2 + 10));
    if (r == null) return;
    zaj.push({ x, sz, r }); out.push(`<span style="left:${((100 * x) / w).toFixed(2)}%;--r:${r}">${tekst}</span>`);
  };
  for (const { z } of l) dodaj((z.od + z.do) / 2 / km, z.do - z.od < 3 ? lb(z.do, 0) : `${lb(Math.ceil(z.od), 0)}–${lb(Math.floor(z.do), 0)}`);
  dodaj(1, lb(km, 0) + "\u00a0km");
  return `<div class="m-podp" style="--n:${1 + Math.max(0, ...zaj.map(z => z.r))}">${out.join("")}</div>`;
}
export function zakresyH(M, lista) {
  const l = lista.filter(s => s.z), km = M.T.l.km, r = rzedy(l), pr = x => ((100 * x) / km).toFixed(2) + "%";
  return l.length ? `<div class="m-zakr" style="--n:${Math.max(...r) + 1}">${
    l.map((s, i) => `<i style="left:${pr(s.z.od)};width:${pr(s.z.do - s.z.od)};--r:${r[i]}"></i>`).join("")}</div>${podpisy(M, l)}` : "";
}
export const pasekH = (M, l) => `<div class="m-trasap" aria-hidden="true"><div class="m-pasd">${
  l.map(s => `<i class="${s.wyb ? "wyb" : ""}${s.nie ? " nie" : ""}" style="left:${((100 * s.km) / M.T.l.km).toFixed(2)}%"></i>`).join("")}</div>${zakresyH(M, l)}</div>`;
