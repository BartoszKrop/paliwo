/* Jazdy z auta: skrót historii (tools/paliwo-pleos/skrot.js), rozpoznawanie tras (trasy.js), lista i nauka (jazdy.js). */
import test from "node:test";
import assert from "node:assert/strict";
import { jazdy, skroc } from "../tools/paliwo-pleos/skrot.js";
import { odcisk, odbij, szukajJazd, lustro } from "../trasa-mapy.js";
import { wspolne, CZESC, podobienstwo, odwroc, dopasuj, ileSpalil, ucz, powrot, PROG } from "../trasy.js";
import { polacz, pusty, zywe, rok, pasujace, czekaja, suma } from "../jazdy.js";
import { kostka, razem } from "./jazda-proba.mjs";

const jedna = s => jazdy(razem([s]))[0];
test("skrót jazdy: kilometry z licznika, pasażer, drzwi, obroty, bez próbek co sekundę", () => {
  const { droga, surowa } = kostka(3), s = surowa(droga(12), { pas: true }), j = jedna(s);
  assert.ok(Math.abs(j.km - 12) < 0.4 && Math.abs(j.do - j.od - j.km) < 0.05, j.km);
  assert.deepEqual([j.pas, j.tyl, j.obr, j.kr], [true, true, 1800, 0.1]);
  assert.ok(Math.abs(j.z.length - 1 - j.km * 10) <= 2 && JSON.stringify(j).length < 1500);
  assert.deepEqual([jedna(surowa(droga(5))).pas, jedna(surowa(droga(5))).tyl], [false, false]);
});
test("skrót bez prędkości, z dziurami i śmieciami nie psuje reszty", () => {
  const { droga, surowa } = kostka(5), s = surowa(droga(8)), d = structuredClone(s["driving/data"]), pelna = jedna(s);
  d.odometer.value[40] = null; d.angularVelocity.yaw[50] = null; d.seatbelt = undefined;
  const j = jazdy({ "driving/data": { trips: [null, {}, { triggerStartTime: "x" }, d] } });
  assert.equal(j.length, 1);
  assert.deepEqual([j[0].pas, j[0].tyl, j[0].obr, j[0].stoi], [null, null, null, null]);
  assert.ok(podobienstwo(pelna, j[0]).s > PROG);
  assert.deepEqual(jazdy({}), []);
});
test("surowe dane: próbki jako jeden wiersz, VIN nie wraca", () => {
  const x = skroc({ vin: "V", a: Array(20).fill(0).map((_, i) => i), b: Array(20).fill("p").fill("d", 9), c: Array(20).fill(null), d: [1, 2] });
  assert.deepEqual(x, { a: "0 – 19", b: "p, d", c: null, d: [1, 2] });
});
test("trasa: ta sama w korku i wstecz tak, inna o tej długości nie", () => {
  const { R, droga, surowa, wstecz } = kostka(21), w = { ta: 0, korek: 0, wstecz: 0, inna: 0, koniec: 0 }, N = 80;
  for (let i = 0; i < N; i++) {
    const km = 5 + R() * 25, typ = i % 2 ? "miasto" : "poza", r = droga(km, typ), a = jedna(surowa(r)), tak = q => podobienstwo(a, q).s >= PROG;
    w.ta += tak(jedna(surowa(r))); w.korek += tak(jedna(surowa(r, { korek: 1.9 }))); w.wstecz += tak(odwroc(jedna(surowa(wstecz(r))))); w.inna += tak(jedna(surowa(droga(km, typ))));
    let d = 0, k = 0; while (d < km * 0.6) d += r[k++][0];
    w.koniec += tak(jedna(surowa([...r.slice(0, k), ...droga(Math.max(0.3, km - d), typ)])));
  }
  assert.ok(w.ta >= N * 0.97 && w.korek >= N * 0.95 && w.wstecz >= N * 0.95, JSON.stringify(w));
  assert.ok(w.inna <= N * 0.02 && w.koniec <= N * 0.25, JSON.stringify(w));
});

const DOM = { sz: 47, dl: 9 }, CEL = { sz: 47.1, dl: 9.1 }, GDZIE = { sz: 47.3, dl: 9 }, S = Date.parse("2026-12-28T08:00:00Z"), H = 36e5;
const zMiejscem = (j, p, k, x = {}) => ({ ...j, p, k, ...x });
function sceny() {
  const k = kostka(33), r = k.droga(14), tam = o => jedna(k.surowa(r, o)), nazad = o => jedna(k.surowa(k.wstecz(r), o));
  const l = [zMiejscem(tam(), DOM, CEL, { s: S }), zMiejscem(nazad(), CEL, DOM, { s: S + 2 * H })],
    trasy = ucz([], { n: "Laax", jazdy: l, id: "r1", at: S, wpis: { id: "c1", ms: 2e6, km: 28, l: 6.4, at: S } });
  return { k, r, tam, nazad, trasy };
}
test("podpowiedź: tam i z powrotem w całości, z miejscem pewna, bez miejsca słabsza", () => {
  const { tam, nazad, trasy } = sceny(), D = 864e5;
  const a = zMiejscem(tam(), DOM, CEL, { s: S + D }), b = zMiejscem(nazad(), CEL, DOM, { s: S + D + H });
  let w = dopasuj([a, b], trasy);
  assert.deepEqual([w.length, w[0].jazdy.length, w[0].poziom, w[0].trasa.n], [1, 2, 3, "Laax"]);
  w = dopasuj([{ ...a, p: undefined, k: undefined }], trasy);
  assert.deepEqual([w.length, w[0].jazdy.length, w[0].poziom < 3], [1, 1, true]);
  /* sam powrót też zna swój cel */
  assert.equal(dopasuj([b], trasy)[0].trasa.n, "Laax");
});
test("miejsce rozstrzyga: podobna droga gdzie indziej odpada, inna droga do tego samego celu zostaje", () => {
  const { k, tam, trasy } = sceny(), inna = jedna(k.surowa(k.droga(15)));
  assert.deepEqual(dopasuj([zMiejscem(tam(), DOM, GDZIE, { s: S })], trasy), []);
  const w = dopasuj([zMiejscem(inna, DOM, CEL, { s: S })], trasy);
  assert.deepEqual([w[0].trasa.n, w[0].poziom, w[0].nogi[0].droga], ["Laax", 2, false]);
  /* do domu wraca się zewsząd */
  assert.deepEqual(dopasuj([zMiejscem(inna, undefined, DOM, { s: S })], trasy), []);
  /* odrzucona podpowiedź nie wraca */
  assert.deepEqual(dopasuj([zMiejscem(tam(), DOM, CEL, { s: S, nie: ["r1"] })], trasy), []);
});
test("pomijana trasa wraca tylko dla jazdy bez pasażera", () => {
  const { tam } = sceny(), t = ucz([], { n: "", pr: 1, jazdy: [zMiejscem(tam(), DOM, CEL)], id: "x", at: S });
  assert.equal(dopasuj([zMiejscem(tam(), DOM, CEL, { pas: false })], t).length, 1);
  assert.equal(dopasuj([zMiejscem(tam(), DOM, CEL, { pas: true })], t).length, 0);
});
test("nauka: ta sama droga dopisuje się do trasy, inna do tego celu tworzy drugą", () => {
  const { k, tam, nazad, trasy } = sceny(), n = (l, id) => ucz(trasy, { n: "Laax", jazdy: l, id, at: S + 1, wpis: { id, ms: 1e6, km: 14, l: 7 } });
  const a = n([tam(), nazad()], "c2");
  assert.deepEqual([a.length, a[0].prz.length, a[0].nogi[0].k], [1, 2, CEL]);
  assert.equal(n([jedna(k.surowa(k.droga(15))), nazad()], "c3").length, 2);
  assert.ok(powrot(zMiejscem(tam(), DOM, CEL, { s: S }), { ...nazad(), s: S + H }));
});
test("spalanie: podobne tempo waży najwięcej, korek jest niepewny, samo potwierdzanie nie daje pewności", () => {
  const J = min => [{ ms: min * 6e4, km: 14 }], p = (min, l, x) => ({ ms: min * 6e4, km: 14, l, at: S, ...x }), z = [p(20, 6.4), p(21, 6.6), p(38, 8)];
  assert.deepEqual((({ l, pewne, tempo }) => [l, pewne, tempo])(ileSpalil(J(20.5), z, S)), [6.5, true, 0]);
  const kor = ileSpalil(J(38), z, S);
  assert.ok(kor.l > 7.5 && kor.tempo === 1, JSON.stringify(kor));
  assert.equal(ileSpalil(J(60), z, S).pewne, false);
  assert.equal(ileSpalil(J(20), [p(20, 6.4, { pot: 1 })], S).pewne, false);
  assert.equal(ileSpalil(J(20), [], S), null);
});
test("nowe jazdy: tylko te, których kilometry jeszcze czekają, każda raz, z miejscem po liczniku", () => {
  const j = (s, od, km) => ({ s, ms: 6e5, od, do: od + km, km, kr: 0.1, z: [0, 1] }), l = [j(1e12, 100, 10), j(1e12 + H, 110, 20), j(1e12 + 2 * H, 130, 5)];
  /* 25 km czeka: najstarsza była już wpisana */
  let { z, nowe } = polacz(pusty(), { jazdy: l, postoj: { sz: 1, dl: 2, km: 130, at: 1 } }, 25, 135, 1e12);
  assert.deepEqual([nowe, z.j.map(x => x.st || 0)], [3, [3, 0, 0]]);
  assert.deepEqual([z.j[1].k, z.j[2].p, z.j[2].k], [{ sz: 1, dl: 2 }, { sz: 1, dl: 2 }, undefined]);
  z = polacz(z, { jazdy: l, postoj: { sz: 3, dl: 4, km: 135, at: 2 } }, 25, 135, 1e12).z;
  assert.deepEqual([z.j.length, z.j[2].k, suma(czekaja(z))], [3, { sz: 3, dl: 4 }, 25]);
  /* kilometry po ostatniej znanej jeździe nie należą do starszych */
  assert.deepEqual(polacz(pusty(), { jazdy: [l[0]] }, 30, 140, 1e12).z.j[0].st, 3);
});
test("poprawiony przejazd zmienia trasę, usunięty znika z podpowiedzi", () => {
  const { trasy } = sceny(), c = { w: "Flims", l: 7, sp: ["me", "o"], t: "t1" };
  const [t] = zywe(trasy, () => c);
  assert.deepEqual([t.n, t.prz[0].l, t.sp], ["Flims", 7, ["me", "o"]]);
  assert.deepEqual(zywe(trasy, () => null), []);
});
test("rok i ręczny przejazd", () => {
  const j = (dt, km, x) => ({ s: new Date(dt + "T10:00:00").getTime(), ms: 36e5, km, ...x }), l = [j("2026-01-05", 10, { pas: true, st: 1, id: "a", n: "Laax" }), j("2026-01-05", 12, { st: 1, id: "a", n: "Laax", pas: false }), j("2026-03-02", 8), j("2025-03-02", 99)], r = rok(l, "2026");
  assert.deepEqual([r.km, r.ile, r.mies[0], r.mies[2], r.zKims, r.wiadomo, r.cele], [30, 3, 22, 8, 1, 2, [{ n: "Laax", ile: 1, km: 22 }]]);
  assert.equal(pasujace(l, 22.4, "2026-01-05").length, 2);
  assert.equal(pasujace(l, 40, "2026-01-05").length, 0);
});

/* początek trasy do części f, a potem inna droga */
const inaczej = (k, r, f, typ) => { const km = r.reduce((a, x) => a + x[0], 0); let d = 0, i = 0; while (d < km * f) d += r[i++][0]; return [...r.slice(0, i), ...k.droga(Math.max(0.3, km - d), typ)]; };
test("wspólna część drogi: rośnie z podobieństwem, objazd w środku nie psuje reszty", () => {
  const k = kostka(41), w = { ta: [], w80: [], objazd: [], inna: [] }, N = 40, med = l => l.sort((a, b) => a - b)[l.length >> 1];
  for (let i = 0; i < N; i++) {
    const r = k.droga(12), a = jedna(k.surowa(r)), s = x => wspolne(a, jedna(k.surowa(x, { korek: 1.4 }))).s;
    w.ta.push(s(r)); w.w80.push(s(inaczej(k, r, 0.8))); w.inna.push(s(k.droga(12)));
    const q = r.length >> 1; w.objazd.push(s([...r.slice(0, q), ...k.droga(1.6), ...r.slice(q + 2)]));
  }
  assert.ok(w.ta.filter(x => x > 0.9).length >= N - 2 && med(w.w80) > 0.75 && med(w.objazd) > 0.75 && med(w.inna) < 0.45, JSON.stringify([med(w.ta), med(w.w80), med(w.objazd), med(w.inna)]));
  assert.ok(w.inna.filter(x => x >= CZESC).length <= 1);
});
test("trasa z mapy: najbardziej podobna jazda pierwsza, powrót rozpoznany, miejsce i odbicie", () => {
  const k = kostka(52), r = k.droga(15), m = odcisk(k.linia(r)), J = (x, s, o) => ({ ...jedna(k.surowa(x, o)), s });
  assert.ok(Math.abs(m.km - 15) < 0.6 && Math.abs(m.z.length - m.km * 10) < 3);
  const l = [J(k.droga(15), 1), J(inaczej(k, r, 0.8), 2), J(r, 3, { korek: 1.6 }), J(k.wstecz(r), 4), J(k.droga(40), 5)], w = szukajJazd(l, [m]);
  assert.deepEqual([w.slice(0, 2).map(x => x.j.s).sort(), w[2].j.s, w.find(x => x.j.s === 4).wr, w.find(x => x.j.s === 3).wr], [[3, 4], 2, true, false]);
  assert.ok(w[2].s < w[1].s && w[2].s > 0.7 && !w[2].cala);
  /* ta sama droga, ale auto stoi 10 km dalej */
  assert.ok(szukajJazd([{ ...l[2], k: { sz: m.k.sz + 0.1, dl: m.k.dl } }], [m], 0)[0].s < 0.6);
  assert.deepEqual([lustro(l, [m]), lustro(l.map(odbij), [m]), lustro([l[0], l[4]], [m])], [1, -1, 0]);
});
test("trasa z mapy podpowiada pierwszą jazdę, a potem zastępuje ją prawdziwa", () => {
  const k = kostka(63), r = k.droga(14), m = odcisk(k.linia(r)), t = [{ id: "m1", n: "Sklep", at: 1, nogi: [{ ...m, mapa: 1, zm: 1 }], prz: [{ id: "m1", ms: 0, km: 14, reczna: 1, w: "Sklep" }] }], j = { ...jedna(k.surowa(r)), s: S };
  assert.equal(dopasuj([j], t)[0].trasa.n, "Sklep");
  assert.equal(ileSpalil([j], t[0].prz), null);
  const u = ucz(t, { n: "Sklep", jazdy: [{ ...j, p: m.p, k: m.k }], id: "c", at: 2, wpis: { id: "c", ms: j.ms, km: j.km, l: 6 } });
  assert.deepEqual([u.length, u[0].nogi[0].zm, u[0].nogi[0].mapa, u[0].nogi[0].z], [1, undefined, undefined, j.z]);
  /* 80% wspólnej drogi: słabsza podpowiedź z częścią, odrzucona nie wraca */
  const c = { ...jedna(k.surowa(inaczej(k, r, 0.8))), s: S + 1 }, w = dopasuj([c], t);
  assert.ok(w.length === 1 && w[0].poziom === 1 && w[0].zgodnosc > 0.6);
  assert.equal(dopasuj([{ ...c, nie: ["m1"] }], t).length, 0);
  assert.equal(dopasuj([{ ...jedna(k.surowa(k.droga(14))), s: S + 2 }], t).length, 0);
});
test("sam powrót zapisuje się jako droga do celu", () => {
  const { nazad } = sceny(), [t] = ucz([], { n: "Laax", jazdy: [zMiejscem(nazad(), CEL, DOM)], id: "x", at: 1, wpis: { id: "x", c: { lat: CEL.sz, lng: CEL.dl } } });
  assert.deepEqual([t.nogi[0].p, t.nogi[0].k], [DOM, CEL]);
});
