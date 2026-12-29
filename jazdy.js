/* Historia jazd auta (localStorage „paliwo.jazdy”, tylko ten telefon, bez kopii i bazy): { j: jazdy, tr: trasy, p: miejsca parkowania }.
   Jazda = opis z tools/paliwo-pleos/skrot.js oraz p, k = miejsce startu i końca { sz, dl } i st: brak = do sprawdzenia, 1 dodana (id = przejazd), 2 pominięta, 3 sprzed listy.
   Rozpoznawanie tras jest w trasy.js, ekran w ekrany/jazdy.js. */
import { lustro, odbij } from "./trasa-mapy.js";
import { ucz, odwroc } from "./trasy.js";

const KEY = "paliwo.jazdy", DZIEN = 864e5;
const r1 = x => Math.round(x * 10) / 10;
export const pusty = () => ({ j: [], tr: [], p: [] });
export const zbior = () => { try { return { ...pusty(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return pusty(); } };
export function zapiszZbior(z) {
  const pisz = x => { try { localStorage.setItem(KEY, JSON.stringify(x)); return true; } catch { return false; } };
  if (pisz(z)) return true;
  /* pełna pamięć telefonu: najpierw odpadają kształty starszej połowy jazd, liczby zostają */
  const pol = z.j.length >> 1;
  return pisz({ ...z, j: z.j.map((j, i) => (i < pol && j.st ? { ...j, z: [] } : j)) });
}
export const suma = l => r1(l.reduce((a, j) => a + j.km, 0));
export const czekaja = (z = zbior()) => z.j.filter(j => !j.st);

/* miejsce postoju poznaje się po liczniku: auto stało tam, gdzie jazda się skończyła i gdzie zaczęła się następna */
const gdzie = (p, km) => { const x = p.filter(y => Math.abs(y.km - km) <= 0.15).at(-1); return x && { sz: x.sz, dl: x.dl }; };
/* nowe jazdy i miejsce z odpowiedzi auta. wolne = kilometry z licznika jeszcze nieprzypisane, licznik = jego stan: jazdy, których kilometry
   już gdzieś wpisano (albo sprzed połączenia auta), nie wracają na listę. Czysta funkcja */
export function polacz(z, { jazdy = [], postoj }, wolne, licznik, teraz = Date.now()) {
  const p = postoj && postoj.km > 0 && !z.p.some(x => Math.abs(x.km - postoj.km) <= 0.05) ? [...z.p, postoj].slice(-600) : z.p,
    nowe = jazdy.filter(j => j && j.s > 0 && j.km > 0 && Array.isArray(j.z) && !z.j.some(x => Math.abs(x.s - j.s) < 5000)).map(j => ({ ...j }));
  let zostalo = wolne - suma(czekaja(z)) - Math.max(0, licznik - Math.max(0, ...[...z.j, ...nowe].map(j => j.do)));
  [...nowe].sort((a, b) => b.s - a.s).forEach(j => {
    if (zostalo > 0 && j.km <= zostalo + 1.2) zostalo -= j.km;
    else { j.st = 3; zostalo = Math.min(zostalo, 0); }
    if (j.km < 0.3 && !j.st) j.st = 2;
  });
  const j = [...z.j, ...nowe].sort((a, b) => a.s - b.s).map(x => {
    const y = { ...x };
    y.p ||= gdzie(p, x.od);
    y.k ||= gdzie(p, x.do);
    /* odcisk bardzo starej, załatwionej jazdy nie jest już potrzebny: trasy mają swoje */
    if (y.st && teraz - y.s > 200 * DZIEN) y.z = [];
    return y;
  }).slice(-6000);
  return { z: { ...z, j, p }, nowe: nowe.length };
}
/* zwraca liczbę nowych jazd */
export function przyjmij(x, wolne, licznik) {
  if (!x.jazdy && !x.postoj) return 0;
  const w = polacz(zbior(), x, wolne, licznik);
  zapiszZbior(w.z);
  return w.nowe;
}
/* starsze jazdy na prośbę: ich kilometry dawno rozliczono albo są sprzed połączenia auta, więc na listę do sprawdzenia nie trafiają */
export function przyjmijStarsze(jazdy) {
  const w = polacz(zbior(), { jazdy }, 0, 0);
  zapiszZbior(w.z);
  return w.nowe;
}
/* odkąd pytać auto: ostatnia znana jazda i licznik, na którym się skończyła */
export const ostatnia = () => { const j = zbior().j.at(-1); return { od: j ? j.s : 0, km: j ? j.do : 0 }; };

const zmien = (f, co) => { const z = zbior(); z.j = z.j.map(j => (f(j) ? { ...j, ...co(j) } : j)); zapiszZbior(z); };
/* usunięty przejazd oddaje swoje jazdy na listę, „Cofnij” zabiera je z powrotem: id zostaje przy jeździe */
export const zwolnij = id => zmien(j => j.st === 1 && j.id === id, () => ({ st: 0 }));
export const zajmij = id => zmien(j => !j.st && j.id === id, () => ({ st: 1 }));
/* przywrócona ręcznie (jawna) nie chowa się znów wśród zwykle pomijanych */
export const przywroc = s => zmien(j => j.s === s, () => ({ st: 0, jawna: 1 }));

/* jazdy stały się przejazdem: wpis = { id, t, w, l, pot }; trasa uczy się celu, czasu i spalania */
export function dodane(jazdy, { id, t, w, l, pot, c }, st = 1) {
  const z = zbior(), s = new Set(jazdy.map(j => j.s)), at = Date.now(), ob = jazdy.map(j => j.obr).filter(x => x > 0).sort((a, b) => a - b);
  z.j = z.j.map(j => (s.has(j.s) ? { ...j, st, id, n: w } : j));
  if (w && w !== "Przejazd") z.tr = ucz(z.tr, {
    n: w, jazdy, id, at, wpis: { id, t, at, ms: jazdy.reduce((a, j) => a + j.ms, 0), km: suma(jazdy), l, ...(c ? { c } : {}), ...(pot ? { pot: 1 } : {}), ...(ob.length ? { obr: ob[ob.length >> 1] } : {}) }
  });
  zapiszZbior(z);
}
/* każda pominięta jazda uczy osobno: to te same trasy, których nikt z nikim nie dzieli */
export function pominiete(jazdy) {
  const z = zbior(), s = new Set(jazdy.map(j => j.s)), at = Date.now();
  z.j = z.j.map(j => (s.has(j.s) ? { ...j, st: 2 } : j));
  jazdy.forEach(j => { z.tr = ucz(z.tr, { n: "", pr: 1, jazdy: [j], id: "x" + j.s, at }); });
  zapiszZbior(z);
}
/* nazwana ręcznie („to było tu”): sama nauka, bez kosztów. Wcześniejsze skojarzenie z przejazdem znika. c = miejsce celu, gdy znane; wr = to był powrót stamtąd; "" zdejmuje nazwę */
export function nazwij(s, n, c, wr) {
  const z = zbior(), j = z.j.find(x => x.s === s), id = "n" + s;
  if (!j) return;
  const stare = [id, ...(j.st === 3 && j.id ? [j.id] : [])];
  z.tr = z.tr.map(t => (t.prz.some(x => stare.includes(x.id)) ? { ...t, prz: t.prz.filter(x => !stare.includes(x.id)) } : t)).filter(t => t.pr || t.prz.length);
  z.j = z.j.map(x => (x.s === s ? { ...x, n: n || undefined, ...(x.st === 3 ? { id: undefined, sam: 1 } : {}) } : x));
  if (n) z.tr = ucz(z.tr, { n, jazdy: [wr ? odwroc(j) : j], id, at: Date.now(), wpis: { id, at: j.s, ms: j.ms, km: j.km, reczna: 1, w: n, ...(c ? { c } : {}), ...(j.obr ? { obr: j.obr } : {}) } });
  zapiszZbior(z);
}
/* stare jazdy i przejazdy wpisane kiedyś ręcznie: ten sam dzień i te same kilometry to ta sama jazda, o ile pasuje tylko jeden układ.
   wpisy = [{ id, t, w, l, km, dt }]; zwraca liczbę skojarzonych */
export function skojarz(wpisy) {
  const z = zbior(), zajete = new Set(z.j.map(j => j.id).filter(Boolean));
  const wolne = () => zbior().j.filter(j => j.st === 3 && !j.id && !j.n && !j.sam && j.km > 0);
  let ile = 0, l = wolne();
  const dni = new Set(l.map(dzienJazdy));
  for (const w of wpisy) {
    if (zajete.has(w.id) || !dni.has(w.dt)) continue;
    const u = uklady(l, w.km, w.dt),
      /* dwa wpisy o tej samej długości tego dnia: nie wiadomo, który jest który */
      bliznie = wpisy.filter(x => x.id !== w.id && x.dt === w.dt && x.w !== w.w && Math.abs(x.km - w.km) <= Math.max(0.6, w.km * 0.06)).length;
    if (u.length !== 1 || bliznie) continue;
    dodane(u[0], { id: w.id, t: w.t, w: w.w, l: w.l, c: w.c }, 3);
    l = wolne();
    ile++;
  }
  return ile;
}
/* „To coś innego”: tej trasy dla tych jazd już nie podpowiadaj */
export const nieTa = (jazdy, trasa) => { const s = new Set(jazdy.map(j => j.s)); zmien(j => s.has(j.s), j => ({ nie: [...(j.nie || []), trasa] })); };
/* inne auto ma inny licznik: stare jazdy zostają w podsumowaniu, ale nie łączą się już z niczym */
export function noweAuto() { const z = zbior(); zapiszZbior({ ...z, p: [], j: z.j.map(j => ({ ...j, od: -1, do: -1, st: j.st || 3 })) }); }
/* szkic dokończony później: dopiero teraz wiadomo, dokąd to było */
export const doucz = (id, w, l, t) => { const l0 = zbior().j.filter(j => j.st === 1 && j.id === id); if (l0.length) dodane(l0, { id, t, w, l }); };
/* przejazd wpisany ręcznie i odjęty od licznika: jazdy z tego dnia, kolejne, o tej samej długości */
export function pasujace(l, km, dt) {
  return uklady(l, km, dt)[0] || [];
}
function uklady(l, km, dt) {
  const d = l.filter(j => dzienJazdy(j) === dt), w = [];
  for (let i = 0; i < d.length; i++) for (let k = i + 1; k <= d.length; k++) if (Math.abs(suma(d.slice(i, k)) - km) <= Math.max(0.6, km * 0.06)) w.push(d.slice(i, k));
  return w;
}
export const dzienJazdy = j => { const d = new Date(j.s); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* trasa z linku Google Maps albo z nazwy miejsca: aplikacja zna ją, zanim nią pojedziesz. warianty = odciski z mapy (skręt w lewo dodatni) */
export function zapamietajTrase(n, c, warianty) {
  const z = zbior(), at = Date.now();
  z.tr = [...warianty.map((w, i) => ({
    id: "m" + at + i, n, at, nogi: [{ ...(z.lustro === -1 ? odbij(w) : w), mapa: 1, zm: 1 }], prz: [{ id: "m" + at + i, at, ms: 0, km: w.km, reczna: 1, w: n, ...(c ? { c } : {}) }]
  })), ...z.tr].slice(0, 80);
  zapiszZbior(z);
}
/* wszystkie drogi do tego celu; przejazdy i jazdy zostają */
export const zapomnij = n => { const z = zbior(), m = n.toLowerCase(); zapiszZbior({ ...z, tr: z.tr.filter(t => t.pr || (t.n.toLowerCase() !== m && t.prz.at(-1)?.w?.toLowerCase() !== m)) }); };
/* w którą stronę auto liczy skręt, wychodzi z pierwszej jazdy trasą z mapy; wtedy kształty z mapy odwracają się, jeśli trzeba */
export function ustalLustro(warianty = []) {
  const z = zbior(), zm = z.tr.flatMap(t => t.nogi.filter(n => n.zm)), w = [...warianty, ...zm];
  if (z.lustro || !w.length) return z.lustro || 0;
  const g = lustro(z.j.filter(j => j.z.length > 8 && w.some(x => Math.min(x.km, j.km) > 0.75 * Math.max(x.km, j.km))).slice(-40), w);
  if (g) zapiszZbior({ ...z, lustro: g, tr: g > 0 ? z.tr : z.tr.map(t => ({ ...t, nogi: t.nogi.map(n => (n.zm ? odbij(n) : n)) })) });
  return g;
}
/* zapisane przejazdy są ważniejsze niż pamięć tras: poprawiona nazwa albo spalanie od razu działa, usunięty przejazd przestaje się liczyć.
   wpis(id) = { w, l, sp, c, t } albo nic */
export function zywe(trasy, wpis) {
  return trasy.flatMap(t => {
    if (t.pr) return [t];
    const prz = t.prz.flatMap(x => { if (x.reczna) return [x]; const c = wpis(x.id); /* poprawione spalanie to już nie jest sama podpowiedź */ return c ? [{ ...x, ...c, pot: x.pot && c.l === x.l ? 1 : 0 }] : []; }), ost = prz.at(-1);
    const zKosztem = prz.filter(x => !x.reczna).at(-1);
    return ost ? [{ ...t, n: ost.w, prz, sp: zKosztem?.sp, c: prz.filter(x => x.c).at(-1)?.c, t: zKosztem?.t }] : [];
  });
}
/* podsumowanie roku: { km, ile, ms, zKims, wiadomo, mies: [12 × km], cele: [{ n, ile, km }] } */
export function rok(l, r) {
  const w = l.filter(j => dzienJazdy(j).startsWith(r + "-")), mies = Array(12).fill(0), cele = new Map();
  w.forEach(j => {
    mies[+dzienJazdy(j).slice(5, 7) - 1] += j.km;
    if (j.n) { const c = cele.get(j.n) || { n: j.n, id: new Set(), km: 0 }; c.id.add(j.id || j.s); c.km += j.km; cele.set(j.n, c); }
  });
  return {
    km: suma(w), ile: w.length, ms: w.reduce((a, j) => a + j.ms, 0), zKims: w.filter(j => j.pas).length, wiadomo: w.filter(j => typeof j.pas === "boolean").length,
    mies: mies.map(r1), cele: [...cele.values()].map(c => ({ n: c.n, ile: c.id.size, km: r1(c.km) })).sort((a, b) => b.km - a.km).slice(0, 6)
  };
}
export const lata = l => [...new Set(l.map(j => dzienJazdy(j).slice(0, 4)))].sort().reverse();
