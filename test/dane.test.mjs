import test from "node:test"; import assert from "node:assert/strict";
import { daneTrasa, daneObszar, czytajKafel, klucze } from "../dane.js"; import { linia } from "../droga.js";
const K = { "45_9": [[45.5, 9.5, "Eni", "Gorgonzola", 1.7, 1.6, "2026-12-24", "IT"], [45.9, 9.1, "Daleko", "", 1.5, 0, "2026-12-24", "IT"]], "45_10": [[45.51, 10.2, "", "Brescia", 0, 1.61, "", "IT"]] };
globalThis.fetch = async u => { const k = String(u).match(/k(-?\d+_-?\d+)\.json/)[1]; return K[k] ? { ok: true, status: 200, json: async () => K[k] } : { ok: false, status: 404 }; };
test("stacje przy trasie z dwóch kafelków", async () => {
  const r = await daneTrasa(linia([[9.2, 45.5], [10.5, 45.5]], 101.5, 60));
  assert.deepEqual(r.map(s => s.n), ["Eni", "Brescia"]); assert.equal(r[0].ceny.p, 1.7); assert.ok(r[0].naKm > 20 && r[0].naKm < 27);
});
test("obszar, ujemne długości, śmieci", async () => {
  assert.equal((await daneObszar(45, 9, 45.6, 9.9)).length, 1); assert.deepEqual(await daneObszar(30, 0, 60, 20), []);
  assert.deepEqual(klucze(43.2, -1.5, 43.4, 0.1).map(String), ["43,-2", "43,-1", "43,0"]); assert.equal(czytajKafel([null, 3, ["x", 1]]).length, 0);
});
