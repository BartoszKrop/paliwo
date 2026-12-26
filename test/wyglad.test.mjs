import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = ["app.css", "mapa.css"].map(f => readFileSync(new URL("../" + f, import.meta.url), "utf8")).join("\n");

test("--asfalt to tylko ciemne powierzchnie, tekst i kreski mają --tekst", () => {
  assert.match(css, /--tekst:#22282B/);
  assert.deepEqual(css.match(/(?<!-)color:var\(--asfalt\)|solid var\(--asfalt\)|inset 0 0 0 \d+px var\(--asfalt\)/g) || [], []);
});
