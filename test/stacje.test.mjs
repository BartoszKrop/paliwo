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
import { wybierz, czytajMiejsca } from "../stacje.js";
const SR = { AT: { p: 1.635, d: 1.91 }, DE: { p: 1.925, d: 2.08 }, LI: { p: 1.78, d: 2.13, cu: "CHF" }, CH: { p: 1.754, d: 2.129, cu: "CHF" } };
const L = [{ n: "Diskont", m: "Rankweil", km: 4.1, cena: 1.617 }, { n: "BP", km: 0.7, cena: null }, { n: "Shell", m: "Feldkirch", km: 1.5, cena: 1.619 }];
test("cena: stacja najbliżej celu, bo w Liechtensteinie drożej", () => {
  const w = wybierz(L, SR, { kraj: "AT" }, "p", 1.0812);
  assert.equal(w.skad, "Shell, Feldkirch"); assert.equal(w.cu, "EUR");
  assert.equal(w.inne.find(x => x.kraj === "LI").eur.toFixed(3), "1.925");
});
test("cena: Liechtenstein, gdy taniej; bez kursu nie udaje porównania", () => {
  const tanio = { ...SR, LI: { p: 1.4, d: 1, cu: "CHF" } }, w = wybierz(L, tanio, { kraj: "AT" }, "p", 1.08);
  assert.deepEqual([w.kraj, w.cu, w.cena], ["LI", "CHF", 1.4]);
  assert.equal(wybierz(L, tanio, { kraj: "AT" }, "p", null).skad, "Shell, Feldkirch");
});
test("cena: cel daleko od Austrii bierze średnią kraju albo tańszy start", () => {
  assert.equal(wybierz([], { DE: { p: 1.7 }, LI: SR.LI }, { kraj: "DE" }, "p", 1.08).kraj, "DE");
  assert.equal(wybierz([], SR, { kraj: "CH" }, "p", 1.08).kraj, "CH");
  assert.equal(wybierz(null, null, { kraj: "AT" }, "p", 1.08), null);
});
test("miejsca: miejscowości i sklepy bez powtórek, śmieci odpadają", () => {
  const m = czytajMiejsca({ results: [{ name: "Feldkirch", country_code: "AT", admin1: "Vorarlberg", latitude: 47.23, longitude: 9.6 }] }, { features: [
    { geometry: { coordinates: [9.6, 47.23] }, properties: { name: "Feldkirch", countrycode: "AT" } },
    { geometry: { coordinates: [9.61, 47.25] }, properties: { name: "Interspar", street: "St. Leonhards-Platz", housenumber: "4", city: "Feldkirch", countrycode: "AT" } }, null] });
  assert.deepEqual(m.map(x => x.n), ["Feldkirch", "Interspar"]);
  assert.equal(m[1].region, "St. Leonhards-Platz 4, Feldkirch");
  assert.deepEqual(czytajMiejsca(null, null), []);
});
import { dolozWlasne } from "../stacje.js";
test("własna cena z pylonu: zastępuje średnią kraju, wygrywa tylko gdy taniej", () => {
  const w = wybierz(L, SR, { kraj: "AT" }, "p", 1.08), cel = { lat: 47.2372, lng: 9.598 }, st = { lat: 47.141, lng: 9.5209 }, x = c => [{ n: "BP", m: "Vaduz", kraj: "LI", lat: 47.14, lng: 9.52, cena: c, cu: "CHF", at: 1 }];
  let r = dolozWlasne(w, x(1.7), cel, st, 1.08); assert.equal(r.typ, "stacja"); assert.ok(!r.inne.some(i => i.kraj === "LI" && i.typ === "kraj") && r.inne.some(i => i.typ === "moja"));
  assert.equal(dolozWlasne(w, x(1.4), cel, st, 1.08).typ, "moja"); assert.equal(dolozWlasne(w, x(1.4), { lat: 50, lng: 14 }, null, 1.08).typ, "stacja");
});

test("dokładne szukanie: Mediolan, nie Teksas; dublety i śmieci odpadają", async () => {
  const { czytajNom, czytajMiejsca } = await import("../stacje.js");
  const j = [{ lat: "45.464", lon: "9.189", name: "Mediolan", display_name: "Mediolan, Włochy", address: { city: "Mediolan", region: "Lombardia", country_code: "it" } }, { lat: "45.45", lon: "9.11", name: "Mediolan", address: { country_code: "it" } }, { lat: "30.71", lon: "-96.86", name: "Milano", address: { country_code: "us" } }, {}];
  assert.deepEqual(czytajNom(j), [{ n: "Mediolan", kraj: "IT", region: "Lombardia", lat: 45.464, lng: 9.189 }]); assert.deepEqual(czytajNom(null), []);
  assert.equal(czytajMiejsca({ results: [{ name: "Milano", country_code: "US", latitude: 30.7, longitude: -96.8 }] }).length, 0);
});
