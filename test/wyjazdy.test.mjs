/* Krótkie wyjazdy w pobycie: nic nie liczy się podwójnie, kopia i scalanie ich nie gubią. */
import test from "node:test";
import assert from "node:assert/strict";
import { balances, readBackup, przelewy } from "../calc.js";
import { merge } from "../merge.js";
import { wWyjezdzie, dolacz, bez, osobno, splacone, luzne, wycMiesiaca } from "../wyjazdy.js";
const c = (id, a, dt, o) => ({ id, w: "x", a, cu: "EUR", dt, by: "me", at: 1, sp: ["me", "a"], ...o }),
  W = { id: "w", n: "Góry", od: "2026-12-30", do: "2027-01-02", ppl: ["me", "a"] },
  P = { id: "p", name: "Vaduz", cur: "EUR", mies: 1, at: 1, ppl: ["me", "a", "b"], settle: [], wyc: [W],
    costs: [c("c1", 10, "2026-12-30", { tr: "w" }), c("c2", 20, "2027-01-01", { tr: "w" }), c("c3", 40, "2026-12-31"), c("c4", 80, "2026-12-01")] },
  stan = t => ({ app: "paliwo", ppl: [{ id: "a", n: "Ola" }, { id: "b", n: "Ela" }], trips: [].concat(t) }), kopia = t => readBackup(JSON.stringify(stan(t))).trips[0];

test("krótki wyjazd widzi swoje wpisy, pobyt wszystkie raz", () => {
  assert.equal(balances(wWyjezdzie(P, W)).total, 3000);
  assert.equal(balances(P).total, 15000);
  assert.deepEqual(wWyjezdzie(P, W).ppl, ["me", "a"]);
  assert.deepEqual(luzne(P, W).map(x => x.id), ["c3"]);
  assert.deepEqual(["2026-12", "2027-01", "2027-02"].map(m => wycMiesiaca(P, m).length), [1, 1, 0]);
});
test("kopia przechowuje wyjazd i etykiety, nieznana etykieta znika", () => {
  assert.deepEqual(kopia(P), { ...P, costs: kopia(P).costs });
  assert.deepEqual(kopia(P).costs.map(x => x.tr), ["w", "w", undefined, undefined]);
  assert.equal(kopia({ ...P, wyc: [] }).costs[0].tr, undefined);
  assert.deepEqual(kopia({ ...P, wyc: [{ ...W, ppl: ["me", "zz"] }] }).wyc[0].ppl, ["me"]);
});
test("dołączenie i odłączenie nie zmienia długów", () => {
  const p = { ...P, wyc: undefined, costs: [P.costs[3]] }, t = { id: "w", name: "Góry", cur: "EUR", at: 1, ppl: ["me", "a"], settle: [], costs: [c("c1", 10, "2026-12-30"), c("c2", 20, "2027-01-01")] };
  const r = dolacz(p, t, W);
  assert.equal(balances(r).total, 11000);
  assert.equal(przelewy(r)[0].v, 5500);
  assert.deepEqual(osobno(r, "w", 1), t);
  assert.deepEqual(bez(r, "w", true).costs, p.costs);
  assert.equal(bez(r, "w").costs.length, 3);
});
test("dołączenie w innej walucie przelicza kursem z dnia", () => {
  const t = { id: "w", cur: "PLN", ppl: ["me", "a"], settle: [], costs: [c("c1", 40, "2026-12-30", { cu: "PLN" }), c("c2", 5, "2026-12-30", { fr: 4.2, fm: 1 })] };
  const r = dolacz({ ...P, costs: [], wyc: [] }, t, W, () => 0.25);
  assert.equal(balances(r).total, 1500);
  assert.equal(r.costs[1].fr, undefined);
});
test("nie wolno zabrać wpisów z miesiąca, w którym już oddano", () => {
  const s = m => ({ ...P, settle: [{ id: "s", from: "a", to: "me", a: 5, at: 1, m }] });
  assert.deepEqual([splacone(P, "w"), splacone(s("2026-11"), "w"), splacone(s("2027-01"), "w")], [false, false, true]);
});
test("scalanie: wyjazd dodany tu, wpis dodany tam; skasowany wyjazd zdejmuje etykiety", () => {
  const { wyc, ...goly } = { ...P, costs: [P.costs[3]] };
  const m = merge(stan(goly), stan({ ...goly, wyc: [W], costs: [...goly.costs, P.costs[0]] }), stan({ ...goly, costs: [...goly.costs, P.costs[2]] })).trips[0];
  assert.deepEqual([m.wyc, m.costs.length, m.costs.filter(x => x.tr).length], [[W], 3, 1]);
  const u = merge(stan(P), stan(bez(P, "w")), stan({ ...P, costs: [...P.costs, c("c9", 1, "2027-01-01", { tr: "w" })] })).trips[0];
  assert.deepEqual([u.wyc, u.costs.length, u.costs.some(x => x.tr)], [undefined, 5, false]);
});
test("dołączony wyjazd nie wraca jako osobny po scaleniu", () => {
  const t = osobno(P, "w", 1), p = bez(P, "w", true), r = merge(stan([p, t]), stan(dolacz(p, t, W)), stan([p, t]));
  assert.deepEqual(r.trips.map(x => x.id), ["p"]);
  assert.equal(balances(r.trips[0]).total, 15000);
});
