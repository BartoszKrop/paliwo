/* Własny wybór tankowania: plan z wybranymi stacjami i kolejność opcji. */
import test from "node:test";
import assert from "node:assert/strict";
import { planZWybranymi, planOszczedny, roznica, wBaku, ileDolac } from "../droga.js";
import { opcjeTankowania } from "../marki.js";
import { linkGoogle } from "../link.js";
const O = { km: 900, bak: 50, jest: 25, l100: 7, zapas: 5 }, M = [{ n: "A", km: 13, eur: 1.6 }, { n: "B", km: 480, eur: 1.5 }, { n: "C", km: 700, eur: 1.3 }];
const W = (n, km, eur = 1.55) => ({ n, km, eur, wyb: true }), nn = r => r.postoje.map(s => s.n), blisko = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);
/* bak nigdy poniżej zapasu ani powyżej pojemności */
function sprawdz(r, o) {
  let f = o.jest, g = 0;
  for (const s of r.postoje) { f -= ((s.km - g) * o.l100) / 100; g = s.km; assert.ok(f >= 1 - 1e-6, s.n + " " + f); f += s.litry; assert.ok(f <= o.bak + 1e-6, s.n + " " + f); }
  if (!r.brak) assert.ok(f - ((o.km - g) * o.l100) / 100 >= Math.min(o.zapas, o.jest) - 1e-6);
}
test("wybrana stacja jest wiążąca i zastępuje postój automatu", () => {
  const r = planZWybranymi(M, [W("X", 500)], O); sprawdz(r, O);
  /* C dalej jest dużo tańsze: na X tylko tyle, by tam dojechać */
  assert.deepEqual(nn(r), ["A", "X", "C"]); assert.equal(r.brak, false); blisko(r.postoje[1].litry, 14);
  const t = planZWybranymi(M.slice(0, 2), [W("X", 500)], O); assert.deepEqual(nn(t), ["A", "X"]); blisko(t.postoje[1].litry, 28);
  /* A tylko tyle, by dojechać do wyboru */
  blisko(r.postoje[0].litry, 15);
  /* za wczesny wybór: do pełna nie starcza do celu, więc jeden postój dochodzi za nim, najtańszy */
  assert.deepEqual(nn(planZWybranymi(M, [W("X", 200)], O)), ["X", "C"]);
});
test("automat nie dokłada nic, gdy wybrana wystarcza", () => {
  const o = { ...O, km: 600 }; assert.deepEqual(nn(planZWybranymi(M, [W("X", 100)], o)), ["X"]);
});
test("nieosiągalna stacja: powiedziane wprost, reszta planu zostaje", () => {
  const r = planZWybranymi([], [W("X", 500)], { ...O, km: 520 }); assert.deepEqual(r.nie.map(s => s.n), ["X"]); assert.equal(r.brak, true);
  const s = planZWybranymi([{ n: "K", km: 200, eur: 1.5 }], [W("X", 880)], { ...O, bak: 40, km: 890 }); assert.deepEqual(s.nie.map(x => x.n), ["X"]);
  const u = planZWybranymi([], [W("Y", 100), W("X", 880)], { ...O, km: 700 }); assert.deepEqual([nn(u), u.brak], [["Y"], false]);
});
test("dwie wybrane: obie z sensowną liczbą litrów, dalsza nie znika", () => {
  const o = { ...O, km: 400 }, r = planZWybranymi([], [W("Y", 250), W("X", 100)], o); sprawdz(r, o);
  assert.deepEqual(nn(r), ["X", "Y"]); assert.ok(r.postoje.every(s => s.litry >= 5 - 1e-6), JSON.stringify(r));
  const d = planZWybranymi(M, [W("X", 200), W("Y", 600)], O); sprawdz(d, O); assert.deepEqual(nn(d), ["X", "Y"]);
});
test("krótka trasa: paliwa starcza, więc do pełna; prawie pusty bak dojeżdża do stacji", () => {
  const o = { ...O, km: 60 }, r = planZWybranymi([], [W("X", 20)], o); blisko(r.postoje[0].litry, 50 - 25 + 1.4); assert.equal(r.brak, false);
  const p = planZWybranymi([], [W("X", 20)], { ...o, jest: 5 }); assert.deepEqual([nn(p), p.nie, p.brak], [["X"], [], false]);
  assert.equal(ileDolac(20, 45, 50), 25); assert.equal(ileDolac(20, 22, 50), 30); assert.equal(ileDolac(20, 90, 50), 30);
});
test("losowo: każda wybrana jest w planie albo na liście nieosiągalnych", () => {
  for (let k = 0; k < 300; k++) {
    const o = { ...O, km: 100 + Math.random() * 1200, jest: 6 + Math.random() * 44 }, m = [], w = [];
    for (let x = 0; x < o.km; x += 30 + Math.random() * 200) m.push({ km: x, eur: 1.3 + Math.random() / 2 });
    for (let i = 0; i < 1 + k % 3; i++) w.push(W("w" + i, Math.random() * o.km));
    const r = planZWybranymi(m, w, o); sprawdz(r, o); assert.equal(r.postoje.filter(s => s.wyb).length + r.nie.length, w.length);
  }
});
test("różnica do automatu nie liczy paliwa, które zostaje w baku", () => {
  const a = planOszczedny(M, O); assert.equal(roznica(a, a), 0); assert.ok(roznica(planZWybranymi(M, [W("X", 500, 1.9)], O), a) > 5);
  blisko(roznica({ koszt: 60, litry: 40, postoje: [{ eur: 1.5 }] }, { koszt: 28, litry: 20 }), 2);
  assert.equal(roznica({ koszt: 0, litry: 10, postoje: [{ eur: 0 }] }, a), null); assert.equal(roznica(a, null), null);
  blisko(wBaku([{ km: 13, litry: 20 }, { km: 500, litry: 9 }], 500, O), 10);
});
test("opcje: z ceną wg kosztu z objazdem, potem ONO, tanie, przeciętne, drogie", () => {
  const s = (n, naKm, x) => ({ key: n, n, naKm, objazd: 1, kraj: "CZ", ...x }), q = { km: 500, max: 600, litry: 30, l100: 7 };
  const l = [s("Shell", 500, { poz: 1 }), s("Orlen", 500, { poz: 0 }), s("Globus", 500, { poz: -1 }), s("Tank ONO", 530, { poz: -1, objazd: 4 }), s("dalej", 505, { eur: 1.5, objazd: 20 }), s("blisko", 495, { eur: 1.52 }), s("poza", 560, { poz: -1 }), s("za", 610, { eur: 1 })];
  assert.deepEqual(opcjeTankowania(l, q).map(x => x.n), ["blisko", "dalej", "Tank ONO", "Globus", "Orlen", "Shell"]);
  assert.deepEqual(opcjeTankowania([l[0], l[6], l[7]], q).map(x => x.n), ["poza", "Shell"]);
});
test("Google: wybrane stacje mają pierwszeństwo przed resztą planu", () => {
  const p = (n, km, wyb) => ({ n, km, lat: 47 + km / 1000, lng: 9, wyb }), g = linkGoogle({ skad: p("a", 0), cel: p("b", 900), stacje: [p("1", 10), p("2", 200), p("3", 400), p("4", 600, true)], przez: [p("P", 300)] });
  assert.deepEqual([g.punkty.map(x => x.n), g.pominiete.map(x => x.n)], [["1", "2", "4"], ["P", "3"]]);
});

test("opcje przy granicy: tańszy kraj przed tańszą marką, stacja z ceną zawsze pierwsza", () => {
  const s = (n, kraj, x) => ({ key: n, n, naKm: 500, objazd: 1, kraj, ...x }), q = { km: 500, max: 600, litry: 30, l100: 7, srednia: k => ({ CZ: 1.54, PL: 1.3, SK: 1.33 })[k] || 99 };
  const l = [s("Tank ONO", "CZ", { poz: -1 }), s("Shell", "PL", { poz: 1 }), s("Auchan", "PL", { poz: -1 }), s("Tesco", "SK", { poz: -1, objazd: 0.5 }), s("Jet", "AT", { eur: 1.6 })];
  assert.deepEqual(opcjeTankowania(l, q).map(x => x.n), ["Jet", "Tesco", "Auchan", "Shell", "Tank ONO"]);
});
