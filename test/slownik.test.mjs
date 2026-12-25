import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { SLOWNIK as S } from "../slownik.js";
import { SLOWNIK_MAPA as M } from "../slownik-mapa.js";
import { NAZWY } from "../znaki.js";
import { tlumacz, wykryj } from "../jezyk.js";
import { tekst } from "../paragon.js";
import { wMiesiacu } from "../calc.js";
/* każdy tekst z t() („_” w tych plikach) i ile() ma oba tłumaczenia */
const T = /(?<![\w$.])(?:_|t)\(\s*("(?:[^"\\]|\\.)*")|\.t\(\s*("(?:[^"\\]|\\.)*")/g, I = /\b(?:ile|liczba)\([^"]*?("(?:[^"\\]|\\.)*")(?:, "[^"]*"){2}\)/g;
const teksty = new Set(NAZWY), liczby = new Set(), reszta = [];
for (const f of ["app.js", "ui.js", "paragon.js", "stacje.js", "mountained.js", "cloud.js", "jezyk.js"]) {
  const s = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of s.matchAll(T)) teksty.add(JSON.parse(m[1] || m[2]));
  for (const m of s.matchAll(I)) liczby.add(JSON.parse(m[1]));
  for (const m of s.replace(T, "").replace(I, "").matchAll(/.{0,30}[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ].{0,30}/g)) reszta.push(f + ": " + m[0]);
}
const pola = s => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
for (const j of ["en", "de"]) test("słownik aplikacji: " + j, () => {
  assert.ok(teksty.size > 250 && liczby.size === 3, `${teksty.size} ${liczby.size}`);
  assert.deepEqual([...teksty].filter(k => typeof S[j][k] !== "string" || !S[j][k]), []);
  assert.deepEqual([...liczby].filter(k => !(Array.isArray(S[j][k]) && S[j][k].length === 2)), []);
  for (const k of teksty) assert.equal(pola(S[j][k]), pola(k), k);
  /* trafiają do atrybutów HTML */
  for (const k of teksty) assert.doesNotMatch(S[j][k], /["<>&]/, k);
  assert.deepEqual(Object.keys(S[j]).filter(k => !teksty.has(k) && !liczby.has(k)), [], "nieużywane");
  /* ten sam klucz w obu słownikach znaczy to samo */
  assert.deepEqual(Object.keys(S[j]).filter(k => M[j][k] && JSON.stringify(M[j][k]) !== JSON.stringify(S[j][k])), [], "różne od mapy");
  /* nazwa z pola wraca do jednej zapisanej nazwy */
  assert.equal(new Set(NAZWY.map(n => tlumacz(j).t(n).toLowerCase())).size, NAZWY.length);
});
test("w kodzie nie ma polskiego tekstu poza t()", () => {
  const wolno = /KRAJE|Czechy|Słowenia|"zł"|"Moje położenie"|aąćęłńóśźż|Węgry/;
  assert.deepEqual(reszta.filter(x => !wolno.test(x)), []);
});
test("język telefonu", () => {
  assert.equal(wykryj(null, ["fr-FR", "de-CH", "en"]), "de");
  assert.equal(wykryj(null, ["fr-FR"]), "en");
  assert.equal(wykryj("pl", ["de"]), "pl");
});
test("rozliczenie w innym języku niż aplikacja", () => {
  const t = { name: "Vaduz", mies: 1, cur: "EUR", ppl: ["me", "o"], settle: [], costs: [
    { w: "Feldkirch", a: 6.29, cu: "EUR", dt: "2027-01-12", by: "me", sp: ["me", "o"], at: 1, fu: { km: 48, l: 7.2, p: 1.82, r: 1 } },
    { w: "Zakupy", a: 1020.5, cu: "EUR", dt: "2027-01-13", by: "me", sp: ["me", "o"], at: 2 }] };
  const f = j => tekst(wMiesiacu(t, "2027-01"), p => (p === "me" ? tlumacz(j).t("ja") : "Ola"), undefined, j).replace(/\u00a0/g, " ");
  const de = f("de"), en = f("en");
  for (const s of ["Jänner 2027", "bezahlt von mir", "im Auto: ich, Ola", "Einkauf", "1 Fahrt, 48 km", "7,2 l/100 km", "Wer wem zahlt für Jänner 2027:\nOla → ich: "]) assert.ok(de.includes(s), s + "\n" + de);
  for (const s of ["January 2027", "paid by me", "Shopping: 1,020.50 €", "1.82 €", "Who owes whom for January 2027:"]) assert.ok(en.includes(s), s + "\n" + en);
  assert.doesNotMatch(de + en, /[ąćęłńśźż]|undefined|\{/);
});
