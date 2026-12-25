import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { linia, przy, punkt, odcinki, probki, plan, ranking, krajPunktu, miejscaPlanu, czytajOsm, planOszczedny, uprosc, osmTrasa } from "../droga.js";
import { CELE, STARTY } from "../miejsca.js";
const gr = JSON.parse(fs.readFileSync("granice.json"));
test("gotowe miejsca leżą w swoich krajach", () => { for (const m of [...CELE, ...STARTY]) assert.equal(krajPunktu(gr, [m.lng, m.lat]), m.kraj, m.n); });
const L = linia([[9.5209, 47.141], [9.55, 47.2], [9.598, 47.2372], [9.8222, 47.1536], [10.2637, 47.1287]], 75, 60);
test("trasa: odległości i kraje", () => {
  assert.equal(Math.round(L.cum.at(-1)), 75);
  const w = przy(L, 9.598, 47.2372); assert.ok(w.bok < 0.01 && Math.abs(w.km - L.cum[2]) < 0.1);
  assert.ok(Math.abs(punkt(L, L.cum[2])[0] - 9.598) < 1e-6);
  const o = odcinki(gr, L); assert.deepEqual([o[0].kraj, o.at(-1).kraj], ["LI", "AT"]); assert.equal(o[0].od, 0); assert.ok(Math.abs(o.at(-1).do - 75) < 0.01);
  const p = probki(L, o); assert.ok(p.length >= 4 && p.length <= 16);
});
test("plan: przed granicą tylko tyle, by dojechać do tańszego kraju", () => {
  const r = plan([{ km: 0, eur: 1.92 }, { km: 100, eur: 1.6 }, { km: 500, eur: 1.3 }], { km: 900, bak: 50, jest: 6, l100: 6, zapas: 5 });
  assert.deepEqual(r.postoje.map(x => [x.km, Math.round(x.litry * 10) / 10]), [[0, 5], [100, 24], [500, 24]]);
  assert.ok(Math.abs(r.koszt - (5 * 1.92 + 24 * 1.6 + 24 * 1.3)) < 1e-6);
});
test("plan: dalej drożej, więc do pełna; za mały bak = null; starcza bez tankowania", () => {
  assert.equal(Math.round(plan([{ km: 0, eur: 1.3 }, { km: 500, eur: 1.6 }], { km: 1000, bak: 45, jest: 5, l100: 6 }).postoje[0].litry), 40);
  assert.equal(plan([{ km: 0, eur: 1 }], { km: 2000, bak: 40, jest: 40, l100: 7 }), null);
  assert.deepEqual(plan([{ km: 10, eur: 1 }], { km: 100, bak: 50, jest: 30, l100: 6 }).postoje, []);
});
test("plan losowo: nigdy nie droższy niż tankowanie po drodze byle gdzie i bak w granicach", () => {
  for (let k = 0; k < 300; k++) {
    const km = 200 + Math.random() * 900, st = []; for (let x = 0; x < km; x += 60) st.push({ km: x, eur: 1.2 + Math.random() });
    const o = { km, bak: 50, jest: 10, l100: 7, zapas: 5 }, r = plan(st, o); assert.ok(r);
    let f = 10, g = 0; for (const p of r.postoje) { f -= (p.km - g) * 0.07; g = p.km; assert.ok(f >= 5 - 1e-6); f += p.litry; assert.ok(f <= 50 + 1e-6); } assert.ok(f - (km - g) * 0.07 >= 5 - 1e-6);
    let f2 = 10, c2 = 0; for (let i = 0; i < st.length; i++) { const n = Math.min(60, km - st[i].km) * 0.07 + 5, d = Math.max(0, n - f2); c2 += d * st[i].eur; f2 += d - Math.min(60, km - st[i].km) * 0.07; }
    assert.ok(r.koszt <= c2 + 1e-6);
  }
});
test("objazd: tania stacja daleko przegrywa z bliską", () => assert.deepEqual(ranking([{ n: "daleko", eur: 1.6, objazd: 30 }, { n: "blisko", eur: 1.62, objazd: 0.5 }], 30, 7).map(x => x.n), ["blisko", "daleko"]));
test("kraj bez cen stacji dostaje średnią, kraj z cenami nie", () => {
  const o = [{ kraj: "LI", od: 0, do: 15 }, { kraj: "AT", od: 15, do: 75 }], sr = { LI: { p: 1.78, cu: "CHF" }, AT: { p: 1.63 } }, m = miejscaPlanu(L, o, [{ n: "Jet", kraj: "AT", naKm: 20, bok: 1, eur: 1.61 }], [{ n: "BP", naKm: 2, bok: 0.1 }], sr, 1.08)("p");
  assert.ok(m.filter(x => x.kraj === "LI").every(x => x.srednia && x.n === "BP")); assert.equal(m.filter(x => x.kraj === "AT").length, 1);
});
test("OSM: punkty i budynki, śmieci odpadają", () => assert.equal(czytajOsm({ elements: [{ type: "node", id: 1, lat: 1, lon: 2, tags: { brand: "BP" } }, { type: "way", id: 2, center: { lat: 1, lon: 2 } }, { type: "way", id: 3 }] }).length, 2));

test("plan oszczędny: bez postojów dla groszy, ale nadal da się dojechać", () => {
  const st = [0, 30, 60, 90, 120].map((km, i) => ({ km, eur: 1.7 - i * 0.005 })), o = { km: 400, bak: 50, jest: 6, l100: 7, zapas: 5 };
  assert.equal(plan(st, o).postoje.length, 5); const r = planOszczedny(st, o); assert.equal(r.postoje.length, 1); assert.ok(r.koszt - plan(st, o).koszt < 8);
  assert.equal(planOszczedny([{ km: 0, eur: 1.92 }, { km: 100, eur: 1.6 }], { km: 900, bak: 60, jest: 6, l100: 6 }).postoje.length, 2);
  assert.equal(planOszczedny([{ km: 0, eur: 1 }], { km: 2000, bak: 40, jest: 40, l100: 7 }), null);
});
test("własna cena zastępuje średnią tylko w okolicy", () => {
  const l = linia([[14, 50], [14, 53]], 334, 200), m = miejscaPlanu(l, [{ kraj: "PL", od: 0, do: 334 }], [{ n: "Moja", kraj: "PL", naKm: 10, bok: 0.2, eur: 1.4, moja: true }], [], { PL: { p: 1.3 } }, 1)("p");
  assert.equal(m.filter(x => x.moja).length, 1); assert.ok(m.filter(x => x.srednia).length >= 6 && m.filter(x => x.srednia).every(x => x.km > 30));
});
test("uproszczona linia trzyma się drogi i ma limit punktów", () => {
  const pts = Array.from({ length: 900 }, (_, i) => [10 + i / 300, 47 + Math.sin(i / 40) / 20]), u = uprosc(pts, 160), l = { pts: u, cum: u.map((_, i) => i) };
  assert.ok(u.length <= 160 && u[0] === pts[0] && u.at(-1) === pts.at(-1)); assert.ok(Math.max(...pts.map(p => przy(l, p[0], p[1]).bok)) < 0.2);
  assert.equal(uprosc(pts.slice(0, 2)).length, 2);
});
test("Overpass z błędem w „remark” to awaria, nie brak stacji", async () => {
  const f = globalThis.fetch, u = []; globalThis.fetch = async x => { u.push(x); return { ok: true, json: async () => u.length === 1 ? { elements: [], remark: "runtime error: Query timed out" } : { elements: [{ type: "node", id: 1, lat: 47.2, lon: 9.6 }] } }; };
  try { assert.equal((await osmTrasa(L)).length, 1); assert.equal(u.length, 2); } finally { globalThis.fetch = f; }
});

test("plan sam dociąga do zwykle taniej stacji, a kwoty są z pełnej średniej", async () => {
  const { tanieDoPlanu, bezUlgi } = await import("../droga.js");
  const t = tanieDoPlanu([{ n: "ONO", kraj: "CZ", naKm: 495, objazd: 1.2, ono: true }, { n: "Prim", kraj: "CZ", naKm: 480, objazd: 0.2 }, { n: "daleko", kraj: "CZ", naKm: 700, objazd: 9 }], k => (k === "CZ" ? 1.5 : 0));
  assert.deepEqual(t.map(s => s.n), ["ONO"]);
  const r = bezUlgi(planOszczedny([{ km: 13, eur: 1.599 }, { km: 438, eur: 1.5, srednia: true }, ...t], { km: 900, bak: 50, jest: 25, l100: 7 }));
  assert.deepEqual(r.postoje.map(s => s.km), [13, 495]); assert.ok(Math.abs(r.postoje[1].eur - 1.5) < 1e-9 && Math.abs(r.koszt - r.postoje.reduce((a, s) => a + s.koszt, 0)) < 1e-9);
});
