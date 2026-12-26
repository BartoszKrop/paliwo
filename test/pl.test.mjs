import test from "node:test";
import assert from "node:assert/strict";
const P = new Map();
globalThis.localStorage = { getItem: k => P.get(k) ?? null, setItem: (k, v) => P.set(k, v), removeItem: k => P.delete(k) };
const { czytajPL, stacjePL, zapiszKlucz } = await import("../pl.js");
const st = { brand: "Auchan", lat: 51.1, lng: 17, prices: { diesel: { price: 6.19, currency: "PLN", stale: false }, e5: { price: 5.99, currency: "PLN", stale: true } } };

test("Polska: cena w zł dla paliwa, stara cena odpada", () => {
  assert.deepEqual([czytajPL([st], "d")[0].cena, czytajPL([st], "p")[0].cena, czytajPL([st], "d")[0].cu], [6.19, null, "PLN"]);
  assert.deepEqual(czytajPL([{ name: "x" }, null], "d"), []);
});
test("Polska: klucz w nagłówku, nie w adresie; odrzucony nie jest ponawiany", async () => {
  let ile = 0, ost;
  const odp = (status, j) => (globalThis.fetch = async (u, o) => { ile++; ost = { u, o }; return { status, json: async () => j }; });
  zapiszKlucz("test-klucz");
  odp(200, { ok: true, data: { stations: [st] } });
  assert.equal((await stacjePL(51.1, 17, "d")).l.length, 1);
  await stacjePL(51.1, 17, "d");
  assert.equal(ile, 1);
  assert.equal(ost.o.headers.Authorization, "Bearer test-klucz");
  assert.ok(!ost.u.includes("test-klucz"));
  odp(401, { ok: false });
  await assert.rejects(stacjePL(52, 21, "d"), /klucza/);
  await assert.rejects(stacjePL(50, 19, "d"), /klucza/);
  assert.equal(ile, 2);
});
