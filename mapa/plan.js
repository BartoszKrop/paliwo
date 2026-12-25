/* Plan tankowania na długiej trasie: policzPlan(M), planH(M), i link do nawigacji: doGoogle(M), googleH(M). */
import { miejscaPlanu, tanieDoPlanu, bezUlgi, planOszczedny, planPrzezTanie, odl } from "../droga.js";
import { t, ile } from "../jezyk.js";
import { linkGoogle, MAX_G } from "../link.js";
import { kosztS, ONO } from "../marki.js";
import { esc } from "../ui.js";
import { pozycja } from "./arkusz.js";
import { lb, li, euro, naklejka, kraj, stara, kiedyS, nazwy } from "./format.js";
import { sredniaE, objazdT } from "./kawalki.js";
import { kursTeraz } from "./pamiec.js";
import { auto, ZAPAS } from "./stan.js";
import { przerzedz } from "./trasa.js";
import { bezCen, wszystkie, zObj } from "./zbior.js";

/* zwykle tanie stacje na postój ze średnią krajową, od najlepszej */
export const taniePrzy = (M, s) => {
  const w = x => kosztS(x) + Math.abs(x.naKm - s.km) * 0.1;
  return bezCen(M).filter(x => x.poz < 0 && x.kraj === s.kraj && x.objazd <= 10 && Math.abs(x.naKm - s.km) <= 40).sort((a, b) => w(a) - w(b)).slice(0, 8);
};
export function policzPlan(M) {
  if (!M.T || !M.T.l || !M.T.odc || M.T.l.km <= 150 || !["gotowe", "ceny"].includes(M.T.faza)) return null;
  const a = auto(M), k = JSON.stringify([M.T.id, a, M.rodzaj, M.T.faza, !!M.T.osm, (M.T.rank || []).map(s => [s.key, s.eur]), kursTeraz("CHF"), !!M.sr, M.T.obj.size]);
  if (M.planPam.k !== k) {
    const z = przerzedz(wszystkie(M).filter(s => s.eur > 0).map(x => zObj(M, x)).map(s => (s.szac ? s : { ...s, bok: Math.min(s.bok, s.objazd / 2.6) })),
      a.l100), /* zmierzony objazd mówi więcej niż odległość od linii */
      m = [...miejscaPlanu(M.T.l, M.T.odc, z, M.T.osm || [], M.sr || {}, kursTeraz("CHF"))(M.rodzaj),
        ...tanieDoPlanu(bezCen(M).filter(s => s.poz < 0).map(s => ({ ...s, ono: ONO(s) })), k => { const e = sredniaE(M, k); return e < 99 ? e : 0; })];
    const o = { km: M.T.l.km, bak: a.bak, jest: a.jest, l100: a.l100, zapas: ZAPAS }, r0 = bezUlgi(planOszczedny(m, o));
    M.planPam = { k, r0, r: planPrzezTanie(r0, x => taniePrzy(M, x), o), a };
  }
  return M.planPam;
}
export function doPlanu(M, i) {
  pozycja(M, "pelny");
  const x = M.tresc.querySelectorAll(".m-droga [data-p]")[i];
  if (x) { M.tresc.scrollTop += x.getBoundingClientRect().top - M.tresc.getBoundingClientRect().top - 90; x.focus({ preventScroll: true }); }
}
export function planH(M, pl) {
  const a = auto(M), r = pl.r, ost = r && r.postoje.at(-1), koniec = r && a.jest + r.litry - (M.T.l.km * a.l100) / 100;
  const pola = `<details class="m-auto" data-auto${r ? "" : " open"}><summary><span>${
    t("Bak {b} l, w nim {j} l, pali {s} l/100 km", { b: lb(a.bak), j: lb(a.jest), s: lb(a.l100) })
    }</span></summary><div class="m-pola"><div><label for="m-bak">${t("Bak, litry")}</label><input class="in" id="m-bak" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.bak)}"></div><div><label for="m-l100">${t("Spalanie na 100 km")}</label><input class="in" id="m-l100" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(a.l100)}"></div></div>
      <label for="m-jest" class="m-ile"><span>${t("Teraz w baku")}</span><output id="m-jest-o">${lb(a.jest)} l</output></label><input type="range" id="m-jest" min="0" max="${a.bak}" step="1" value="${a.jest}" style="--p:${(100 * a.jest)
        / a.bak}%" aria-valuetext="${t("{n} litrów",
          { n: lb(a.jest) })}"><div class="m-skala" aria-hidden="true"><span>${t("pusty")}</span><span>½</span><span>${t("pełny")}</span></div></details>`;
  const wynik = !r ? `<p class="pusto">${M.T.faza !== "gotowe" ? t("Układam plan…") : t("Z tym bakiem nie da się ułożyć planu: na części trasy brakuje cen.")}</p>`
    : !r.postoje.length ? `<p class="m-suma"><b>${t("Starczy do celu")}</b><span>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</span></p>`
      : `<p class="m-suma"><b>${t("ok. {x}", { x: euro(r.koszt, 0) })}</b><span>${lb(r.litry, 0)} l, ${
      ile(r.postoje.length, "postój", "postoje", "postojów")}</span></p>`;
  const drogaP = r && r.postoje.length
    ? `<ol class="m-droga"><li class="m-kon"><b>${esc(M.skad.n)}</b><small>${t("w baku {n} l", { n: lb(a.jest) })}</small></li>${
    r.postoje.map((s, i) =>
      `<li data-p="${i}" tabindex="-1">${naklejka(s.kraj)}<span class="m"><b>${
        s.tania ? (ONO(s) ? `<span class="m-ono">${esc(s.n)}</span>` : esc(s.n)) : s.srednia ? esc(kraj(s.kraj)) : esc(s.n)
        }</b><small>km ${Math.round(s.km)}, ${t("dolej {n}", { n: `<strong>${lb(s.litry, 0)}\u00a0l</strong>` })}</small>${
          s.tania ? `<small>${[esc(s.m), esc(kraj(s.kraj)), t("zwykle tanio"), s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s)].filter(Boolean)
            .join(", ")}</small>` : ""
          }<small>${s.srednia ? t("średnia w kraju {c}", { c: euro(s.eur) })
            : `${s.moja ? t("Twoja cena") : esc([s.m, kraj(s.kraj)].filter(Boolean).join(", "))}, ${euro(s.eur, 3)}${stara(s) ? ", " + kiedyS(s) : ""}`
          }</small></span><span class="v">${s.srednia ? t("ok. {x}", { x: euro(s.koszt, 0) }) : euro(s.koszt, 0)}</span></li>`).join("")
    }<li class="m-kon"><b>${esc(M.cel.n)}</b><small>${t("zostanie ok. {n} l", { n: lb(koniec, 0) })}</small></li></ol>` : "";
  return `<section aria-labelledby="m-ph"><h3 id="m-ph">${t("Plan tankowania")}</h3>${wynik}${pola}${drogaP}${
    ost ? `<p class="od m-pod">${t("W baku zawsze zostaje co najmniej {n} l. Kwoty „ok.” są ze średnich krajowych.", { n: ZAPAS })}</p>` : ""}</section>`;
}
/* cała trasa do nawigacji: stacje z planu, także zwykle tanie (sama średnia krajowa to nie miejsce), i punkty Przez */
export const doGoogle = (M, stacje, od) =>
  linkGoogle({ skad: M.skad, cel: M.cel, przez: M.przez.map((m, i) => ({ ...m, km: M.T.l.wezly[i + 1] })), stacje, od,
    bezStartu: !!M.skad.tu || (!!M.ja && odl([M.ja.lng, M.ja.lat], [M.skad.lng, M.skad.lat]) < 0.3) });
export const pominG = g =>
  g.pominiete.length ? `<p class="od m-gpod">${t("Google przyjmuje najwyżej {n} punkty, pominięto: {s}", { n: MAX_G, s: nazwy(g.pominiete) })}</p>` : "";
export function googleH(M, pl) {
  const g = doGoogle(M, M.T.faza === "gotowe" && pl && pl.r
    ? pl.r.postoje.filter(s => !s.srednia || s.tania).map(s => ({ n: s.n, lat: s.lat, lng: s.lng, km: s.km })) : []);
  return `<div class="m-google"><a class="btn" id="m-google" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${t("Otwórz w Google Maps")}</a>${
    g.punkty.length ? `<p class="od m-gpod">${t("Po drodze: {s}", { s: nazwy(g.punkty) })}</p>` : ""}${pominG(g)}</div>`;
}
