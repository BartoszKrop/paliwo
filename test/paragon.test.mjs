import test from "node:test";
import assert from "node:assert/strict";
import { tekst, paragon } from "../paragon.js";
import { wMiesiacu } from "../calc.js";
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
  assert.match(s, /Paliwo: 150,25 zł \(z 300,50 zł; płacę ja\)/);
  assert.match(s, /Winieta: 60 zł \(z 40 CHF = 180 zł; płaci Ola\)/);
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

/* pobyt: luty z trzema przejazdami i zakupami, marzec z jednym */
const J = (w, dt, km, sp, x = {}) => ({ w, dt, a: Math.round(km * 7.2 * 1.82) / 100, cu: "EUR", by: "me", sp, fu: { km, l: 7.2, p: 1.82, r: 1 }, ...x }),
  P = (x = {}) => ({
    name: "Liechtenstein", cur: "EUR", mies: 1, ppl: ["me", "o", "k", "z"], settle: [],
    costs: [J("Feldkirch", "2027-02-03", 48, ["me", "o", "k"]), J("Dornbirn", "2027-02-10", 100, ["me", "o"]), J("Lidl", "2027-02-20", 30, ["me"]), J("Bregencja", "2027-03-02", 90, ["me", "o"])], ...x
  });

test("miesiąc pobytu: nazwa miesiąca, trasa, zawsze imiona jadących", () => {
  assert.equal(bezNbsp(tekst(wMiesiacu(P(), "2027-02"), nm)), `Liechtenstein
Luty 2027

Wydatki (płacę ja):
• 3 lut, Feldkirch: 6,29 € (48 km × 7,2 l/100 km × 1,82 €; jadą: ja, Ola, Kuba)
• 10 lut, Dornbirn: 13,10 € (100 km × 7,2 l/100 km × 1,82 €; jadą: ja, Ola)
• 20 lut, Lidl: 3,93 € (30 km × 7,2 l/100 km × 1,82 €; jadę ja)
Razem: 23,32 € (3 przejazdy, 178 km)

Kto komu oddaje za luty 2027:
Ola → ja: 8,65 €
Kuba → ja: 2,09 €`);
});

test("miesiąc dla pasażera: jego przejazdy, kilometry, jedna kwota", () => {
  const t = P();
  t.costs.push({ w: "Kawa", a: 5, cu: "EUR", dt: "2027-02-10", by: "me", sp: ["me", "o"] });
  assert.equal(bezNbsp(tekst(wMiesiacu(t, "2027-02"), nm, "o")), `Liechtenstein
Luty 2027
Rozliczenie: Ola

Przejazdy (płacę ja):
• 3 lut, Feldkirch: 2,10 € (48 km × 7,2 l/100 km × 1,82 € = 6,29 €; jadą: ja, Ola, Kuba)
• 10 lut, Dornbirn: 6,55 € (100 km × 7,2 l/100 km × 1,82 € = 13,10 €; jadą: ja, Ola)

Inne wydatki (płacę ja):
• 10 lut, Kawa: 2,50 € (z 5 €; udział: ja, Ola)

Razem: 11,15 € (2 przejazdy, 148 km)

Do oddania za luty 2027:
Ola → ja: 11,15 €`);
});

test("miesiąc rozliczony, choć następny jeszcze nie", () => {
  const t = P({ settle: [{ from: "o", to: "me", a: 8.65, at: Date.UTC(2027, 2, 4), m: "2027-02" }, { from: "k", to: "me", a: 2.09, at: Date.UTC(2027, 2, 4), m: "2027-02" }] });
  assert.match(tekst(wMiesiacu(t, "2027-02"), nm), /Wszyscy rozliczeni$/);
  assert.match(tekst(wMiesiacu(t, "2027-02"), nm, "o"), /Już oddane: 8,65\u00a0€\n\nWszystko rozliczone$/);
  assert.match(tekst(wMiesiacu(t, "2027-03"), nm, "o"), /za marzec 2027:\nOla → ja: 5,89\u00a0€$/);
});

test("pobyt: długi wprost, dwóch kierowców, kwota zmieniona ręcznie", () => {
  const t = P({ costs: [J("Feldkirch", "2027-02-03", 48, ["me", "o"], { a: 8 }), J("Chur", "2027-02-04", 50, ["o", "k"], { by: "o", a: 6.55 })] }),
    s = bezNbsp(tekst(wMiesiacu(t, "2027-02"), nm));
  assert.match(s, /Feldkirch: 8 € \(48 km; płacę ja; jadą: ja, Ola\)/);
  assert.match(s, /Chur: 6,55 € \(50 km × .*; płaci Ola; jadą: Ola, Kuba\)/);
  assert.match(s, /Ola → ja: 4 €\nKuba → Ola: 3,27 €$/);
  assert.match(bezNbsp(tekst(wMiesiacu(t, "2027-02"), nm, "o")), /Feldkirch: 4 € \(48 km, razem 8 €; płacę ja/);
});

test("zwykły wyjazd: paliwo z trasy", () => {
  const s = bezNbsp(tekst(T({ costs: [J("Paliwo", "2027-02-12", 1000, ["me", "o", "k"], { cu: "PLN", fr: undefined })] }), nm));
  assert.match(s, /Paliwo: 131,04 zł \(1000 km × 7,2 l\/100 km × 1,82 zł; płacę ja\)/);
});

test("paragon wczytuje się bez DOM", () => assert.equal(typeof paragon, "function"));

test("znak: osiem kategorii w ustalonej kolejności, każda inna", () => {
  assert.deepEqual(KAT.map(k => k.n), ["Paliwo", "Winieta", "Autostrada", "Parking", "Jedzenie", "Nocleg", "Karnet", "Zakupy"]);
  assert.equal(new Set([...KAT.map(k => znak(k.n)), znak("Prezent")]).size, 9);
});

test("znak: przejazd to auto, poza listą kategorii", () => {
  const a = znak("Przejazd");
  for (const s of ["trasa do Feldkirch", "Dojazd na narty", "Podwózka"]) assert.equal(znak(s), a, s);
  for (const s of [...KAT.map(k => k.n), "Prezent"]) assert.notEqual(znak(s), a, s);
  assert.equal(znak("Przejazd autostradą"), znak("Autostrada"));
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
  assert.deepEqual(Object.keys(IK), ["wstecz", "edytuj", "wyslij", "zamknij", "dane", "plus", "idz", "strzalka", "auto", "wozek", "dystrybutor", "gory", "jezyk", "tutaj"]);
  for (const s of Object.values(IK)) assert.match(s, /^<svg viewBox="0 0 24 24" aria-hidden="true">.*currentColor.*<\/svg>$/);
});
