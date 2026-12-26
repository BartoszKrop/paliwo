import test from "node:test";
import assert from "node:assert/strict";
import { merge, same, zniknie, doloz } from "../merge.js";
import { readBackup } from "../calc.js";
const c = (id, o) => ({ id, w: "x", a: 10, cu: "PLN", dt: "2026-12-25", by: "me", at: 1, sp: ["me", "a"], ...o });
const st = (costs, o) => ({ app: "paliwo", ppl: [{ id: "a", n: "Ola" }], trips: [{ id: "t", name: "T", cur: "PLN", at: 1, ppl: ["me", "a"], costs, settle: [], ...o }] });
const ids = s => s.trips[0].costs.map(x => x.id).sort().join();
test("dopisane po obu stronach zostaje, skasowane znika", () => {
  const b = st([c("c1"), c("c2")]);
  assert.equal(ids(merge(b, st([c("c1"), c("c2"), c("c3")]), st([c("c1"), c("c4")]))), "c1,c3,c4");
});
test("zmienione tutaj, skasowane tam: zostaje", () => assert.equal(ids(merge(st([c("c1")]), st([c("c1", { a: 99 })]), st([]))), "c1"));
test("pusty nowy telefon nie kasuje bazy", () => assert.ok(same(merge(null, { app: "paliwo", ppl: [], trips: [] }, st([c("c1")])), st([c("c1")]))));
test("ta sama osoba o innym id na nowym telefonie", () => {
  const m = JSON.parse(JSON.stringify(st([c("c9")], { id: "u" })).replaceAll('"a"', '"zz"').replace('"zz":10', '"a":10'));
  const r = merge(null, m, st([c("c1")]));
  assert.equal(r.ppl.length, 1);
  readBackup(JSON.stringify(r));
});
test("kolejność kluczy bez znaczenia; osoba potrzebna w wydatku nie znika", () => {
  assert.ok(same({ a: 1, b: 2 }, { b: 2, a: 1 }));
  const b = st([], { ppl: ["me", "a"] }), r = merge(b, st([c("c1")]), st([], { ppl: ["me"] }));
  readBackup(JSON.stringify(r));
});
test("tryb miesięczny włączony tutaj nie ginie przy scalaniu", () => {
  const b = st([c("c1")]);
  assert.equal(merge(b, st([c("c1")], { mies: 1 }), st([c("c1"), c("c2")])).trips[0].mies, 1);
  assert.equal(merge(st([], { mies: 1 }), st([]), st([], { mies: 1 })).trips[0].mies, undefined);
});

test("„Oddane” kliknięte na dwóch telefonach bez sieci to jedna spłata", () => {
  const wyj = settle => ({ app: "paliwo", ppl: [{ id: "o", n: "Ola" }], trips: [{ id: "t", name: "A", cur: "EUR", at: 1, ppl: ["me", "o"],
    costs: [{ id: "c", w: "X", a: 20, cu: "EUR", dt: "2026-12-01", by: "me", sp: ["me", "o"], at: 1 }], settle }] });
  const s = id => ({ id, from: "o", to: "me", a: 10, at: 2 });
  const m = merge(wyj([]), wyj([s("s1")]), wyj([s("s2")]));
  assert.deepEqual(m.trips[0].settle.map(x => x.id), ["s2"]);
  /* dwie równe spłaty zapisane na jednym telefonie zostają */
  assert.equal(merge(wyj([]), wyj([s("s1"), s("s3")]), wyj([])).trips[0].settle.length, 2);
  /* wcześniejsza, już wspólna spłata nie jest dublem nowej */
  assert.equal(merge(wyj([s("s0")]), wyj([s("s0"), s("s1")]), wyj([s("s0")])).trips[0].settle.length, 2);
});

test("ta sama nowa osoba z dwóch telefonów to jedna osoba", () => {
  const stan = (pid, cid) => ({ app: "paliwo", ppl: pid ? [{ id: pid, n: "Kuba" }] : [], trips: [{ id: "t", name: "A", cur: "EUR", at: 1,
    ppl: pid ? ["me", pid] : ["me"], costs: cid ? [{ id: cid, w: "X", a: 4, cu: "EUR", dt: "2026-12-01", by: pid, sh: { me: 2, [pid]: 2 }, at: 1 }] : [], settle: [] }] });
  const m = merge(stan(), stan("k1", "c1"), stan("k2", "c2"));
  assert.deepEqual(m.ppl.map(p => p.id), ["k2"]);
  assert.deepEqual(m.trips[0].ppl.sort(), ["k2", "me"]);
  assert.ok(m.trips[0].costs.every(c => c.by === "k2" && c.sh.k2 === 2));
});

test("starszy plik: liczymy, co zniknie, a „dołóż” niczego nie kasuje", () => {
  const nowe = st([c("c1"), c("c2"), c("c3")], { settle: [{ id: "s1", from: "a", to: "me", a: 1, at: 1 }] }), stare = st([c("c1"), c("c4")]);
  assert.equal(zniknie(nowe.trips, stare.trips), 3);
  assert.equal(zniknie(nowe.trips, nowe.trips), 0);
  const d = doloz(nowe.trips, stare.trips);
  assert.equal(d[0].costs.map(x => x.id).sort().join(), "c1,c2,c3,c4");
  assert.equal(d[0].settle.length, 1);
});
