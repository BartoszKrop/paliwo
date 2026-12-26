import test from "node:test";
import assert from "node:assert/strict";
const P = new Map();
globalThis.localStorage = { getItem: k => P.get(k) ?? null, setItem: (k, v) => P.set(k, v), removeItem: k => P.delete(k) };
const { czytajNK, stacjeNK, stacjeNKTrasa, zapiszKlucz } = await import("../nk.js");
const st = { brand: "Auchan", lat: 51.1, lng: 17, prices: { diesel: { price: 6.19, currency: "PLN", stale: false }, e5: { price: 5.99, currency: "PLN", stale: true } } };

test("Polska: cena w zł dla paliwa, stara cena odpada", () => {
  assert.deepEqual([czytajNK([st], "d", "PL")[0].cena, czytajNK([st], "p", "PL")[0].cena, czytajNK([st], "d", "PL")[0].cu], [6.19, null, "PLN"]);
  assert.deepEqual(czytajNK([{ name: "x" }, null], "d", "PL"), []);
});
test("Polska: klucz w nagłówku, nie w adresie; odrzucony nie jest ponawiany", async () => {
  let ile = 0, ost;
  const odp = (status, j) => (globalThis.fetch = async (u, o) => { ile++; ost = { u, o }; return { status, json: async () => j }; });
  zapiszKlucz("test-klucz");
  odp(200, { ok: true, data: { stations: [st] } });
  assert.equal((await stacjeNK(51.1, 17, "d", "PL")).l.length, 1);
  await stacjeNK(51.1, 17, "d", "PL");
  assert.equal(ile, 1);
  assert.equal(ost.o.headers.Authorization, "Bearer test-klucz");
  assert.ok(!ost.u.includes("test-klucz"));
  odp(401, { ok: false });
  await assert.rejects(stacjeNK(52, 21, "d", "PL"), /klucza/);
  await assert.rejects(stacjeNK(50, 19, "d", "PL"), /klucza/);
  assert.equal(ile, 2);
});
test("403: powód od nakordoni, klucz zostaje, inne kraje działają", async () => {
  let ile = 0;
  zapiszKlucz("trzeci-klucz");
  globalThis.fetch = async u => { ile++; return u.includes("lat=52") ? { status: 403, json: async () => ({ ok: false, error: { code: "market_not_allowed", message: "PL" } }) }
    : { status: 200, json: async () => ({ ok: true, data: { stations: [] } }) }; };
  await assert.rejects(stacjeNK(52, 21, "d", "PL"), /market_not_allowed: PL/);
  await assert.rejects(stacjeNK(52.5, 21, "d", "PL"), /market_not_allowed/);
  assert.equal(ile, 1);
  assert.deepEqual((await stacjeNK(47, 8, "d", "CH")).l, []);
});
test("waluta i paliwo wg kraju", () => {
  const e10 = { lat: 50, lng: 14, prices: { e10: { price: 36.9, currency: "CZK" } } };
  assert.equal(czytajNK([e10], "p", "CZ")[0].cena, 36.9);
  assert.equal(czytajNK([e10], "p", "DE")[0].cena, null);
});
test("trasa: kraj bez stacji to nie błąd", async () => {
  zapiszKlucz("inny-klucz");
  globalThis.fetch = async () => ({ status: 200, json: async () => ({ ok: true, data: { stations: [] } }) });
  const linia = { km: 30, pts: [[8, 47], [8.4, 47]], cum: [0, 30] };
  assert.deepEqual(await stacjeNKTrasa(linia, [{ kraj: "CH", od: 0, do: 30 }], "d", ["CH"]), { blad: false, l: [] });
});
