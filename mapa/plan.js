/* Plan tankowania na trasie: policzPlan(M), planH(M) kawałki HTML, doGoogle(M) i googleH(M) link do nawigacji. Dane auta: auto.js, pasek trasy: pasek.js. */
import {
  miejscaPlanu, tanieDoPlanu, bezUlgi, planAwaryjny, planPrzezTanie, planZWybranymi, roznica, odl, zakresy, luka
} from "../droga.js";
import { wersjaG } from "../goog.js";
import { t, ile } from "../jezyk.js";
import { etapyGoogle, linkGoogle, MAX_APP, MAX_G } from "../link.js";
import { ONO, opcjeTankowania } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { pozycja } from "./arkusz.js";
import { autoH } from "./auto.js";
import { lb, euro, naklejka, kraj, stara, kiedyS, nazwy } from "./format.js";
import { mapyH, sredniaE, objazdT, poziomT } from "./kawalki.js";
import { kursTeraz } from "./pamiec.js";
import { pasekH } from "./pasek.js";
import { auto } from "./stan.js";
import { bezCenyG, idP, wybraneS, znakWyboru } from "./tankowanie.js";
import { przerzedz } from "./trasa.js";
import { bezCen, wszystkie, zObj } from "./zbior.js";

/* co nie zależy od paliwa w baku: miejsca do planu i stacje do podstawienia; liczone raz, bo suwak przelicza plan przy każdym ruchu */
function swiat(M, l100) {
  const k = JSON.stringify([M.T.id, l100, M.rodzaj, M.T.faza, !!M.T.osm, (M.T.rank || []).map(s => [s.key, s.eur]), kursTeraz("CHF"), !!M.sr, M.T.obj.size, wersjaG()]);
  if (M.planPam.sw?.k === k) return M.planPam.sw;
  const srE = k => { const e = sredniaE(M, k); return e < 99 ? e : 0; },
    st = wszystkie(M).map(s => zObj(M, s)),
    /* zmierzony objazd mówi więcej niż odległość od linii */
    z = przerzedz(st.filter(s => s.eur > 0).map(s => (s.szac ? s : { ...s, bok: Math.min(s.bok, s.objazd / 2.6) })), l100),
    m = [...miejscaPlanu(M.T.l, M.T.odc, z, M.T.osm || [], M.sr || {}, kursTeraz("CHF"))(M.rodzaj),
      ...tanieDoPlanu(bezCen(M).filter(s => s.poz < 0).map(s => ({ ...s, ono: ONO(s) })), srE)],
    blisko = st.filter(s => s.objazd <= (s.poz < 0 ? 10 : 5) && s.naKm < M.T.l.km - 0.05);
  /* pr: same prawdziwe stacje; m ma też średnie krajów w miejscach, gdzie nie ma żadnej */
  return { k, srE, m, pr: m.filter(s => s.n), bez: blisko.filter(s => !(s.eur > 0)), zCena: blisko.filter(s => s.eur > 0),
    kmy: M.T.osm && M.T.osmStan !== "blad" ? st.filter(s => s.bok <= 3).map(s => s.naKm) : null };
}
/* stacje na postój ze średnią krajową, od najlepszej: ta sama kolejność co w „Gdzie tankujesz?”, na końcu te z ceną */
function naPostoj(M, sw, s, z, l100) {
  const o = { km: s.km, od: z.od, max: z.do, litry: Math.max(10, s.litry), l100, srednia: k => sredniaE(M, k) }, w = l => opcjeTankowania(l, o);
  return [...w(sw.bez).slice(0, 12).map(c => ({ ...c, eur: sw.srE(c.kraj), srednia: true })), ...w(sw.zCena).slice(0, 4).map(c => ({ ...c, srednia: false }))];
}
/* o te stacje warto zapytać przy mierzeniu objazdów: po kilka na każdy postój bez ceny */
export function doZmierzenia(M) {
  const p = policzPlan(M);
  if (!p?.r0) return [];
  const z = zakresy(p.r0.postoje, p.o);
  return [...new Set(p.r0.postoje.flatMap((s, i) => (s.srednia ? naPostoj(M, p.sw, s, z[i], p.a.l100).filter(c => c.srednia).slice(0, 5).map(c => c.key) : [])))];
}
/* o ceny tych stacji pytamy Google: po 10 najlepszych na postój (na jedyny 15), razem najwyżej 32 (tyle dziennie mieści się w darmowym limicie Google), po równo na postoje */
export function doGooglePytan(M) {
  const p = policzPlan(M), l = p?.r?.postoje || [], z = l.length ? zakresy(l, p.o) : [], n = l.length < 2 ? 15 : 10,
    g = l.map((s, i) => opcjeTankowania(p.sw.bez.filter(bezCenyG), { km: s.km, od: z[i].od, max: z[i].do, litry: Math.max(10, s.litry), l100: p.a.l100, srednia: k => sredniaE(M, k) }).slice(0, n));
  return [...new Set(Array.from({ length: n }, (_, i) => g.map(x => x[i])).flat().filter(Boolean))].slice(0, 32);
}
export function policzPlan(M) {
  if (!M.T || !M.T.l || !M.T.odc || !["gotowe", "ceny"].includes(M.T.faza)) return null;
  const a = auto(M), sw = swiat(M, a.l100), wyb = wybraneS(M), k = JSON.stringify([a, wyb.map(s => [s.key, s.eur, s.objazd])]);
  if (M.planPam.sw !== sw || M.planPam.k !== k) {
    const o = { km: M.T.l.km, ...a }, r0 = bezUlgi(planAwaryjny(sw.pr, o) || planAwaryjny(sw.m, o)), oa = { ...o, dno: r0?.dno },
      ra = r0 && { ...planPrzezTanie(r0, (s, z) => naPostoj(M, sw, s, z, a.l100), oa), dno: r0.dno };
    /* dobrany postój też dostaje konkretną stację; kilometry liczą się tu od początku kawałka */
    const dopasuj = (x, od, so) => planPrzezTanie(bezUlgi(x),
      (s, z) => naPostoj(M, sw, { ...s, km: s.km + od }, { od: z.od + od, do: z.do + od }, a.l100).map(c => ({ ...c, naKm: c.naKm - od })).filter(c => c.naKm < so.km), so);
    const r = !wyb.length ? ra : planZWybranymi([...sw.pr, ...(ra ? ra.postoje : [])],
      wyb.map(s => ({ ...s, km: Math.min(s.naKm, o.km), eur: s.eur || sw.srE(s.kraj), srednia: !(s.eur > 0) })), o, dopasuj);
    const op = { ...o, dno: r?.dno }, z = r ? zakresy(r.postoje, op) : [];
    M.planPam = { sw, k, r0, r, a, o: op, auto: ra, roz: wyb.length ? roznica(r, ra) : null, luka: sw.kmy && luka(sw.kmy, o),
      /* l: postoje z zakresem `z` i wybrane nieosiągalne, tak jak na ekranie */
      l: r ? [...r.postoje.map((s, i) => ({ ...s, z: z[i] })), ...(r.nie || []).map(s => ({ ...s, nie: true }))].sort((x, y) => x.km - y.km) : [] };
  }
  return M.planPam;
}
/* „między 380. a 520. km”; zakres od startu albo szerokości punktu ma krótsze zdanie */
export function zakresT(z) {
  const od = Math.ceil(z.od), do_ = Math.floor(z.do);
  return do_ < 2 ? t("Zatankuj na początku trasy") : do_ - od < 3 ? t("Zatankuj około {k}. km", { k: Math.round(z.do) }) : od < 2 ? t("Zatankuj przed {k}. km", { k: do_ })
    : t("Zatankuj między {a}. a {b}. km", { a: od, b: do_ });
}
export function doPlanu(M, i) {
  pozycja(M, "pelny");
  const x = M.tresc.querySelectorAll(".m-droga [data-p]")[i];
  if (x) { M.tresc.scrollTop += x.getBoundingClientRect().top - M.tresc.getBoundingClientRect().top - 90; x.focus({ preventScroll: true }); }
}
const ocenaT = s => (s.poz < 0 ? t("zwykle tanio") : poziomT(s) || (s.poz === 0 ? t("przeciętnie") : t("bez ceny")));
/* jeden postój: zakres, stacja, ile dolać i z czym się dojedzie, na końcu szczegóły; cały wiersz otwiera wybór innej stacji */
function postojH(M, s, i) {
  const sama = !s.n, nazwa = sama ? kraj(s.kraj) : s.n,
    gdzie = s.objazd == null || sama ? "" : s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s),
    cena = s.srednia ? (s.eur > 0 ? t("średnia w kraju {c}", { c: euro(s.eur) }) : "") : `${euro(s.eur, 3)}${s.goog ? " (Google\u00a0Maps)" : ""}${stara(s) ? ", " + kiedyS(s) : ""}`,
    miejsce = sama || s.moja ? "" : [esc(s.m), esc(kraj(s.kraj))].filter(Boolean).join(", "),
    opis = [s.moja ? t("Twoja cena") : miejsce, s.srednia && !sama ? ocenaT(s) : "", gdzie, cena].filter(Boolean).join(", ");
  return `<li data-p="${i}" tabindex="-1"${s.wyb ? ` class="wyb"` : ""}>${naklejka(s.kraj)}${
    s.nie ? "" : `<span class="m-zk"><i aria-hidden="true"></i><span>${zakresT(s.z)}</span></span>`}<span class="m">${
    s.wyb ? `<span class="m-tw">${znakWyboru}<span>${t("Twój wybór")}</span></span>` : ""}<b>${ONO(s) ? `<span class="m-ono">${esc(nazwa)}</span>` : esc(nazwa)}</b><small>km ${Math.round(s.km)}${
    s.nie ? "" : ", " + t("dolej {n}", { n: `<strong>${lb(s.litry, 0)}\u00a0l</strong>` })}</small>${
    s.nie ? `<small class="m-nie">${t("Nie dojedziesz tu: za mało paliwa, a wcześniej nie ma gdzie dolać.")}</small>`
      : `<small${s.z.malo ? ` class="m-nie"` : ""}>${s.z.malo ? t("dojedziesz z ok. {n} l, poniżej zapasu", { n: lb(Math.max(0, s.z.przy), 0) })
        : t("dojedziesz z ok. {n} l", { n: lb(s.z.przy, 0) })}</small>`}<small>${opis}</small>${s.srednia && !sama && s.poz != null ? mapyH(s) : ""}</span><span class="v">${
    s.nie || !(s.eur > 0) ? "" : `<span>${s.srednia ? t("ok. {x}", { x: euro(s.koszt, 0) }) : euro(s.koszt, 0)}</span>`}${
    M.T.faza === "gotowe" ? `<button type="button" class="lk" data-zmien="${esc(idP(s))}" aria-label="${t("Zmień: {s}", { s: esc(nazwa) })}">${t("Zmień")}</button>` : ""}</span>${
    s.wyb ? `<button type="button" class="ib" data-bezt="${esc(s.kw)}" aria-label="${t("Usuń z planu: {s}", { s: esc(nazwa) })}">${IK.zamknij}</button>` : ""}</li>`;
}
/* ostrzeżenia, od najpilniejszego */
function ostrzezenia(M, pl) {
  const { a, r, luka: l } = pl, km = x => lb(x, 0), p = pl.l.find(s => !s.nie), gotowe = M.T.faza === "gotowe", out = [];
  if (p?.z.malo || (!r?.postoje.length && a.jest < a.zapas))
    out.push(`<p><b>${t("Zatankuj od razu, starczy na ok. {n} km.", { n: km((a.jest * 100) / a.l100) })}</b></p>${
      p && gotowe ? `<button type="button" class="btn maly" data-zmien="${esc(idP(p))}">${t("Najbliższe stacje")}</button>` : ""}`);
  if (l && gotowe && !(l.start && p?.z.malo && l.do - l.od <= ((a.bak - a.zapas) * 100) / a.l100))
    out.push(`<p>${t("Między {a}. a {b}. km nie ma stacji, a z zapasem dojedziesz najwyżej {n} km.",
      { a: km(l.od), b: km(l.do), n: km((Math.max(0, (l.start ? a.jest : a.bak) - a.zapas) * 100) / a.l100) })}</p>`);
  return out.map(x => `<div class="m-klopot m-ostrz">${x}</div>`).join("");
}
const zostanie = (M, pl) => pl.a.jest + pl.r.litry - (M.T.l.km * pl.a.l100) / 100;
const zle = pl => !pl.r || pl.r.brak;
function sumaH(M, pl) {
  if (!pl || (zle(pl) && M.T.faza !== "gotowe")) return `<p class="pusto">${t("Układam plan…")}</p>`;
  const r = pl.r;
  if (zle(pl)) return `<p class="pusto">${r ? t("Z tymi stacjami i tym bakiem nie dojedziesz do celu.")
    : pl.luka ? t("Z tym bakiem nie dojedziesz do celu.") : t("Z tym bakiem nie da się ułożyć planu: na części trasy brakuje cen.")}</p>`;
  return !r.postoje.length ? `<p class="m-suma"><b>${t("Starczy do celu")}</b><span>${t("zostanie ok. {n} l", { n: lb(zostanie(M, pl), 0) })}</span></p>`
    : `<p class="m-suma"><b>${t("ok. {x}", { x: euro(r.koszt, 0) })}</b><span>${lb(r.litry, 0)} l, ${ile(r.postoje.length, "postój", "postoje", "postojów")}</span></p>`;
}
/* jedno zdanie dla czytnika po zmianie danych auta */
export function planSlowem(M) {
  const pl = policzPlan(M), d = document.createElement("div"), p = pl?.l.find(s => !s.nie);
  d.innerHTML = [sumaH(M, pl).replace("</b>", "</b>, "), pl && ostrzezenia(M, pl), p && !p.z.malo ? zakresT(p.z) : ""].filter(Boolean).join(". ");
  d.querySelectorAll("button").forEach(b => b.remove());
  return d.textContent;
}
/* Kawałki widoku trasy: p1 kwota, auto dane auta, p2 reszta planu. Osobno, żeby zmiana litrów nie podmieniała suwaka pod palcem (arkusz.js) */
export function planH(M, pl) {
  const dodaj = M.T.faza === "gotowe" ? `<button type="button" class="btn m-wiecej m-dodajt" data-dodajt>${IK.plus}<span>${t("Dodaj tankowanie")}</span></button>` : "",
    l = pl ? pl.l : [], dr = pl?.roz != null && Math.round(Math.abs(pl.roz));
  const wrocA = pl && M.wybraneT.length && pl.auto?.postoje.length
    ? `<div class="m-roz">${dr >= 1 ? `<p>${t(pl.roz > 0 ? "o {x} drożej niż plan automatyczny" : "o {x} taniej niż plan automatyczny", { x: euro(dr, 0) })}</p>` : ""
    }<button type="button" class="lk" data-autoplan>${t("Wróć do planu automatycznego")}</button></div>` : "";
  const drogaP = l.length
    ? `${pasekH(M, l)}<ol class="m-droga"><li class="m-kon"><b>${esc(M.skad.n)}</b><small>${t("w baku {n} l", { n: lb(pl.a.jest) })}</small></li>${
    l.map((s, i) => postojH(M, s, i)).join("")
    }<li class="m-kon"><b>${esc(M.cel.n)}</b>${zle(pl) ? "" : `<small>${t("zostanie ok. {n} l", { n: lb(zostanie(M, pl), 0) })}</small>`}</li></ol>` : "";
  return { p1: `<h3 id="m-ph" tabindex="-1">${t("Plan tankowania")}</h3>${sumaH(M, pl)}`, auto: autoH(M),
    p2: `${pl ? ostrzezenia(M, pl) : ""}${wrocA}${drogaP}${googleH(M, pl)}${dodaj}${
      pl?.r?.postoje.some(s => s.srednia) ? `<p class="od m-pod">${t("Kwoty „ok.” są ze średnich krajowych.")}</p>` : ""}` };
}
/* z położenia telefonu Google rusza sam */
const bezStartu = M => !!M.skad.tu || (!!M.ja && odl([M.ja.lng, M.ja.lat], [M.skad.lng, M.skad.lat]) < 0.3);
const dane = M => ({ skad: M.skad, cel: M.cel, przez: M.przez.map((m, i) => ({ ...m, km: M.T.l.wezly[i + 1] })), bezStartu: bezStartu(M) });
/* z karty jednej stacji: przez nią do celu */
export const doGoogle = (M, stacje, od) => linkGoogle({ ...dane(M), stacje, od });
export const pominG = g =>
  g.pominiete.length ? `<p class="od m-gpod">${t("Google przyjmuje najwyżej {n} punkty, pominięto: {s}", { n: MAX_G, s: nazwy(g.pominiete) })}</p>` : "";
/* cała trasa z planem: jeden link ze wszystkimi postojami i drugi, który od razu rusza z aktualnego położenia. Gdyby Google uciął punkty, niżej etapy po 3 */
function googleH(M, pl) {
  const l = M.T.faza === "gotowe" && pl ? pl.l : [], st = l.filter(s => s.n && isFinite(s.lat)), bez = l.filter(s => !st.includes(s)),
    d = { ...dane(M), stacje: st.map(s => ({ n: s.n, lat: s.lat, lng: s.lng, km: s.km })) }, e = etapyGoogle({ ...d, max: MAX_APP }),
    male = st.length + M.przez.length > MAX_G ? etapyGoogle(d) : [],
    link = (url, kl, atr, tekst) => `<a class="btn${kl}"${atr} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${tekst}</a>`,
    etapy = (e, pri) => e.map((x, i) => link(x.url, pri && !i ? " pri" : "", ` data-etap="${i}"${pri && !i ? ` id="m-google"` : ""}`,
      e.length < 2 ? t("Otwórz w Google Maps") : `<span>${t("Etap {i}: {a} – {b}", { i: i + 1, a: esc(x.od.n), b: esc(x.do.n) })}</span>`)).join(""),
    /* bez punktu startowego Google bierze położenie telefonu i włącza prowadzenie */
    rusz = linkGoogle({ ...d, cel: e[0].do, stacje: e[0].punkty, przez: [], max: MAX_APP, bezStartu: true, rusz: true });
  return `<div class="m-google">${e.length > 1 ? `<h4>${t("Otwórz w Google Maps")}</h4>` : ""}${etapy(e, true)}${link(rusz.url, "", ` id="m-rusz"`, t("Ruszam stąd"))}${
    male.length > 1 ? `<details class="m-gmale"><summary>${t("Google ucina postoje? Otwórz etapami")}</summary>${etapy(male)}</details>` : ""}${
    st.length ? `<p class="od m-gpod">${ile(st.length, "postój", "postoje", "postojów")}: ${nazwy(st)}</p>` : ""}${
    M.przez.length ? `<p class="od m-gpod">${t("Po drodze: {s}", { s: nazwy(M.przez) })}</p>` : ""}${
    bez.length ? `<p class="m-gpod m-gbez">${t("Bez znanej stacji, więc nie ma ich w Google: {s}", { s: bez.map(s => `${esc(kraj(s.kraj))} km\u00a0${Math.round(s.km)}`).join(", ") })}</p>` : ""}</div>`;
}
