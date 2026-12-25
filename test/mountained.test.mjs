import test from "node:test";
import assert from "node:assert/strict";
import { zMt, naMt, krok, ids, idMt, idOsoby } from "../mountained.js";
import { readBackup, balances } from "../calc.js";
import { same } from "../merge.js";
const os = n => ({ bartek: "me", ola: "a", kuba: "b", zosia: "z" }[n]), nick = p => ({ me: "bartek", a: "ola", b: "kuba", z: "zosia" }[p]);
const cp = x => JSON.parse(JSON.stringify(x));
const row = () => ({ id: "0b0b0b0b-0000-4000-8000-000000000001", owner_name: "Bartek", members: ["ola", "kuba"], data: {
  name: "Zillertal", cur: "PLN", items: [{ n: "Szlak" }], rt: { CHF: 4.5 }, shop: [{ id: "x" }],
  costs: [
    { id: "c1", w: "Paliwo", a: 300, cu: "PLN", dt: "2027-02-01T10:15", by: "bartek", ad: "bartek", sp: null, at: 5 },
    { id: "c2", w: "Obiad", a: 60, cu: "CHF", fr: 4.6, fd: "2027-02-01", dt: "2027-02-02T13:00", by: "ola", ad: "ola", sp: ["ola", "bartek"], at: 6 },
    { id: "c3", w: "Dziwne", a: 5, cu: "XXX", by: "kuba", at: 7 },
    { id: "c4", w: "Nocleg", a: 100, cu: "zł", dt: "2027-02-02T20:00", by: "kuba", ad: "kuba", sh: { kuba: 70, ola: 30 }, sp: ["kuba", "ola"], at: 8 }
  ], settle: [{ id: "s1", from: "ola", to: "bartek", a: 10, by: "ola", at: 9 }] } });
const T = th => ({ id: "t", at: 1, mt: row().id, mtb: ids(th), name: th.name, cur: th.cur, ppl: th.ppl, costs: cp(th.costs), settle: cp(th.settle) });
const PPL = [{ id: "a", n: "Ola", u: "ola" }, { id: "b", n: "Kuba", u: "kuba" }, { id: "z", n: "Zosia", u: "zosia" }];

test("przekład daje poprawny wyjazd i te same bilanse co Mountained", () => {
  const th = zMt(row(), os), t = T(th);
  assert.deepEqual(readBackup(JSON.stringify({ app: "paliwo", ppl: PPL, trips: [t] })).trips[0].mt, t.mt);
  assert.equal(th.costs.length, 3);
  assert.equal(th.costs[1].ad, "a");
  // Paliwo 300/3; Obiad 276 na Olę i mnie; Nocleg 70/30; oddane 10
  assert.deepEqual(balances(t).bal, { me: 30000 - 10000 - 13800 - 1000, a: 27600 - 10000 - 13800 - 3000 + 1000, b: 10000 - 10000 - 7000 });
});
test("bez zmian nic nie jest wysyłane, a dane zostają co do znaku", () => {
  const r = row(), th = zMt(r, os), k = krok(null, T(th), th);
  assert.equal(k.wyslij, false);
  const d = naMt(r.data, th, k.t, nick);
  assert.deepEqual({ ...d, ed: undefined }, { ...r.data, ed: undefined });
});
test("dodane, zmienione i skasowane tutaj trafia tam, reszta wyjazdu nietknięta", () => {
  const r = row(), th = zMt(r, os), t = T(th);
  t.costs = t.costs.filter(c => c.id !== "c1").map(c => (c.id === "c2" ? { ...c, w: "Kolacja" } : c));
  t.costs.push({ id: "n1", w: "Feldkirch", a: 6.29, cu: "EUR", fr: 4.3, dt: "2027-02-03", by: "me", at: 20, sp: ["b", "me", "a"], fu: { km: 48, l: 7.2, p: 1.82, r: 1 } });
  const k = krok({ costs: th.costs, settle: th.settle }, t, th);
  assert.equal(k.wyslij, true);
  const d = naMt(r.data, th, k.t, nick);
  assert.deepEqual(d.costs.map(c => c.id), ["c2", "c3", "c4", "n1"]);
  assert.deepEqual(d.costs[0], { ...r.data.costs[1], w: "Kolacja" });
  assert.deepEqual(d.costs[1], r.data.costs[2]);
  assert.equal(d.costs[3].sp, null); assert.equal(d.costs[3].by, "bartek"); assert.equal(d.costs[3].ad, "bartek"); assert.match(d.costs[3].dt, /^2027-02-03T\d\d:\d\d$/);
  assert.deepEqual([d.items, d.shop, d.rt], [r.data.items, r.data.shop, r.data.rt]);
  // po zapisie druga runda jest spokojna
  const th2 = zMt({ ...r, data: d }, os), k2 = krok({ costs: th.costs, settle: th.settle }, k.t, th2);
  assert.equal(k2.wyslij, false);
  assert.ok(same([...k2.t.costs].map(c => c.id).sort(), ["c2", "c4", "n1"]));
});
test("zmiany z obu stron naraz; skasowane tam jest zgłaszane", () => {
  const r = row(), th = zMt(r, os), base = cp({ costs: th.costs, settle: th.settle }), t = T(th);
  t.settle.push({ id: "s2", from: "b", to: "me", a: 20, at: 30 });
  const r2 = row(); r2.data.costs = r2.data.costs.filter(c => c.id !== "c1"); r2.data.costs.push({ id: "k9", w: "Kawa", a: 9, cu: "PLN", dt: "2027-02-04T08:00", by: "kuba", ad: "kuba", sp: null, at: 40 });
  const k = krok(base, t, zMt(r2, os));
  assert.deepEqual(k.t.costs.map(c => c.id).sort(), ["c2", "c4", "k9"]);
  assert.deepEqual(k.znikly.map(c => c.id), ["c1"]);
  assert.deepEqual(k.t.settle.map(s => s.id), ["s1", "s2"]);
  assert.equal(k.wyslij, true);
});
test("nowy telefon bez wspólnego stanu: skasowane nie wraca, niewysłane nie ginie", () => {
  const th = zMt(row(), os), t = T(th);
  t.costs.push({ id: "nowe", w: "Parking", a: 5, cu: "PLN", dt: "2027-02-03", by: "me", at: 20, sp: ["me", "a"] });
  const r2 = row(); r2.data.costs = r2.data.costs.filter(c => c.id !== "c4");
  assert.deepEqual(krok(null, t, zMt(r2, os)).t.costs.map(c => c.id).sort(), ["c1", "c2", "nowe"]);
});
test("nowa osoba w Mountained dochodzi, ktoś kto odszedł zostaje w rozliczeniu", () => {
  const r = row(), t = T(zMt(r, os)); r.members = ["ola", "zosia"];
  assert.deepEqual([...krok(null, t, zMt(r, os)).t.ppl].sort(), ["a", "b", "me", "z"]);
});
test("trasa i ręczny kurs nie udają zmiany", () => {
  const r = row(); r.data.costs[0].fu = { km: 10, l: 0, p: 1.8 }; r.data.costs[1].fu = { km: 48, l: 7.2, p: 1.8, r: true, x: 1 };
  const th = zMt(r, os), t = readBackup(JSON.stringify({ app: "paliwo", ppl: PPL, trips: [T(th)] })).trips[0];
  assert.equal(th.costs[0].fu, undefined);
  t.costs[1].fm = 1;
  const k = krok({ costs: th.costs, settle: th.settle }, t, th);
  assert.equal(k.wyslij, false);
  assert.equal(k.t.costs[1].fm, undefined);
  // zmiana nazwy nie rusza trasy, której tu nie widać
  k.t.costs[0].w = "Tankowanie";
  assert.deepEqual(naMt(r.data, th, k.t, nick).costs[0], { ...r.data.costs[0], w: "Tankowanie" });
});
test("kwota poniżej grosza nie blokuje całego wyjazdu", () => {
  const r = row(); r.data.costs[3].sh.bartek = 0.001; r.data.settle.push({ id: "s9", from: "ola", to: "kuba", a: 0.001 });
  assert.doesNotThrow(() => readBackup(JSON.stringify({ app: "paliwo", ppl: PPL, trips: [T(zMt(r, os))] })));
});
test("stałe id wyjazdu i osoby", () => {
  assert.match(idMt(row().id), /^[a-z0-9]{24}$/);
  assert.equal(idOsoby("ola"), idOsoby("ola"));
  assert.notEqual(idOsoby("ola"), idOsoby("alo"));
  assert.match(idOsoby("żółć_ä.b"), /^[a-z0-9]{1,24}$/);
});
