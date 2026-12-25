import test from "node:test";
import assert from "node:assert/strict";
import { num, alloc, balances, transfers, fuelCost, withEach, readBackup, shares, direct, przelewy, miesiace, wMiesiacu } from "../calc.js";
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
test("pobyt: długi wprost między tymi, którzy razem jechali", () => {
  // Ola oddaje mnie, ja oddaję „b”; nikt nie płaci obcej osobie
  const t = T({ mies: 1, costs: [C({ a: 60, sp: ["me", "a"] }), C({ a: 40, by: "b", sp: ["me", "b"] })] });
  assert.deepEqual(direct(t), [{ from: "a", to: "me", v: 3000 }, { from: "me", to: "b", v: 2000 }]);
  assert.equal(przelewy({ ...t, mies: 0 }).length, 2);
  t.settle = [{ id: "s", from: "a", to: "me", a: 30, at: 1 }];
  assert.deepEqual(direct(t), [{ from: "me", to: "b", v: 2000 }]);
});
test("pobyt: miesiące osobno, a razem ta sama suma", () => {
  const D = ["2027-02-03", "2027-02-28", "2027-03-01", "2027-04-10"], ppl = ["me", "a", "b", "c"];
  for (let k = 0; k < 200; k++) {
    const costs = [], settle = [];
    for (let i = 0; i < 10; i++) costs.push(C({ dt: D[i % 4], a: Math.ceil(Math.random() * 9e3) / 100, by: ppl[(Math.random() * 4) | 0], sp: ppl.filter(() => Math.random() < 0.6).concat("me").filter((x, j, a) => a.indexOf(x) === j) }));
    settle.push({ id: "s", from: "a", to: "me", a: 5, at: Date.UTC(2027, 2, 15), m: "2027-02" });
    const t = T({ mies: 1, ppl, costs, settle }), sum = {};
    assert.deepEqual(miesiace(t, "2027-04"), ["2027-04", "2027-03", "2027-02"]);
    for (const m of miesiace(t)) for (const x of direct(wMiesiacu(t, m))) { const q = x.from < x.to; const key = q ? x.from + x.to : x.to + x.from; sum[key] = (sum[key] || 0) + (q ? x.v : -x.v); }
    const all = {};
    for (const x of direct(t)) all[x.from < x.to ? x.from + x.to : x.to + x.from] = x.from < x.to ? x.v : -x.v;
    for (const key of new Set([...Object.keys(sum), ...Object.keys(all)])) assert.equal(sum[key] || 0, all[key] || 0);
    const me = direct(t).reduce((q, x) => q + (x.to === "me" ? x.v : x.from === "me" ? -x.v : 0), 0);
    assert.equal(me, balances(t).bal.me);
  }
});
test("kopia zachowuje pobyt, miesiąc spłaty i trasę w obie strony", () => {
  const d = { app: "paliwo", ppl: [{ id: "a", n: "Ola" }, { id: "b", n: "Kuba" }], trips: [T({ mies: 1, costs: [C({ fu: { km: 48, l: 7, p: 1.8, r: 1 } })], settle: [{ id: "s", from: "a", to: "me", a: 5, at: 1, m: "2027-02" }] })] };
  const t = readBackup(JSON.stringify(d)).trips[0];
  assert.equal(t.mies, 1); assert.equal(t.settle[0].m, "2027-02"); assert.equal(t.costs[0].fu.r, 1);
});
