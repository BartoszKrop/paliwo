import test from "node:test"; import assert from "node:assert/strict";
import { poziom } from "../marki.js";
test("marki: tanie, drogie, autostrada", () => {
  const p = (kraj, n, mop) => poziom({ kraj, n, mop });
  assert.deepEqual([p("CZ", "Tank ONO"), p("CZ", "Tank Ono", true), p("CZ", "MONO"), p("CZ", "Shell"), p("CZ", "Orlen"), p("DE", "JET", true), p("DE", "JET"), p("DE", "Aral"), p("DE", "Freddy"), p("CH", "Coop Pronto"), p("PL", "E.Leclerc"), p("PL", "BP"), p("SI", "Shell"), p("CZ", "")], [-1, -1, 0, 1, 0, 1, -1, 1, 0, -1, -1, 1, 0, 0]);
});
import { grupuj, rozloz, kandydaci } from "../marki.js"; import { planPrzezTanie, plan } from "../droga.js";
const st = (naKm, o = {}) => ({ n: "X", kraj: "DE", naKm, bok: 1, poz: 0, objazd: 2, ...o });
test("grupy: tanie, przy trasie, lekki zjazd; za daleko odpada", () => {
  const g = grupuj([st(1, { poz: -1, objazd: 0 }), st(2, { poz: -1, objazd: 9 }), st(3, { poz: -1, objazd: 11 }), st(4, { objazd: 0.5 }), st(5, { mop: true, poz: 1, objazd: 3 }), st(6, { mop: true, poz: 1, objazd: 22 }), st(7), st(8, { objazd: 6 })]);
  assert.deepEqual([g.t, g.p, g.z].map(l => l.map(s => s.naKm)), [[1, 2], [4, 5], [7]]);
});
test("rozkład po trasie: nie z jednego miasta, ONO wygrywa, kolejność jazdy, „więcej” dokłada", () => {
  const miasto = [0, 1, 2, 3, 4].map(i => st(500 + i)), l = [st(900), ...miasto, st(100), st(120, { n: "Tank ONO", kraj: "CZ", objazd: 6 })], r = rozloz(l, 4, 1000, 5);
  assert.deepEqual(r.map(s => s.naKm), [100, 120, 500, 900]);
  assert.equal(r.filter(s => miasto.includes(s)).length, 1); assert.ok(r.some(s => s.n === "Tank ONO"));
  const w = rozloz(l, 12, 1000); assert.equal(w.length, l.length); assert.deepEqual(rozloz([], 4, 100), []);
  const duzo = Array.from({ length: 300 }, (_, i) => st(i * 3.7)), a = rozloz(duzo, 4, 1110), b = rozloz(duzo, 12, 1110); assert.equal(a.length, 4); assert.ok(a.every(s => b.includes(s))); assert.ok(a.every((s, i) => !i || s.naKm - a[i - 1].naKm > 100));
});
test("kandydaci do objazdu: limit, najpierw z planu, po całej trasie", () => {
  const l = Array.from({ length: 500 }, (_, i) => st(i * 2, { poz: (i % 3) - 1, objazd: (i % 5) / 2 })), k = kandydaci(l, 1000, 66, [l[7]]);
  assert.equal(k.length, 66); assert.equal(k[0], l[7]); assert.equal(new Set(k).size, 66); for (let i = 0; i < 1000; i += 100) assert.ok(k.some(s => s.naKm >= i && s.naKm < i + 100), "" + i);
  assert.equal(kandydaci(l.slice(0, 10), 1000).length, grupuj(l.slice(0, 10)).t.length + grupuj(l.slice(0, 10)).p.length + grupuj(l.slice(0, 10)).z.length);
});
test("postój na średniej przenosi się na tanią stację, jeśli plan się domyka", () => {
  const o = { km: 900, bak: 50, jest: 10, l100: 6, zapas: 5 }, r = plan([{ km: 60, eur: 1.5, kraj: "CZ", srednia: true }, { km: 700, eur: 1.4, n: "Z ceną" }], o), t = { n: "Tank ONO", naKm: 75, kraj: "CZ", eur: 0 };
  const x = planPrzezTanie(r, () => [{ ...t, naKm: 95 }, t], o); /* 95 km jest już poza zasięgiem */
  assert.deepEqual([x.postoje[0].n, x.postoje[0].km, x.postoje[0].eur, x.postoje[0].konkretna, x.postoje[1].n], ["Tank ONO", 75, 1.5, true, "Z ceną"]);
  assert.equal(planPrzezTanie(r, () => [], o), r); assert.equal(planPrzezTanie(null, () => [t], o), null);
});
