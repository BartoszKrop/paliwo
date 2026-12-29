/* Stacje na mapie: wszystkie(M) scala E-Control, własne ceny i dane; pokazane(M) to, co widać; bezCen(M) stacje bez ceny; najt() najtańsza. */
import { odl, mojaCena, krajPunktu, klucz, moje, przy } from "../droga.js";
import { cenaG } from "../goog.js";
import { ONO, mnoznik, poziom } from "../marki.js";
import { dni } from "./format.js";
import { wEuro, MIASTO, ZNANE, MIEDZY, zDanych, PRZY } from "./pamiec.js";

/* kraje, w których konkretne stacje mają ceny */
export const Z_CENAMI = ["AT", "FR", "IT", "SI", "HR", "ES"];
export const maDane = k => k !== "AT" && Z_CENAMI.includes(k);
const scal = l => {
  const siatka = new Map(), out = [], g = x => Math.floor(x / 0.002);
  for (const s of l) {
    const a = g(s.lat), b = g(s.lng);
    let jest = false;
    for (let i = -1; i < 2 && !jest; i++)
      for (let j = -1; j < 2 && !jest; j++)
        for (const x of siatka.get(a + i + "," + (b + j)) || [])
          if (odl([x.lng, x.lat], [s.lng, s.lat]) < 0.08
            && (x.key === s.key || !(x.cena > 0 && s.cena > 0) || (x.n === s.n && x.cena === s.cena))) { jest = true; break; }
    if (jest) continue;
    const k = a + "," + b;
    siatka.has(k) ? siatka.get(k).push(s) : siatka.set(k, [s]);
    out.push(s);
  }
  return out;
};
export const opisz = (M, s) => {
  const c = s.cena > 0 ? s : { ...s, ...(mojaCena(s, M.rodzaj) ? { ...mojaCena(s, M.rodzaj), moja: true } : cenaG(klucz(s), M.rodzaj)) },
    k = c.kraj || (M.gr ? krajPunktu(M.gr, [s.lng, s.lat]) : "");
  const o = { ...c, kraj: k, key: klucz(s), eur: wEuro(c) };
  if (ONO(o)) { o.n = "Tank ONO"; o.m ||= MIASTO[o.key] || ""; }
  if (k && !Z_CENAMI.includes(k)) { o.poz = poziom(o); o.mn = mnoznik(o); }
  return o;
};
export const wszystkie = (M) => (M.pam ||= scalone(M));
const scalone = (M) => {
  if (!M.rodzaj) return [];
  const e = [...ZNANE[M.rodzaj].values()].filter(s => (!s.stare && !dni(s.at)) || M.ec.blad),
    po = (M.tryb === "trasa" ? (M.T && M.T.osm) || [] : MIEDZY.obszar ? MIEDZY.obszar.l : []).map(zDanych(M.rodzaj));
  return scal([...e.filter(s => s.cena), ...po.filter(s => s.cena), ...moje(M.rodzaj), ...e.filter(s => !s.cena), ...po.filter(s => !s.cena)].map(x => opisz(M, x)));
};
export const najt = l => {
  const z = l.filter(s => s.eur > 0).sort((a, b) => (a.razem || a.eur) - (b.razem || b.eur)), sw = z.filter(s => s.dz || !dni(s.at));
  return sw.find(s => s.moja || s.otwarte !== false) || sw[0] || z[0];
};
export const pokazane = (M) => {
  const l = wszystkie(M);
  return M.tryb === "trasa" ? (M.T && M.T.l ? l.filter(s => s.cena > 0 ? przyTrasie(M, s).bok <= 25 : true) : []) : l;
};
export const przyTrasie = (M, s) => {
  const k = M.T.id + s.key;
  if (!PRZY.has(k)) { if (PRZY.size > 6000) PRZY.clear(); const w = przy(M.T.l, s.lng, s.lat); PRZY.set(k, { naKm: w.km, bok: w.bok }); }
  return PRZY.get(k);
};
/* objazd stacji na trasie: zmierzony albo szacunek */
export const zObj = (M, s) => {
  const p = { ...s, ...przyTrasie(M, s) }, o = M.T.obj && M.T.obj.get(s.key);
  return o != null ? { ...p, objazd: o } : { ...p, objazd: p.bok * 2.6, szac: true };
};
export function bezCen(M) {
  const w = wszystkie(M), n = M.T.obj ? M.T.obj.size : 0;
  if (M.bezPam.w !== w || M.bezPam.n !== n || M.bezPam.id !== M.T.id)
    M.bezPam = { w, n, id: M.T.id, l: w.filter(s => s.poz != null && !(s.cena > 0)).map(x => zObj(M, x)) };
  return M.bezPam.l;
}
