/* Licznik auta: co zostaje do przypisania. */
import test from "node:test";
import assert from "node:assert/strict";
import { doPrzypisania, zLicznikiem, przypisane, splaszcz } from "../auto.js";

test("pierwszy odczyt nic nie zostawia do przypisania", () => assert.equal(doPrzypisania(zLicznikiem(null, 12000)), 0));
test("nowe kilometry czekają, przypisywać można po kawałku", () => {
  let a = zLicznikiem(zLicznikiem(null, 12000), 12084);
  assert.equal(doPrzypisania(a), 84);
  a = przypisane(a, 50);
  assert.equal(doPrzypisania(a), 34);
  assert.equal(doPrzypisania(przypisane(a, 100)), 0);
});
test("poprawiony w dół licznik nie daje ujemnych kilometrów", () => {
  const a = zLicznikiem(zLicznikiem(null, 120000), 12000);
  assert.equal(doPrzypisania(a), 0);
  assert.equal(doPrzypisania(zLicznikiem(a, 12010)), 10);
});
test("dane z auta rozwijają się na ścieżki, puste pola zostają", () => assert.deepEqual(
  splaszcz({ a: { b: 1, c: null }, d: [{ e: false }], f: [] }), [["a.b", 1], ["a.c", null], ["d.1.e", "false"], ["f", "[]"]]));
