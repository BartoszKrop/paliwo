/* Licznik auta: co zostaje do przypisania. */
import test from "node:test";
import assert from "node:assert/strict";
import { doPrzypisania, zLicznikiem, przypisane, oddane, splaszcz, stanAuta } from "../auto.js";

test("pierwszy odczyt nic nie zostawia do przypisania", () => assert.equal(doPrzypisania(zLicznikiem(null, 12000)), 0));
test("nowe kilometry czekają, przypisywać można po kawałku", () => {
  let a = zLicznikiem(zLicznikiem(null, 12000), 12084);
  assert.equal(doPrzypisania(a), 84);
  a = przypisane(a, 50);
  assert.equal(doPrzypisania(a), 34);
  assert.equal(doPrzypisania(przypisane(a, 100)), 0);
});
test("usunięty przejazd oddaje tyle, ile wziął", () => {
  let a = przypisane(przypisane(zLicznikiem(zLicznikiem(null, 100), 150), 30, "x"), 90, "y");
  assert.deepEqual([doPrzypisania(a), a.wpisy], [0, { x: 30, y: 20 }]);
  a = oddane(a, "y");
  assert.deepEqual([doPrzypisania(a), a.wpisy, oddane(a, "y")], [20, { x: 30 }, a]);
});
test("poprawiony w dół licznik nie daje ujemnych kilometrów", () => {
  const a = zLicznikiem(zLicznikiem(null, 120000), 12000);
  assert.equal(doPrzypisania(a), 0);
  assert.equal(doPrzypisania(zLicznikiem(a, 12010)), 10);
});
test("dane z auta rozwijają się na ścieżki, puste pola zostają", () => assert.deepEqual(
  splaszcz({ a: { b: 1, c: null }, d: [{ e: false }], f: [] }), [["a.b", 1], ["a.c", null], ["d.1.e", "false"], ["f", "[]"]]));
test("stan auta: zamknięte, otwarte, puste pola", () => {
  const zam = { status: { doors: [{ left: "locked", right: "locked" }, { left: "locked", right: "locked" }], hood: "closed", trunk: "closed" } };
  assert.equal(stanAuta(zam).zamkniete, true);
  const otw = stanAuta({ status: { ...zam.status, trunk: "open" } });
  assert.deepEqual([otw.zamkniete, otw.otwarte], [false, ["bagaznik"]]);
  assert.equal(stanAuta({ status: { doors: [{ left: "unlocked", right: "locked" }] } }).odblokowane, true);
  const pusto = stanAuta({ status: { brak: "4045" }, locations: { brak: "4045" } });
  assert.deepEqual([pusto.zamkniete, pusto.miejsce, pusto.zasieg, pusto.paliwo], [false, null, null, null]);
});
