/* Zakresy tankowania, zapas, ostrzeżenia i etapy linku Google. */
import test from "node:test";
import assert from "node:assert/strict";
import { zakresy, plan, planOszczedny, planAwaryjny, planZWybranymi, planPrzezTanie, luka, ZAPAS } from "../droga.js";
import { opcjeTankowania } from "../marki.js";
import { etapyGoogle, MAX_G } from "../link.js";
const losuj = () => { const m = []; for (let x = Math.random() * 40; x < 1500; x += 10 + Math.random() * 90) m.push({ km: x, eur: 1.3 + Math.random() / 2 }); return m; };
const O = { km: 900, bak: 50, jest: 25, l100: 7, zapas: 7 }, blisko = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);
test("zakres liczony ręcznie", () => {
  const [a, b] = zakresy([{ km: 100, litry: 30 }, { km: 500, litry: 25 }], O);
  blisko(a.do, 18 / 0.07); assert.equal(a.od, 0); blisko(a.przy, 18); blisko(b.od, 900 - 43 / 0.07); blisko(b.do, 100 + 41 / 0.07); blisko(b.przy, 20); assert.ok(!a.malo && !b.malo);
});
test("losowo: postój w zakresie, a pełny bak w dowolnym miejscu zakresu wystarcza do następnego", () => {
  let n = 0;
  for (let k = 0; k < 600; k++) {
    const o = { km: 200 + Math.random() * 1200, bak: 40 + Math.random() * 30, jest: 8 + Math.random() * 30, l100: 5 + Math.random() * 4, zapas: 3 + Math.random() * 10 }, m = losuj().filter(s => s.km < o.km);
    const w = k % 2 ? [{ km: Math.random() * o.km, eur: 1.5, wyb: true }] : [], r = w.length ? planZWybranymi(m, w, o) : planAwaryjny(m, o);
    if (!r || r.brak) continue;
    const c = o.l100 / 100, z = zakresy(r.postoje, { ...o, dno: r.dno });
    let po = o.jest, g = 0;
    z.forEach((x, i) => {
      const s = r.postoje[i], dalej = r.postoje[i + 1]?.km ?? o.km; n++;
      assert.ok(x.od <= s.km + 1e-6 && s.km <= x.do + 1e-6 && x.do <= dalej + 1e-6 && x.od >= g - 1e-6);
      for (const q of [0, Math.random(), 1]) {
        const tu = x.od + q * (x.do - x.od);
        if (!x.malo) assert.ok(po - (tu - g) * c >= o.zapas - 0.01 - 1e-6, "dojazd do miejsca z zakresu"); /* do 0,01 l to zaokrąglenie, tak jak `malo` */
        assert.ok(o.bak - (dalej - tu) * c >= o.zapas - 1e-6, "dalej z zapasem");
      }
      assert.ok(i === 0 || !x.malo, "poniżej zapasu wolno tylko przed pierwszym tankowaniem");
      po = x.przy + s.litry; g = s.km;
    });
    assert.ok(po - (o.km - g) * c >= o.zapas - 1e-6 || !r.postoje.length);
  }
  assert.ok(n > 500, "" + n);
});
test("mniej paliwa na start albo większy zapas przesuwa pierwszy zakres bliżej", () => {
  const p = [{ km: 20, litry: 40 }], d = o => zakresy(p, { ...O, km: 600, ...o })[0].do;
  assert.ok(d({ jest: 40 }) > d({ jest: 25 }) && d({ jest: 25 }) > d({ jest: 12 }) && d({ zapas: 3 }) > d({ zapas: 15 })); assert.equal(ZAPAS, 7);
});
test("mało paliwa: plan awaryjny od razu, oznaczony; pusty bak tylko przy najbliższej stacji", () => {
  const m = [{ km: 12, eur: 1.7 }, { km: 24, eur: 1.6 }, { km: 90, eur: 1.3 }];
  for (const jest of [0, 1, 4, 7]) {
    const r = planAwaryjny(m, { ...O, km: 600, jest }); assert.ok(r.dno != null && r.postoje[0].km <= 27, jest + ""); assert.ok(zakresy(r.postoje, { ...O, km: 600, jest, dno: r.dno })[0].malo);
  }
  assert.equal(planAwaryjny(m, { ...O, km: 600 }).dno, undefined); assert.equal(planAwaryjny([{ km: 400, eur: 1.5 }], O), null);
  assert.deepEqual(planAwaryjny([], { ...O, km: 200 }).postoje, []);
});
test("odcinek bez stacji dłuższy niż zasięg", () => {
  assert.equal(luka([10, 400, 800], O), null); assert.deepEqual(luka([10, 800], O), { od: 10, do: 800, start: false }); assert.deepEqual(luka([300], O), { od: 0, do: 300, start: true });
  assert.equal(luka([], { ...O, km: 120 }), null);
});
test("postój bez stacji dostaje konkretną, także droższą, gdy innej nie ma", () => {
  const r = planOszczedny([{ km: 300, eur: 1.4, srednia: true }], { ...O, km: 700, jest: 40 }), o = { ...O, km: 700, jest: 40 };
  const x = planPrzezTanie(r, (s, z) => { assert.ok(z.od <= 300 && z.do >= 300); return [{ n: "Stacja", naKm: 280, eur: 1.9, srednia: true }]; }, o); assert.deepEqual([x.postoje[0].n, x.postoje[0].konkretna], ["Stacja", true]);
});
test("opcje z całego zakresu i tylko z niego", () => {
  const s = (n, naKm, x) => ({ key: n, n, naKm, objazd: 1, kraj: "CZ", poz: 0, ...x });
  assert.deepEqual(opcjeTankowania([s("za", 521), s("przed", 379), s("daleko tania", 382, { poz: -1 }), s("tu", 500)], { km: 500, od: 380, max: 520, litry: 30, l100: 7 }).map(x => x.n), ["daleko tania", "tu"]);
});
const P = (n, km) => ({ n, km, lat: 47 + km / 1000, lng: 9 }), A = P("A", 0), Z = P("Z", 1000), q = e => new URL(e.url).searchParams;
test("Google: do 3 punktów jeden link, dalej etapy od tankowania do tankowania", () => {
  assert.equal(etapyGoogle({ skad: A, cel: Z, stacje: [P("1", 10), P("2", 200), P("3", 400)] }).length, 1);
  const e = etapyGoogle({ skad: A, cel: Z, stacje: [P("1", 10), P("2", 200), P("3", 400), P("4", 600), P("5", 800)], przez: [P("P", 300), P("R", 700)], bezStartu: true });
  assert.deepEqual(e.map(x => [x.od.n, x.punkty.map(y => y.n), x.do.n]), [["A", ["1", "2", "P"], "3"], ["3", ["4", "R", "5"], "Z"]]);
  assert.equal(q(e[0]).get("origin"), null); assert.equal(q(e[1]).get("origin"), "47.4,9"); assert.equal(q(e[0]).get("destination"), "47.4,9");
});
test("Google losowo: żaden punkt nie ginie, w etapie najwyżej 3", () => {
  for (let k = 0; k < 300; k++) {
    const los = (z, n) => Array.from({ length: n }, (_, i) => P(z + i, 1 + Math.round(Math.random() * 998))).sort((a, b) => a.km - b.km), st = los("s", k % 8), pr = los("p", k % 6), e = etapyGoogle({ skad: A, cel: Z, stacje: st, przez: pr });
    const l = e.flatMap(x => [...x.punkty, x.do]).slice(0, -1); assert.equal(l.length, st.length + pr.length); assert.deepEqual(l.map(x => x.km), [...st, ...pr].map(x => x.km).sort((a, b) => a - b));
    assert.ok(e.every((x, i) => x.punkty.length <= MAX_G && !x.pominiete.length && (!i || x.od === e[i - 1].do))); assert.equal(e.at(-1).do, Z);
    if (pr.length < 4) assert.ok(e.slice(0, -1).every(x => x.do.n[0] === "s"));
  }
});
