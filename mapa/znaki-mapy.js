/* Znaki stacji na mapie: rysuj(M) rozkłada znaki z ceną, resztę pokazuje jako kropki. */
import { punkt, odl } from "../droga.js";
import { J } from "../jezyk.js";
import { ONO, rozloz, kosztS } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { otworz } from "./czynnosci.js";
import { dni, naklejka } from "./format.js";
import { policzPlan, doPlanu } from "./plan.js";
import { wPolu, widac, wym, punktG, wlej } from "./podklad.js";
import { otworzPunkty } from "./punkty.js";
import { opcje, wybierzT, znakWyboru } from "./tankowanie.js";
import { pokazane, najt, zObj } from "./zbior.js";

const mala = x => { const [a, b] = x.toFixed(3).split("."); return `${a}${J === "en" ? "." : ","}${b.slice(0, 2)}<sup>${b[2]}</sup>`; };
/* Google nie pozwala pokazywać swoich cen na innej mapie: taka stacja ma tu samą nazwę */
const bezG = s => (s.goog ? { ...s, cena: null, eur: 0 } : s);
export function rysuj(M, szybko) {
  if (!M.map) return;
  const wOpcjach = M.widok === "opcje", l = (wOpcjach ? opcje(M).slice(0, M.tank.ile) : pokazane(M)).map(bezG), naj = wOpcjach ? l.find(s => s.eur > 0 && s === l[0]) : najt(M.tryb === "trasa" ? M.T?.rank || [] : l.filter(s => wPolu(s, widac(M)))), { w, h } = wym(M), zaj = [],
    nowe = new Map(), zCena = new Set();
  /* okno na pół podziałki większe: znaki nie wyskakują przy krawędzi */
  const miejsce = (x, bw, bh) => {
    const r = [x.x - bw / 2, x.y - bh, x.x + bw / 2, x.y];
    if (r[2] < -80 || r[0] > w + 80 || r[3] < -80 || r[1] > h + 80) return null;
    return zaj.some(z => r[0] < z[2] && r[2] > z[0] && r[1] < z[3] && r[3] > z[1]) ? false : r;
  };
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  const dodaj = (id, poz, bw, bh, cls, html, klik, wys = 0, zawsze) => {
    if (nowe.size >= 60) return false;
    const p = M.map.project(poz), r = miejsce({ x: p.x, y: p.y + wys }, bw * rem, bh * rem);
    if (!r && !(zawsze && r === false)) return false;
    if (r) zaj.push(r);
    nowe.set(id, { poz, cls, html, klik });
    return true;
  };
  const stacja = s => {
    const wyb = M.wybrana && M.wybrana.key === s.key, tan = naj && naj.key === s.key;
    if (dodaj("s" + s.key, [s.lng, s.lat], (tan || wyb ? 82 : 66) + (s.moja ? 16 : 0), tan || wyb ? 52 : 42,
      `m-znak${tan ? " tania" : ""}${s.moja ? " moja" : ""}${wyb ? " wyb" : ""}${!s.dz && dni(s.at || Date.now()) ? " stara" : ""}`,
        `<span>${s.moja ? IK.edytuj : ""}<b>${mala(s.eur)}</b></span><i></i>`, s.key, 0, wyb || tan)) zCena.add(s.key);
  };
  const ceny = l.filter(s => s.eur > 0).sort((a, b) => a.eur - b.eur), wyb = M.wybrana && l.find(s => s.key === M.wybrana.key);
  if (wyb && wyb.eur) stacja(wyb);
  else if (M.wybrana && M.widok === "stacja")
    dodaj("w", [M.wybrana.lng, M.wybrana.lat], 40, 48, "m-znak wyb pusta", `<span>${IK.dystrybutor}</span><i></i>`, null, 0, true);
  const pl = M.tryb === "trasa" && M.T && M.T.l ? policzPlan(M) : null, wPlanie = new Set();
  /* wybrane ręcznie stoją tam, gdzie stacja, i nic ich nie zasłania */
  if (pl && !wOpcjach) pl.l.forEach((s, i) => {
    if (s.wyb && s.key !== M.wybrana?.key) { wPlanie.add(s.key); dodaj("p" + i, [s.lng, s.lat], 62, 38, "m-postoj wybor", `<span>${znakWyboru}${naklejka(s.kraj)}</span>`, "plan" + i, 19, true); }
  });
  if (naj && naj.key !== M.wybrana?.key && !wPlanie.has(naj.key)) { const n = l.find(s => s.key === naj.key); if (n && n.eur) stacja(n); }
  if (M.tryb === "trasa" && M.T && M.T.l) {
    if (M.widok === "suwak") dodaj("tu", punkt(M.T.l, M.tank.km), 40, 48, "m-znak wyb pusta", `<span>${IK.dystrybutor}</span><i></i>`, null, 0, true);
    if (pl && !wOpcjach) pl.l.forEach((s, i) => s.wyb || dodaj("p" + i, punkt(M.T.l, s.km), 46, 34, "m-postoj", naklejka(s.kraj), "plan" + i, 17));
    M.przez.forEach((m, i) => dodaj("pv" + i, [m.lng, m.lat], 26, 26, "m-punkt", `<span>${i + 1}</span>`, "punkty", 13, true));
    dodaj("kc", [M.cel.lng, M.cel.lat], 22 + 8.5 * Math.min(16, M.cel.n.length), 46, "m-dokad", `<span>${esc(M.cel.n.slice(0, 18))}</span>`, null, -12);
    dodaj("ks", [M.skad.lng, M.skad.lat], 22 + 8.5 * Math.min(16, M.skad.n.length), 46, "m-dokad", `<span>${esc(M.skad.n.slice(0, 18))}</span>`, null, -12);
  }
  for (const s of ceny) if (!nowe.has("s" + s.key) && !wPlanie.has(s.key)) stacja(s);
  let ileT = 0;
  for (const s of wOpcjach ? l.filter(s => !(s.eur > 0)) : tanieNaMape(M, l)) {
    if (wPlanie.has(s.key)) continue;
    if (ileT >= 14 && !wOpcjach) break;
    const n = s.n.length > 14 ? s.n.slice(0, 13).trim() + "…" : s.n;
    if (dodaj("s" + s.key, [s.lng, s.lat], 16 + 7.6 * n.length, 33, `m-znak znana${s.poz < 0 ? "" : " inna"}`, `<span><b>${esc(n)}</b></span><i></i>`, s.key)) { ileT++; zCena.add(s.key); }
  }
  for (const [id, m] of M.znaki) if (!nowe.has(id)) { m.m.remove(); M.znaki.delete(id); }
  for (const [id, x] of nowe) {
    const o = M.znaki.get(id);
    if (o && o.html === x.html && o.cls === x.cls && String(o.poz) === String(x.poz)) continue;
    if (o) o.m.remove();
    const el = document.createElement("div");
    el.className = x.cls; el.innerHTML = x.html; el.setAttribute("aria-hidden", "true");
    if (x.klik) {
      el.dataset.klik = x.klik;
      el.onclick = e => { e.stopPropagation(); x.klik === "punkty" ? otworzPunkty(M) : x.klik.startsWith("plan") ? doPlanu(M, +x.klik.slice(4)) : wOpcjach ? wybierzT(M, x.klik) : otworz(M, x.klik); };
    }
    M.znaki.set(id, { ...x,
      m: new M.GL.Marker({ element: el, anchor: id[0] === "p" ? "center" : "bottom", offset: id[0] === "k" ? [0, -12] : [0, 0] }).setLngLat(x.poz).addTo(M.map) });
    /* znaki są dla palca; klawiatura i czytnik mają te same stacje na liście */
    el.removeAttribute("aria-label"); el.removeAttribute("role"); el.removeAttribute("tabindex");
  }
  if (szybko && l.length > 300) return; /* w trakcie przybliżania setki kropek czekają na koniec ruchu */
  M.kropki = l.filter(s => !zCena.has(s.key) && !wPlanie.has(s.key) && s.key !== (M.widok === "stacja" && M.wybrana?.key)).sort((a, b) => waznosc(a) - waznosc(b))
    .map(s => punktG(s, { c: s.eur > 0, k: s.key, p: s.poz || 0 }));
  wlej(M);
}
const waznosc = s => (s.eur > 0 ? 2 : -(s.poz || 0));
/* tanie bez ceny w kolejności do znaków: w trasie najpierw z planu, potem równo po drodze; w okolicy ONO i najbliższe środka */
function tanieNaMape(M, l) {
  const v = widac(M), w = l.filter(s => s.poz < 0 && !(s.eur > 0) && s.key !== M.wybrana?.key && wPolu(s, v));
  if (M.tryb !== "trasa" || !M.T || !M.T.l) return w.sort((a, b) => ONO(b) - ONO(a) || odl([v.lng, v.lat], [a.lng, a.lat]) - odl([v.lng, v.lat], [b.lng, b.lat]));
  const pl = policzPlan(M), zPlanu = new Set(pl && pl.r ? pl.r.postoje.map(s => s.key) : []), m = w.map(x => zObj(M, x));
  return [...m.filter(s => zPlanu.has(s.key)), ...rozloz(m.filter(s => !zPlanu.has(s.key) && s.objazd <= 10), 14, M.T.l.km).sort((a, b) => kosztS(a) - kosztS(b))];
}
