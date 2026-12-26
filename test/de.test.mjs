import test from "node:test";
import assert from "node:assert/strict";
const P = new Map();
globalThis.localStorage = { getItem: k => P.get(k) ?? null, setItem: (k, v) => P.set(k, v), removeItem: k => P.delete(k) };
const { czytajDE, stacjeDE, zapiszKlucz } = await import("../de.js");
const odp = j => (globalThis.fetch = async u => ((odp.url = u), { json: async () => j }));
const st = { brand: "JET", street: "Weg", houseNumber: "1", place: "LINDAU", lat: 47.55, lng: 9.69, price: 1.709, isOpen: true };

test("Niemcy: odczyt stacji, bez ceny gdy false", () => {
  const [a, b] = czytajDE([st, { ...st, price: false }, null]);
  assert.deepEqual([a.n, a.m, a.adres, a.cena, b.cena], ["JET", "Lindau", "Weg 1", 1.709, null]);
});
test("Niemcy: pamięć, przerwa minutowa i zły klucz", async () => {
  zapiszKlucz("test-klucz");
  odp({ ok: true, stations: [st] });
  assert.equal((await stacjeDE(47.55, 9.69, "d")).l.length, 1);
  assert.match(odp.url, /type=diesel&apikey=test-klucz$/);
  odp.url = "";
  await stacjeDE(47.56, 9.7, "d");
  assert.equal(odp.url, "");
  await assert.rejects(stacjeDE(52.5, 13.4, "d"), /raz na minutę/);
  zapiszKlucz("zly");
  odp({ ok: false, message: "apikey nicht bekannt" });
  await assert.rejects(stacjeDE(52.5, 13.4, "d"), /klucza/);
  odp.url = "";
  await assert.rejects(stacjeDE(52.5, 13.4, "d"), /klucza/);
  assert.equal(odp.url, "");
});
