import test from "node:test"; import assert from "node:assert/strict";
import { czytajLink, linkGoogle } from "../link.js";
import { linia, wezly, wstawPunkt, objazdy, droga, odcinekKm } from "../droga.js";
const p = (n, lat, lng, km) => ({ n, lat, lng, ...(km == null ? {} : { km }) });
test("link /dir/ z nazwami i współrzędnymi", () => {
  assert.deepEqual(czytajLink("https://www.google.com/maps/dir/Vaduz,+Liechtenstein/47.2372,9.598/S%C3%B6lden/@47.1,10.1,9z").punkty, [{ n: "Vaduz, Liechtenstein" }, { n: "", lat: 47.2372, lng: 9.598 }, { n: "Sölden" }]);
  assert.deepEqual(czytajLink("https://www.google.de/maps/dir//Chur/").punkty, [{ tu: true }, { n: "Chur" }]);
  assert.equal(czytajLink("patrz www.google.co.uk/maps/dir/A/B dzięki").punkty.length, 2);
});
test("link ?api=1", () => {
  const r = czytajLink("https://www.google.com/maps/dir/?api=1&origin=Vaduz&destination=46.9655%2C11.0076&waypoints=Feldkirch%7Cvia:47.15,9.82&travelmode=driving");
  assert.deepEqual(r.punkty, [{ n: "Vaduz" }, { n: "Feldkirch" }, { n: "", lat: 47.15, lng: 9.82 }, { n: "", lat: 46.9655, lng: 11.0076 }]);
  assert.deepEqual(czytajLink("https://www.google.com/maps/dir/?api=1&destination=Chur").punkty[0], { tu: true });
});
test("punkty przeciągnięte: za właściwym przystankiem, przystanki z danych", () => {
  const D = "!4m16!4m15!1m10!1m1!1s0x1:0x2!2m2!1d9.52!2d47.14!3m4!1m2!1d9.7!2d47.3!3s0x9:0x8!1m2!1m1!1s0x3:0x4!3e0", u = "https://www.google.com/maps/dir/Vaduz/Chur/@47,9,9z/data=";
  const r = czytajLink(u + D); assert.deepEqual(r.punkty, [{ n: "Vaduz", lat: 47.14, lng: 9.52 }, { n: "", lat: 47.3, lng: 9.7 }, { n: "Chur" }]); assert.equal(r.bezCiagu, false);
  /* liczba przystanków się nie zgadza: nic nie zgadujemy, ale mówimy o tym */
  const z = czytajLink("https://www.google.com/maps/dir/Vaduz/X/Y/Chur/data=!1d1!2d1!1d1!2d1!1d1!2d1!1d1!2d1!1d9.7!2d47.3"); assert.equal(z.punkty.length, 4); assert.equal(z.bezCiagu, true);
  assert.equal(czytajLink(u + "!4m99!1d9!2d47").punkty.length, 2);
});
test("skrócone, obce i zepsute linki", () => {
  assert.deepEqual(czytajLink("https://maps.app.goo.gl/abc?g_st=ic"), { blad: "krotki", url: "https://maps.app.goo.gl/abc" }); assert.deepEqual(czytajLink("https://goo.gl/maps/abc"), { blad: "krotki", url: "https://goo.gl/maps/abc" });
  for (const x of ["Feldkirch", "", null, "https://google.com.evil.io/maps/dir/A/B", "https://evil.io/www.google.com/maps/dir/A/B", "https://www.google.com/search?q=a"]) assert.equal(czytajLink(x), null, x);
  for (const x of ["place/Chur", "dir/Chur", "dir/A/91.5,200/B", "dir/A/%E0%A4%A/B", "dir/?api=1&origin=A"]) assert.deepEqual(czytajLink("https://www.google.com/maps/" + x), { blad: "trasa" }, x);
  const r = czytajLink("https://www.google.com/maps/dir/" + "ABCDEFGHI".split("").join("/")); assert.equal(r.punkty.length, 7); assert.equal(r.za, 2); assert.equal(r.punkty.at(-1).n, "I");
});
const V = p("V", 47, 9), S = p("S", 47, 14), P = [p("1", 47, 10, 100), p("2", 47, 11, 200), p("3", 47, 12, 300), p("4", 47, 13, 400)], q = r => new URL(r.url).searchParams;
test("link nawigacji: kolejność, limit i pierwszeństwo", () => {
  let r = linkGoogle({ skad: V, cel: S }); assert.equal(q(r).get("waypoints"), null); assert.equal(q(r).get("origin"), "47,9"); assert.equal(q(r).get("travelmode"), "driving");
  r = linkGoogle({ skad: V, cel: S, przez: P, bezStartu: true }); assert.equal(q(r).get("origin"), null); assert.equal(q(r).get("waypoints"), "47,10|47,11|47,12"); assert.deepEqual(r.pominiete.map(x => x.n), ["4"]);
  r = linkGoogle({ skad: V, cel: S, przez: P, stacje: [p("st", 47.1, 10.5, 150)], od: 150 }); assert.deepEqual(r.punkty.map(x => x.n), ["st", "2", "3"]); assert.deepEqual(r.pominiete.map(x => x.n), ["1", "4"]);
  r = linkGoogle({ skad: V, cel: S, przez: P, stacje: [p("st", 47.1, 13.5, 450)], od: 450 }); assert.deepEqual(r.punkty.map(x => x.n), ["3", "4", "st"]);
  r = linkGoogle({ skad: V, cel: S, przez: P.slice(0, 2), stacje: [p("b", 47, 13, 350), p("a", 47, 10.5, 150)] }); assert.deepEqual(r.punkty.map(x => x.n), ["1", "a", "b"]); assert.deepEqual(r.pominiete.map(x => x.n), ["2"]);
});
test("nowy punkt w miejscu, które najmniej wydłuża trasę", () => {
  assert.deepEqual(wstawPunkt(V, [P[0], P[2]], S, P[1]).map(x => x.n), ["1", "2", "3"]); assert.deepEqual(wstawPunkt(V, [P[1]], S, P[0]).map(x => x.n), ["1", "2"]); assert.deepEqual(wstawPunkt(V, [], S, P[0]).length, 1);
});
test("węzły: droga wracająca tym samym miejscem", () => {
  const l = linia([[9, 47], [10, 47], [9, 47]], 150, 100), w = wezly(l, [p("", 47, 10), p("", 47, 9.5)], [75, 37.5]);
  assert.deepEqual(w.map(x => Math.round(x)), [0, 75, 113, 150]); assert.equal(odcinekKm(w, 80), 1); assert.equal(odcinekKm(w, 150), 2); assert.equal(odcinekKm([0, 10], 10), 0);
});
const zFetch = async (f, g) => { const o = globalThis.fetch, u = []; globalThis.fetch = async x => { u.push(x); return { ok: true, json: async () => f(x) }; }; try { return [await g(), u]; } finally { globalThis.fetch = o; } };
const wsp = u => u.split("/driving/")[1].split("?")[0].split(";").map(x => x.split(",").map(Number)), tab = u => ({ distances: wsp(u).map(a => wsp(u).map(b => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * 1e5)) });
test("objazd liczy się między sąsiednimi punktami trasy", async () => {
  const a = p("", 47, 9), m = p("", 48, 9), b = p("", 47, 9), st = [{ lat: 47.5, lng: 9, naKm: 50, bok: 0 }, { lat: 47.5, lng: 9.1, naKm: 150, bok: 7 }];
  const [r, u] = await zFetch(tab, () => objazdy(a, b, st, [m], [0, 100, 200])); assert.equal(u.length, 1); assert.deepEqual(r.map(x => Math.round(x.objazd)), [0, 20]); assert.ok(!r.some(x => x.szac));
  const [z] = await zFetch(tab, () => objazdy(a, m, st)); assert.deepEqual(z.map(x => Math.round(x.objazd)), [0, 20]);
  const [d, v] = await zFetch(tab, () => objazdy(a, b, Array(120).fill(st[0]), [m], [0, 100, 200])); assert.ok(wsp(v[0]).length <= 100); assert.equal(d.length, 120); assert.ok(d[119].szac);
});
test("trasa przez punkty jednym zapytaniem, zapasowy serwer dostaje te same", async () => {
  let n = 0;
  const [r, u] = await zFetch(() => { if (!n++) throw 0; return { routes: [{ distance: 3e5, duration: 7200, legs: [{ distance: 1e5 }, { distance: 2e5 }], geometry: { coordinates: [[9, 47], [10, 47], [12, 47]] } }] }; }, () => droga(V, p("", 47, 12), [P[0]]));
  assert.deepEqual([r.km, r.min], [300, 120]); assert.equal(u.length, 2); assert.equal(wsp(u[0]).length, 3); assert.deepEqual(wsp(u[0]), wsp(u[1])); assert.ok(Math.abs(r.wezly[1] - 100) < 1);
});

test("rozwinięty link z telefonu: saddr, daddr i geocode", () => {
  const g = (lat, lng) => { const b = Buffer.alloc(12); b[0] = 0x15; b.writeInt32LE(lat * 1e6, 1); b[5] = 0x1d; b.writeInt32LE(lng * 1e6, 6); b[10] = 0x29; return b.toString("base64"); };
  const u = (s, d, gc) => "https://www.google.com/maps?" + new URLSearchParams({ geocode: gc, daddr: d, ...(s && { saddr: s }), dirflg: "d", ftid: "0x1:0x2;0x3:0x4" });
  assert.deepEqual(czytajLink(u("Vaduz", "6450 Sölden, Austria", g(47.141, 9.521) + ";" + g(46.9655, 11.0076))).punkty, [{ n: "Vaduz", lat: 47.141, lng: 9.521 }, { n: "6450 Sölden, Austria", lat: 46.9655, lng: 11.0076 }]);
  assert.deepEqual(czytajLink(u("", "Chur to:Laax", "zepsute;x")).punkty, [{ tu: true }, { n: "Chur" }, { n: "Laax" }]);
});

test("skrócony link: rozwinięty przez serwer, brak trasy i awaria", async () => {
  const { rozwinLink } = await import("../link.js"), f = globalThis.fetch, odp = (status, x) => { globalThis.fetch = async () => ({ ok: status === 200, status, json: async () => x }); };
  try {
    odp(200, { url: "https://www.google.com/maps/dir/Vaduz/Chur" }); assert.equal((await rozwinLink("x")).punkty.length, 2);
    odp(200, { url: "https://www.google.com/maps/place/Chur" }); assert.deepEqual(await rozwinLink("x"), { blad: "trasa" });
    odp(200, { url: "https://maps.app.goo.gl/petla" }); assert.deepEqual(await rozwinLink("x"), { blad: "trasa" });
    odp(404, {}); assert.deepEqual(await rozwinLink("x"), { blad: "trasa" }); odp(502, {}); await assert.rejects(rozwinLink("x"));
  } finally { globalThis.fetch = f; }
});
