/* Plan tankowania na długiej trasie: policzPlan(M), planH(M), i link do nawigacji: doGoogle(M), googleH(M). */
import { miejscaPlanu, tanieDoPlanu, bezUlgi, planOszczedny, planPrzezTanie, planZWybranymi, roznica, odl } from "../droga.js";
import { t, ile } from "../jezyk.js";
import { linkGoogle, MAX_G } from "../link.js";
import { kosztS, ONO } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { pozycja } from "./arkusz.js";
import { lb, li, euro, naklejka, kraj, stara, kiedyS, nazwy } from "./format.js";
import { sredniaE, objazdT, poziomT } from "./kawalki.js";
import { kursTeraz } from "./pamiec.js";
import { auto, ZAPAS } from "./stan.js";
import { idP, wybraneS, znakWyboru } from "./tankowanie.js";
import { przerzedz } from "./trasa.js";
import { bezCen, wszystkie, zObj } from "./zbior.js";

/* zwykle tanie stacje na postój ze średnią krajową, od najlepszej */
export const taniePrzy = (M, s) => {
  const w = x => kosztS(x) + Math.abs(x.naKm - s.km) * 0.1;
  return bezCen(M).filter(x => x.poz < 0 && x.kraj === s.kraj && x.objazd <= 10 && Math.abs(x.naKm - s.km) <= 40).sort((a, b) => w(a) - w(b)).slice(0, 8);
};
export function policzPlan(M) {
  if (!M.T || !M.T.l || !M.T.odc || (M.T.l.km <= 150 && !M.wybraneT.length) || !["gotowe", "ceny"].includes(M.T.faza)) return null;
  const a = auto(M), wyb = wybraneS(M), k = JSON.stringify([M.T.id, a, M.rodzaj, M.T.faza, !!M.T.osm, (M.T.rank || []).map(s => [s.key, s.eur]), kursTeraz("CHF"),
    !!M.sr, M.T.obj.size, wyb.map(s => [s.key, s.eur])]);
  if (M.planPam.k !== k) {
    const z = przerzedz(wszystkie(M).filter(s => s.eur > 0).map(x => zObj(M, x)).map(s => (s.szac ? s : { ...s, bok: Math.min(s.bok, s.objazd / 2.6) })),
      a.l100), /* zmierzony objazd mówi więcej niż odległość od linii */
      srE = k => { const e = sredniaE(M, k); return e < 99 ? e : 0; },
      m = [...miejscaPlanu(M.T.l, M.T.odc, z, M.T.osm || [], M.sr || {}, kursTeraz("CHF"))(M.rodzaj),
        ...tanieDoPlanu(bezCen(M).filter(s => s.poz < 0).map(s => ({ ...s, ono: ONO(s) })), srE)];
    const o = { km: M.T.l.km, bak: a.bak, jest: a.jest, l100: a.l100, zapas: ZAPAS }, r0 = M.T.l.km > 150 ? bezUlgi(planOszczedny(m, o)) : null,
      ra = planPrzezTanie(r0, x => taniePrzy(M, x), o);
    /* dobrany postój też przenosi się na tanią stację; kilometry liczą się tu od początku kawałka */
    const dopasuj = (x, od, so) => planPrzezTanie(bezUlgi(x), s => taniePrzy(M, { ...s, km: s.km + od }).map(c => ({ ...c, naKm: c.naKm - od })).filter(c => c.naKm >= 0 && c.naKm < so.km), so);
    const r = !wyb.length ? ra : planZWybranymi([...m, ...(ra ? ra.postoje : [])],
      wyb.map(s => ({ ...s, km: Math.min(s.naKm, o.km), eur: s.eur || srE(s.kraj), srednia: !(s.eur > 0) })), o, dopasuj);
    M.planPam = { k, r0, r, roz: wyb.length ? roznica(r, ra) : null, a,
      l: r ? [...r.postoje, ...(r.nie || []).map(s => ({ ...s, nie: true }))].sort((x, y) => x.km - y.km) : [] }; /* l: postoje i wybrane nieosiągalne, tak jak na ekranie */
  }
  return M.planPam;
}
export function doPlanu(M, i) {
  pozycja(M, "pelny");
  const x = M.tresc.querySelectorAll(".m-droga [data-p]")[i];
  if (x) { M.tresc.scrollTop += x.getBoundingClientRect().top - M.tresc.getBoundingClientRect().top - 90; x.focus({ preventScroll: true }); }
}
const ocenaT = s => (s.poz < 0 ? t("zwykle tanio") : poziomT(s) || (s.poz === 0 ? t("przeciętnie") : t("bez ceny")));
/* jeden postój; wybrany ręcznie ma znak i „Usuń”, a cały wiersz otwiera wybór innej stacji */
function postojH(M, s, i) {
  const nazwa = s.tania || s.wyb || !s.srednia ? s.n : kraj(s.kraj), gdzie = s.objazd == null ? "" : s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s),
    cena = s.srednia ? (s.eur > 0 ? t("średnia w kraju {c}", { c: euro(s.eur) }) : "") : `${euro(s.eur, 3)}${stara(s) ? ", " + kiedyS(s) : ""}`,
    miejsce = (s.srednia && !s.tania && !s.wyb) || s.moja ? "" : [esc(s.m), esc(kraj(s.kraj))].filter(Boolean).join(", ");
  return `<li data-p="${i}" tabindex="-1"${s.wyb ? ` class="wyb"` : ""}>${naklejka(s.kraj)}<span class="m">${
    s.wyb ? `<span class="m-tw">${znakWyboru}<span>${t("Twój wybór")}</span></span>` : ""}<b>${ONO(s) ? `<span class="m-ono">${esc(nazwa)}</span>` : esc(nazwa)}</b><small>km ${Math.round(s.km)}${
    s.nie ? "" : ", " + t("dolej {n}", { n: `<strong>${lb(s.litry, 0)}\u00a0l</strong>` })}</small>${
    s.nie ? `<small class="m-nie">${t("Nie dojedziesz tu: za mało paliwa, a wcześniej nie ma gdzie dolać.")}</small>` : ""}${
    s.tania || (s.wyb && s.srednia) ? `<small>${[miejsce, ocenaT(s), gdzie].filter(Boolean).join(", ")}</small>${cena ? `<small>${cena}</small>` : ""}`
      : `<small>${[s.moja ? t("Twoja cena") : miejsce, cena, s.wyb ? gdzie : ""].filter(Boolean).join(", ")}</small>`}</span><span class="v">${
    s.nie || !(s.eur > 0) ? "" : `<span>${s.srednia ? t("ok. {x}", { x: euro(s.koszt, 0) }) : euro(s.koszt, 0)}</span>`}${
    M.T.faza === "gotowe" ? `<button type="button" class="lk" data-zmien="${esc(idP(s))}" aria-label="${t("Zmień: {s}", { s: esc(nazwa) })}">${t("Zmień")}</button>` : ""}</span>${
    s.wyb ? `<button type="button" class="ib" data-bezt="${esc(s.kw)}" aria-label="${t("Usuń z planu: {s}", { s: esc(nazwa) })}">${IK.zamknij}</button>` : ""}</li>`;
}
/* pl = null: krótka trasa bez wybranych stacji, zostaje samo „Dodaj tankowanie” */
export function planH(M, pl) {
  const dodaj = M.T.faza === "gotowe" ? `<button type="button" class="btn m-wiecej m-dodajt" data-dodajt>${IK.plus}<span>${t("Dodaj tankowanie")}</span></button>` : "";
  if (!pl) return dodaj && `<section class="m-krotka">${dodaj}</section>`;
  const a = auto(M), r = pl.r, l = pl.l, zle = !r || r.brak, koniec = !zle && a.jest + r.litry - (M.T.l.km * a.l100) / 100, dr = pl.roz != null && Math.round(Math.abs(pl.roz));
  const pola = `<details class="m-auto" data-auto${zle ? " open" : ""}><summary><span>${
    t("Bak {b} l, w nim {j} l, pali {s} l/100 km", { b: lb(a.bak), j: lb(a.jest), s: lb(a.l100) })
    }</span></summary><div class="m-pola"><div><label for="m-bak">${t("Bak, litry")}</label><input class="in" id="m-bak" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.bak)}"></div><div><label for="m-l100">${t("Spalanie na 100 km")}</label><input class="in" id="m-l100" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.l100)}"></div></div>
      <label for="m-jest" class="m-ile"><span>${t("Teraz w baku")}</span><output id="m-jest-o">${lb(a.jest)} l</output></label><input type="range" class="m-suwak" id="m-jest" min="0" max="${a.bak}" step="1" value="${a.jest}" style="--p:${(100 * a.jest)
        / a.bak}%" aria-valuetext="${t("{n} litrów",
          { n: lb(a.jest) })}"><div class="m-skala" aria-hidden="true"><span>${t("pusty")}</span><span>½</span><span>${t("pełny")}</span></div></details>`;
  const okolo = r && r.postoje.some(s => s.srednia);
  const wynik = zle ? `<p class="pusto">${M.T.faza !== "gotowe" ? t("Układam plan…") : r ? t("Z tymi stacjami i tym bakiem nie dojedziesz do celu.")
    : t("Z tym bakiem nie da się ułożyć planu: na części trasy brakuje cen.")}</p>`
    : !r.postoje.length ? `<p class="m-suma"><b>${t("Starczy do celu")}</b><span>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</span></p>`
      : `<p class="m-suma"><b>${t("ok. {x}", { x: euro(r.koszt, 0) })}</b><span>${lb(r.litry, 0)} l, ${
      ile(r.postoje.length, "postój", "postoje", "postojów")}</span></p>`;
  const wrocA = M.wybraneT.length && M.T.l.km > 150
    ? `<div class="m-roz">${dr >= 1 ? `<p>${t(pl.roz > 0 ? "o {x} drożej niż plan automatyczny" : "o {x} taniej niż plan automatyczny", { x: euro(dr, 0) })}</p>` : ""
    }<button type="button" class="lk" data-autoplan>${t("Wróć do planu automatycznego")}</button></div>` : "";
  const drogaP = l.length
    ? `<ol class="m-droga"><li class="m-kon"><b>${esc(M.skad.n)}</b><small>${t("w baku {n} l", { n: lb(a.jest) })}</small></li>${
    l.map((s, i) => postojH(M, s, i)).join("")
    }<li class="m-kon"><b>${esc(M.cel.n)}</b>${zle ? "" : `<small>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</small>`}</li></ol>` : "";
  return `<section aria-labelledby="m-ph"><h3 id="m-ph" tabindex="-1">${t("Plan tankowania")}</h3>${wynik}${wrocA}${pola}${drogaP}${dodaj}${
    l.length ? `<p class="od m-pod">${okolo ? t("W baku zawsze zostaje co najmniej {n} l. Kwoty „ok.” są ze średnich krajowych.", { n: ZAPAS })
      : t("W baku zawsze zostaje co najmniej {n} l.", { n: ZAPAS })}</p>` : ""}</section>`;
}
/* cała trasa do nawigacji: stacje z planu, także zwykle tanie (sama średnia krajowa to nie miejsce), i punkty Przez */
export const doGoogle = (M, stacje, od) =>
  linkGoogle({ skad: M.skad, cel: M.cel, przez: M.przez.map((m, i) => ({ ...m, km: M.T.l.wezly[i + 1] })), stacje, od,
    bezStartu: !!M.skad.tu || (!!M.ja && odl([M.ja.lng, M.ja.lat], [M.skad.lng, M.skad.lat]) < 0.3) });
export const pominG = g =>
  g.pominiete.length ? `<p class="od m-gpod">${t("Google przyjmuje najwyżej {n} punkty, pominięto: {s}", { n: MAX_G, s: nazwy(g.pominiete) })}</p>` : "";
export function googleH(M, pl) {
  const g = doGoogle(M, M.T.faza === "gotowe" && pl
    ? pl.l.filter(s => !s.srednia || s.tania || s.wyb).map(s => ({ n: s.n, lat: s.lat, lng: s.lng, km: s.km, wyb: s.wyb })) : []);
  return `<div class="m-google"><a class="btn" id="m-google" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${t("Otwórz w Google Maps")}</a>${
    g.punkty.length ? `<p class="od m-gpod">${t("Po drodze: {s}", { s: nazwy(g.punkty) })}</p>` : ""}${pominG(g)}</div>`;
}
