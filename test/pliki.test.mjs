/* Praca offline: lista plików w sw.js ma wszystkie moduły osiągalne z app.js i nic, czego nie ma na dysku. */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FILES, moduly } from "./moduly.mjs";

test("każdy moduł osiągalny z app.js jest na liście w sw.js", () => {
  const brak = moduly().filter(f => !FILES.includes(f));
  assert.deepEqual(brak, []);
});
test("każdy plik z listy istnieje i jest na niej raz", () => {
  assert.deepEqual(FILES.filter(f => f !== "./" && !existsSync(new URL("../" + f, import.meta.url))), []);
  assert.equal(new Set(FILES).size, FILES.length);
});
test("na liście nie ma modułu, którego nic nie ładuje", () => {
  const uzyte = moduly();
  assert.deepEqual(FILES.filter(f => f.endsWith(".js") && !uzyte.includes(f)), []);
});
test("wersja na ekranie startowym zgadza się z sw.js", async () => {
  const { readFileSync } = await import("node:fs"), czytaj = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.equal(czytaj("ekrany/start.js").match(/WERSJA = (\d+)/)[1], czytaj("sw.js").match(/V = "paliwo-(\d+)"/)[1]);
});
