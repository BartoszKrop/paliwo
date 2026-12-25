import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { SLOWNIK_MAPA as S } from "../slownik-mapa.js";
const T = /\bt\(\s*("(?:[^"\\]|\\.)*")/g, W = /\bt\([^"()]*\? ("(?:[^"\\]|\\.)*") : ("(?:[^"\\]|\\.)*")/g, I = /\b(?:ile|forma)\([^"]*?("(?:[^"\\]|\\.)*")/g;
const teksty = new Set(), liczby = new Set();
for (const f of ["mapa.js", "droga.js", "dane.js", "miejsca.js"]) {
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(T)) teksty.add(JSON.parse(m[1]));
  for (const m of s.matchAll(W)) { teksty.add(JSON.parse(m[1])); teksty.add(JSON.parse(m[2])); }
  for (const m of s.matchAll(I)) liczby.add(JSON.parse(m[1]));
}
const pola = s => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
for (const j of ["en", "de"]) test("słownik mapy: " + j, () => {
  assert.ok(teksty.size > 80 && liczby.size === 2, `${teksty.size} ${liczby.size}`);
  assert.deepEqual([...teksty].filter(k => typeof S[j][k] !== "string" || !S[j][k]), []);
  assert.deepEqual([...liczby].filter(k => !(Array.isArray(S[j][k]) && S[j][k].length === 2)), []);
  for (const k of teksty) assert.equal(pola(S[j][k]), pola(k), k);
  assert.deepEqual(Object.keys(S[j]).filter(k => !teksty.has(k) && !liczby.has(k)), [], "nieużywane");
});
test("w kodzie mapy nie ma polskiego tekstu poza t()", () => {
  const s = fs.readFileSync("mapa.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(T, "").replace(W, "").replace(/\bile\([^)]*\)/g, "");
  assert.deepEqual(s.match(/.{0,30}[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ].{0,30}/g), null);
  /* i tekst bez polskich liter wpisany wprost w HTML */
  assert.deepEqual((s.match(/>[^<>{}$`"=;()]*[a-z]{3,}[^<>{}$`"=;()]*<\//g) || []), []);
});
