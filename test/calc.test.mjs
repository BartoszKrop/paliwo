import test from "node:test";
import assert from "node:assert/strict";
import { num, alloc, balances, transfers, fuelCost, withEach, readBackup, shares } from "../calc.js";
const T = (o = {}) => ({ id: "t1", name: "x", cur: "PLN", at: 1, ppl: ["me", "a", "b"], costs: [], settle: [], ...o });
const C = (o = {}) => ({ id: "c1", w: "Paliwo", a: 100, cu: "PLN", dt: "2026-12-25", by: "me", at: 1, sp: ["me", "a", "b"], ...o });
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

test("liczby po polsku", () => {
  assert.equal(num("1 234,50"), 1234.5);
  assert.equal(num("7.5"), 7.5);
  for (const x of ["", "abc", "1,2,3", "-5"]) assert.ok(Number.isNaN(num(x)), x);
});
test("100 zł na trzech: grosz nie ginie", () => {
  assert.deepEqual(alloc(10000, [1, 1, 1]), [3334, 3333, 3333]);
  const { bal } = balances(T({ costs: [C()] }));
  assert.deepEqual(bal, { me: 6666, a: -3333, b: -3333 });
});
test("tylko wybrane osoby i podział po kwotach", () => {
  const { bal } = balances(T({ costs: [C({ sp: ["a"] }), C({ by: "a", sp: undefined, sh: { me: 30, b: 70 } })] }));
  assert.deepEqual(bal, { me: 7000, a: 0, b: -7000 });
});
test("waluta: kurs zapisany przy wydatku, brak kursu nie psuje sum", () => {
  const r = balances(T({ costs: [C({ cu: "CHF", a: 60, fr: 4.5 }), C({ cu: "EUR" })] }));
  assert.equal(r.total, 27000);
  assert.equal(r.missing, 1);
  assert.equal(r.bal.a, -9000);
});
test("oddane i częściowo oddane", () => {
  const t = T({ costs: [C({ a: 90 })], settle: [{ id: "s1", from: "a", to: "me", a: 30, at: 1 }, { id: "s2", from: "b", to: "me", a: 10, at: 1 }] });
  assert.deepEqual(transfers(balances(t).bal), [{ from: "b", to: "me", v: 2000 }]);
});
test("losowo: przelewy zerują bilans i jest ich najwyżej n-1", () => {
  for (let k = 0; k < 500; k++) {
    const ppl = ["me", "a", "b", "c", "d"].slice(0, 2 + (k % 4)), costs = [];
    for (let i = 0; i < 12; i++) {
      const sp = ppl.filter(() => Math.random() < 0.6);
      costs.push(C({ a: Math.ceil(Math.random() * 1e5) / 100, by: ppl[(Math.random() * ppl.length) | 0], sp: sp.length ? sp : [ppl[0]] }));
    }
    const { bal } = balances(T({ ppl, costs }));
    assert.equal(sum(bal), 0);
    const xs = transfers(bal);
    assert.ok(xs.length <= ppl.length - 1);
    xs.forEach(x => { bal[x.from] += x.v; bal[x.to] -= x.v; });
    assert.ok(Object.values(bal).every(v => v === 0));
  }
});
test("paliwo z trasy", () => assert.equal(fuelCost(1200, 7.2, 6.45), 557.28));
test("razem z każdym: waluty osobno, przeciwne długi się znoszą", () => {
  const a = T({ ppl: ["me", "a"], costs: [C({ sp: ["me", "a"] })] }), b = { ...a, cur: "EUR", costs: [C({ cu: "EUR", a: 20, sp: ["a"] })] };
  assert.deepEqual(withEach([a, b]), { a: { PLN: 5000, EUR: 2000 } });
  const c = T({ ppl: ["me", "a"], costs: [C({ by: "a", sp: ["me", "a"] })] });
  assert.deepEqual(withEach([a, c]), {});
});
test("kopia: poprawna wraca, uszkodzona nie", () => {
  const d = { app: "paliwo", ppl: [{ id: "a", n: "Ola" }, { id: "b", n: "Kuba" }], trips: [T({ costs: [C()] })] };
  assert.equal(balances(readBackup(JSON.stringify(d)).trips[0]).bal.me, 6666);
  for (const x of ["", "{}", JSON.stringify({ ...d, trips: [T({ costs: [C({ by: "z" })] })] }), JSON.stringify({ ...d, trips: [T({ costs: [C({ id: '"><img>' })] })] })])
    assert.throws(() => readBackup(x));
});
test("rozliczenie osoby zgadza się z bilansem", () => {
  const t = T({ costs: [C(), C({ by: "a", a: 77.77, sp: ["a", "b"] }), C({ cu: "CHF", fr: 4.7835, a: 12.5 })], settle: [{ id: "s", from: "b", to: "me", a: 5, at: 1 }] });
  for (const p of t.ppl) {
    const r = shares(t, p);
    assert.equal(r.paid - r.items.reduce((a, x) => a + x.v, 0) + r.given, r.bal);
    assert.equal(r.bal, balances(t).bal[p]);
  }
});
