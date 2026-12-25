/* Pomocnik testów: moduly() = wszystkie moduły aplikacji osiągalne importami od app.js (także import()), FILES = lista z sw.js. */
import { readFileSync } from "node:fs";
import { posix } from "node:path";
export const tresc = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const IMPORT = /(?:^|[\s;])(?:import|export)\s[^"'`;]*?from\s*["'](\.[^"']+)["']|(?:^|[\s;])import\s*["'](\.[^"']+)["']|\bimport\(\s*["'](\.[^"']+)["']\s*\)/g;
export function moduly(start = "app.js") {
  const znane = new Set(), kolejka = [start];
  while (kolejka.length) {
    const f = kolejka.pop();
    if (znane.has(f)) continue;
    znane.add(f);
    for (const m of tresc(f).matchAll(IMPORT)) kolejka.push(posix.join(posix.dirname(f), m[1] || m[2] || m[3]));
  }
  return [...znane].sort();
}
const sw = tresc("sw.js");
export const FILES = new Function("return " + /const FILES = (\[[\s\S]*?\n\]);/.exec(sw)[1])();
/* który słownik obsługuje który moduł: slownik-mapa.js katalog mapa/ i jego dane, slownik.js całą resztę (znaki.js ma listę NAZWY sprawdzaną osobno) */
export const DO_MAPY = moduly().filter(f => f.startsWith("mapa/") || ["droga.js", "dane.js", "miejsca.js", "marki.js", "link.js"].includes(f));
export const DO_APLIKACJI = moduly().filter(f => !DO_MAPY.includes(f) && !["slownik.js", "slownik-mapa.js", "znaki.js"].includes(f));
