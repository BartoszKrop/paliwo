import test from "node:test";
import assert from "node:assert/strict";
import { tekst, paragon } from "../paragon.js";
import { KAT, IK, znak } from "../znaki.js";

const N = { me: "ja", o: "Ola", k: "Kuba", z: "Zosia" }, nm = p => N[p],
  T = (x = {}) => ({
    name: "Zillertal", cur: "PLN", ppl: ["me", "o", "k"], settle: [],
    costs: [
      { w: "Winieta", a: 40, cu: "CHF", fr: 4.5, dt: "2027-02-13", by: "o", sp: ["me", "o", "k"] },
      { w: "Paliwo", a: 300.5, cu: "PLN", dt: "2027-02-12", by: "me", sp: ["me", "k"] }
    ], ...x
  }),
  bezNbsp = s => s.replace(/\u00a0/g, " ");

test("tekst całego wyjazdu: kolejność dat, waluta obca, przelewy", () => {
  const s = bezNbsp(tekst(T(), nm));
  assert.equal(s, `Zillertal

Wydatki:
• 12 lut, Paliwo: 300,50 zł (płacę ja; udział: ja, Kuba)
• 13 lut, Winieta: 40 CHF = 180 zł (płaci Ola)
Razem: 480,50 zł

Kto komu oddaje:
Kuba → Ola: 120 zł
Kuba → ja: 90,25 zł`);
});

test("tekst dla osoby: udziały, zapłacone, oddane, tylko jej przelewy", () => {
  const s = bezNbsp(tekst(T({ settle: [{ from: "k", to: "me", a: 50, at: 1 }] }), nm, "k"));
  assert.match(s, /^Zillertal\nRozliczenie: Kuba\n/);
  assert.match(s, /Paliwo: 150,25 zł \(z 300,50 zł, płacę ja\)/);
  assert.match(s, /Winieta: 60 zł \(z 40 CHF = 180 zł, płaci Ola\)/);
  assert.match(s, /Razem: 210,25 zł/);
  assert.match(s, /Już oddane: 50 zł/);
  assert.match(s, /Kuba → Ola: 120 zł\nKuba → ja: 40,25 zł$/);
  const o = bezNbsp(tekst(T(), nm, "o"));
  assert.match(o, /Zapłacone za wyjazd: 180 zł/);
  assert.match(o, /Do oddania:\nKuba → Ola: 120 zł$/);
  assert.doesNotMatch(o, /Paliwo/);
  assert.match(tekst(T(), nm, "me"), /\nMoje rozliczenie\n/);
});

test("rozliczone, bez kursu i pusty wyjazd", () => {
  const koniec = T({ settle: [{ from: "k", to: "o", a: 120 }, { from: "k", to: "me", a: 90.25 }] });
  assert.match(tekst(koniec, nm), /Wszyscy rozliczeni$/);
  assert.match(tekst(koniec, nm, "k"), /Wszystko rozliczone$/);
  const bez = T({ costs: [{ w: "Parking", a: 20, cu: "EUR", dt: "2027-02-12", by: "me", sp: ["me", "o"] }] });
  const s = bezNbsp(tekst(bez, nm));
  assert.match(s, /Bez kursu, nie wliczone:\n• 12 lut, Parking: 20 € \(płacę ja\)$/);
  assert.doesNotMatch(s, /rozliczeni|Razem/);
  assert.equal(tekst(T({ costs: [] }), nm), "Zillertal\n\nBrak wydatków");
});

test("nierówny podział i nowe wiersze w nazwie", () => {
  const s = tekst(T({ costs: [{ w: "Obiad\n\nx", a: 90, cu: "PLN", dt: "2027-02-12", by: "me", sh: { me: 1, o: 1, k: 2 } }] }), nm);
  assert.match(s, /Obiad x: 90\u00a0zł \(płacę ja; nierówny podział\)/);
  assert.match(s, /Kuba → ja: 45/);
});

test("paragon wczytuje się bez DOM", () => assert.equal(typeof paragon, "function"));

test("znak: osiem kategorii w ustalonej kolejności, każda inna", () => {
  assert.deepEqual(KAT.map(k => k.n), ["Paliwo", "Winieta", "Autostrada", "Parking", "Jedzenie", "Nocleg", "Karnet", "Zakupy"]);
  assert.equal(new Set([...KAT.map(k => znak(k.n)), znak("Prezent")]).size, 9);
});

test("znak: słowa z życia", () => {
  const ma = { Paliwo: ["Tankowanie Orlen", "benzyna", "DIESEL", "ładowanie auta"], Winieta: ["e-winieta AT", "Winieta na autostradę"], Autostrada: ["bramki", "Opłata za autostradę", "maut Brenner"],
    Parking: ["parking przy hotelu", "Garaż"], Jedzenie: ["obiad", "Kolacja w hotelu", "Śniadanie", "kawa", "bar"], Nocleg: ["Hotel Post", "Airbnb", "pokój"], Karnet: ["skipass", "Wyciąg", "narty"], Zakupy: ["sklep", "Żabka", "zakupy na stacji"] };
  for (const [k, l] of Object.entries(ma)) for (const s of l) assert.equal(znak(s), znak(k), s);
  for (const s of ["", null, undefined, "Prezent", "barierka", "constructor", "__proto__"]) assert.equal(znak(s), znak("coś innego"), String(s));
});

test("znak i ikony: poprawne SVG, wroga nazwa nie trafia do kodu", () => {
  for (const z of ['"><img src=x onerror=alert(1)>', "paliwo<script>alert(1)</script>", "</svg>hotel"]) {
    const s = znak(z);
    assert.match(s, /^<svg viewBox="0 0 40 40" aria-hidden="true">.*<\/svg>$/s);
    assert.doesNotMatch(s, /script|onerror|img|alert|hotel/);
  }
  assert.deepEqual(Object.keys(IK), ["wstecz", "edytuj", "wyslij", "zamknij", "dane", "strzalka"]);
  for (const s of Object.values(IK)) assert.match(s, /^<svg viewBox="0 0 24 24" aria-hidden="true">.*currentColor.*<\/svg>$/);
});
