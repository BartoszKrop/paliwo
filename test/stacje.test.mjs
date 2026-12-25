import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { czytajStacje, KRAJE } from "../stacje.js";
test("stacje: najtańsze pierwsze, bez ceny na końcu, śmieci odpadają", () => {
  const s = (o, p) => ({ name: "JET", location: { city: "FELDKIRCH", address: "x", latitude: 47, longitude: 9 }, distance: 1, open: true, prices: p ? [{ amount: p }] : [], ...o });
  const l = czytajStacje([s({ distance: 2 }), s({}, 1.7), s({ distance: 3 }, 1.6), s({ location: null }, 1), s({}, 99)]);
  assert.deepEqual(l.map(x => x.cena), [1.6, 1.7, null, null]);
  assert.equal(l[0].m, "Feldkirch");
  assert.deepEqual(czytajStacje(null), []);
});
test("ceny.json ma Austrię, Niemcy, Czechy i Polskę", () => {
  const k = JSON.parse(fs.readFileSync("ceny.json")).kraje;
  for (const x of ["AT", "DE", "CZ", "PL"]) assert.ok(k[x].p > 0.5 && k[x].d > 0.5 && KRAJE[x]);
});
