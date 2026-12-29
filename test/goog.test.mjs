/* Ceny z Google: odczyt, dopasowanie stacji i miesięczny limit. Oraz ocena marka razy położenie. */
import test from "node:test"; import assert from "node:assert/strict";
const P = new Map();
globalThis.localStorage = { getItem: k => P.get(k) ?? null, setItem: (k, v) => P.set(k, v), removeItem: k => P.delete(k) };
const { czytajG, pobierzG, cenaG, pytanaG, linkG, surowaG, zapiszKlucz, zuzyte, LIMIT } = await import("../goog.js");
const { mnoznik, poziom, bardzoDrogo, opcjeTankowania } = await import("../marki.js");
const teraz = new Date().toISOString(), cena = (type, units, nanos, currencyCode = "EUR", updateTime = teraz) => ({ type, price: { units, nanos, currencyCode }, updateTime });
const st = (key, lat = 48) => ({ key, n: "JET", lat, lng: 11 });
let szukan, cen, odp;
globalThis.fetch = async (u, o) => {
  if (u.endsWith(":searchText")) { szukan++; assert.equal(o.headers["X-Goog-FieldMask"], "places.id"); return { ok: true, status: 200, json: async () => ({ places: [{ id: "ab" }] }) }; }
  cen++; return odp;
};
const dobra = { ok: true, status: 200, json: async () => ({ location: { latitude: 48, longitude: 11 }, googleMapsUri: "https://maps.google.com/?cid=1", fuelOptions: { fuelPrices: [cena("SP95", "1", 789e6), cena("DIESEL", "1", 699e6)] } }) };
const M = new Intl.DateTimeFormat("sv", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit" }).format(new Date()), ustaw = n => P.set("paliwo.goog.ile", JSON.stringify({ m: M, n }));
const od_nowa = () => { P.clear(); ustaw(0); zapiszKlucz("k"); szukan = cen = 0; odp = dobra; };

test("odczyt: paliwo, waluta, stara i dziwna cena odpada", () => {
  const j = (...l) => czytajG({ fuelOptions: { fuelPrices: l } }).ceny;
  assert.equal(j(cena("SP95_E10", "1", 709e6), cena("SP95", "1", 769e6)).p.cena, 1.769);
  assert.equal(j(cena("DIESEL", "1", 85e7, "CHF")).d.cu, "CHF");
  assert.deepEqual(j(cena("DIESEL", "9", 0), cena("SP95", "1", 5e8, "EUR", "2020-01-01T00:00:00Z")), {});
  assert.deepEqual(czytajG(null).ceny, {}); assert.equal(czytajG({ googleMapsUri: "javascript:alert(1)" }).url, "");
});
test("cena stacji: jedno płatne sprawdzenie, drugi raz z pamięci", async () => {
  od_nowa();
  assert.equal(await pobierzG([st("a"), st("a")]), ""); assert.equal(await pobierzG([st("a")]), "");
  assert.deepEqual([szukan, cen, zuzyte(), cenaG("a", "p").cena, cenaG("a", "d").cena, linkG("a")], [1, 1, 1, 1.789, 1.699, "https://maps.google.com/?cid=1"]);
});
test("próba widzi, co Google przysłał, także gdy cena odpada", async () => {
  assert.deepEqual(czytajG({ fuelOptions: { fuelPrices: [cena("SP95", "1", 7e8, "EUR", "2020-01-01T00:00:00Z")] } }).surowe, ["SP95 EUR 2020-01-01"]);
  od_nowa(); await pobierzG([st("a")]); assert.deepEqual([surowaG("a").znaleziona, surowaG("a").surowe.length], [true, 2]);
});
test("inne miejsce niż stacja: bez ceny", async () => {
  od_nowa(); await pobierzG([st("daleko", 48.1)]); assert.deepEqual([cenaG("daleko", "p"), pytanaG("daleko")], [null, true]);
});
test("limit: gdy całość by go przekroczyła, nie idzie żadne pytanie", async () => {
  od_nowa(); ustaw(LIMIT - 1);
  assert.match(await pobierzG([st("b"), st("c")]), /limit 1000/); assert.deepEqual([szukan, cen, zuzyte()], [0, 0, 999]);
  assert.equal(await pobierzG([st("b")]), ""); assert.equal(zuzyte(), LIMIT);
  assert.match(await pobierzG([st("c")]), /limit/); assert.equal(cen, 1);
  P.set("paliwo.goog.ile", JSON.stringify({ m: "2020-01", n: LIMIT })); assert.equal(zuzyte(), 0);
});
test("dwa pytania naraz nie przekraczają limitu", async () => {
  od_nowa(); ustaw(LIMIT - 3);
  const w = await Promise.all([pobierzG([st("x1"), st("x2")]), pobierzG([st("y1"), st("y2")])]);
  assert.equal(w[0], ""); assert.match(w[1], /limit/); assert.equal(zuzyte(), LIMIT - 1);
});
test("odmowa Google kończy pytania i pokazuje powód; bez klucza cisza", async () => {
  od_nowa(); odp = { ok: false, status: 429, json: async () => ({ error: { message: "Quota exceeded" } }) };
  assert.match(await pobierzG(Array.from({ length: 30 }, (_, i) => st("q" + i))), /Quota exceeded/); assert.ok(cen <= 5, "" + cen); assert.equal(pytanaG("q0"), false);
  zapiszKlucz(""); assert.equal(await pobierzG([st("z")]), "");
});
test("marka razy położenie", () => {
  const s = (n, mop) => ({ kraj: "DE", n, mop }), l = [s("JET"), s("Freddy"), s("Shell"), s("JET", true), s("Freddy", true), s("Shell", true)], m = l.map(mnoznik);
  assert.deepEqual(m, [...m].sort((a, b) => a - b)); assert.equal(new Set(m).size, 6);
  assert.deepEqual(l.map(poziom), [-1, 0, 1, 1, 1, 1]); assert.deepEqual(l.map(bardzoDrogo), [false, false, false, false, true, true]);
  const o = l.map((x, i) => ({ ...x, key: "" + i, naKm: 50, objazd: x.mop ? 0 : 5, poz: poziom(x), mn: mnoznik(x) })).reverse();
  assert.deepEqual(opcjeTankowania(o, { km: 50, max: 90, litry: 35, l100: 6 }).map(x => x.key), ["0", "1", "2", "3", "4", "5"]);
});
