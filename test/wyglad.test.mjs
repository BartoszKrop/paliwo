import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = ["app.css", "mapa.css"].map(f => readFileSync(new URL("../" + f, import.meta.url), "utf8")).join("\n");

test("--asfalt to tylko ciemne powierzchnie, tekst i kreski mają --tekst", () => {
  assert.match(css, /--tekst:#22282B/);
  assert.deepEqual(css.match(/(?<!-)color:var\(--asfalt\)|solid var\(--asfalt\)|inset 0 0 0 \d+px var\(--asfalt\)/g) || [], []);
});

test("ramka przycisku dodawania ma kontrast co najmniej 3 : 1", () => {
  const kolor = css.match(/\n\.chip\{[^}]*inset 0 0 0 2px var\(--(\w+)\)/)[1], hex = css.match(new RegExp(`--${kolor}:(#\\w{6})`))[1];
  const L = h => [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const k = (L("#E6EAEB") + 0.05) / (L(hex) + 0.05);
  assert.ok(k >= 3, `${kolor}: ${k.toFixed(2)}`);
});

test("słupek z datą rośnie z tekstem telefonu", () => {
  assert.doesNotMatch(css.match(/\n\.slupek[^\n]*\n\.slupek i[^\n]*\n\.slupek b[^\n]*/)[0], /(width|height|font-size|rows):\s*\d+px/);
});
