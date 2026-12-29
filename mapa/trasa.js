/* Zakładka „W trasie”: jedz(M) liczy trasę, potem stacje, objazdy i ranking; wTrasie(M) zwraca listę. */
import { daneTrasa, daneObszar } from "../dane.js";
import { klucz, granice, droga, odcinki, stacjeAT, osmTrasa, krajPunktu, objazdy, ranking } from "../droga.js";
import { t } from "../jezyk.js";
import { kandydaci, grupuj, rozloz } from "../marki.js";
import { kraje } from "../stacje.js";
import { esc } from "../ui.js";
import { odswiez } from "./arkusz.js";
import { czek, kraj, kmT, naklejka, euro, czas, lb } from "./format.js";
import {
  wierszB, objazdT, poziomT, ILE, grupa, ocenaOd, naglowek, offline, klopoty, klopot, panelKrajow, zrodla, wierszS,
  zrodlo
} from "./kawalki.js";
import { blisko, komorka } from "./okolica.js";
import { OBJ, kurs, TRASY, KOMORKI, SWIEZE, poznaj, PRZY, kursTeraz } from "./pamiec.js";
import { policzPlan, doGooglePytan, doZmierzenia, planH } from "./plan.js";
import { obejmij, widac, wPolu } from "./podklad.js";
import { zyje, auto } from "./stan.js";
import { cenyG, pilnujWybranych, zmianaCelu } from "./tankowanie.js";
import { klucz as kluczG } from "../goog.js";
import { stacjeNKTrasa, klucz as kluczNK, NK } from "../nk.js";
import { bezCen, wszystkie, przyTrasie, zObj, Z_CENAMI, maDane } from "./zbior.js";

export const LITRY = 30;
export async function jedz(M) {
  const my = ++M.seq, ok = () => my === M.seq && zyje(M) && M.tryb === "trasa";
  if (!M.cel || !M.rodzaj) return;
  zmianaCelu(M);
  const id = [M.skad, ...M.przez, M.cel].map(klucz).join(";"), r = M.rodzaj;
  const tr = M.T = { id, przez: M.przez, faza: "trasa", osmStan: "czeka", at: "", objStan: "czeka", obj: OBJ.get(id) || new Map() };
  OBJ.set(id, tr.obj); M.wiecejG = {};
  M.wiecej = M.ruszyl = false;
  odswiez(M);
  const swiat = Promise.all([granice().then(g => (M.gr = g)).catch(() => null), srednie(M), kurs("CHF"), ...(kluczNK() ? ["PLN", "CZK"].map(kurs) : [])]);
  try { tr.l = TRASY.get(id) || (await droga(M.skad, M.cel, M.przez)); TRASY.set(id, tr.l); }
  catch (e) { await swiat; if (ok()) { tr.faza = "blad"; tr.blad = e.message; odswiez(M); obejmij(M, [M.skad, ...M.przez, M.cel].map(m => [m.lng, m.lat])); } return; }
  if (!ok()) return;
  tr.faza = "ceny";
  pilnujWybranych(M, tr);
  odswiez(M);
  obejmij(M, tr.l.pts);
  await swiat;
  if (!ok()) return;
  tr.odc = M.gr ? odcinki(M.gr, tr.l) : [];
  odswiez(M);
  /* ceny: wzdłuż austriackich odcinków i wokół startu (przed wyjazdem często warto zjechać kawałek w bok) */
  const at = tr.odc.some(o => o.kraj === "AT"), pam = "t" + r + id, swieze = KOMORKI.get(pam);
  let dobrze = true;
  const zDane = pobierzStacje(M, tr, ok);
  if (at && !(swieze && Date.now() - swieze.at < SWIEZE)) {
    const l = await stacjeAT(tr.l, tr.odc, r);
    if (l.length) { poznaj(r, l); KOMORKI.set(pam, { at: Date.now() }); } else dobrze = false;
  }
  if (!ok()) return;
  const zNK = kluczNK() ? Object.keys(NK).filter(k => tr.odc.some(o => o.kraj === k)) : [];
  if (zNK.length) {
    const { l, blad } = await stacjeNKTrasa(tr.l, tr.odc, r, zNK);
    for (const k of zNK) poznaj(r, l.filter(s => s.kraj === k), Date.now(), k);
    if (blad) dobrze = false;
  }
  if (!ok()) return;
  if (blisko(M, M.skad.lat, M.skad.lng, 0.2)) dobrze = (await komorka(M, M.skad.lat, M.skad.lng)) && dobrze;
  if (!ok()) return;
  await Promise.race([zDane, czek(9000)]);
  if (!ok()) return;
  M.ec.blad = !dobrze;
  tr.at = dobrze ? "" : "blad";
  await policzRanking(M, tr, ok);
  if (!ok()) return;
  tr.faza = "gotowe";
  odswiez(M);
  policzObjazdy(M, tr, ok);
  /* najtańsza bywa poza trasą: ma być widać i ją */
  const n = tr.rank && tr.rank[0], v = widac(M);
  if (n && !M.ruszyl && M.widok === "lista" && !wPolu(n, { ...v, n: v.n - (v.n - v.s) * 0.15 })) obejmij(M, [...tr.l.pts, [n.lng, n.lat]]);
}
/* stacje z danych do 3 km od trasy i, dla cen, wokół startu; Overpass w zapasie już nie wstrzymuje rankingu */
async function pobierzStacje(M, tr, ok) {
  tr.osmStan = "trwa";
  try {
    const [l, st] = await Promise.all([daneTrasa(tr.l, 3), daneObszar(M.skad.lat - 0.2, M.skad.lng - 0.3, M.skad.lat + 0.2, M.skad.lng + 0.3).catch(() => [])]),
      k = new Set(l.map(s => s.id));
    for (const s of l) PRZY.set(tr.id + klucz(s), { naKm: s.naKm, bok: s.bok });
    tr.osm = [...l, ...st.filter(s => !k.has(s.id) && (s.ceny.p || s.ceny.d))];
    tr.osmStan = "";
    policzObjazdy(M, tr, ok);
  } catch { zapasTrasy(M, tr, ok); }
}
async function zapasTrasy(M, tr, ok) {
  try { const l = await osmTrasa(tr.l); tr.osm = l.map(s => ({ ...s, kraj: M.gr ? krajPunktu(M.gr, [s.lng, s.lat]) : "" })); tr.osmStan = "zapas"; }
  catch { tr.osmStan = "blad"; }
  if (ok()) odswiez(M);
  policzObjazdy(M, tr, ok);
}
/* prawdziwy objazd stacji bez ceny: jedno zapytanie na trasę, o wybrane po całej drodze i te przy postojach z planu */
async function policzObjazdy(M, tr, ok) {
  if (!ok() || tr.faza !== "gotowe" || !tr.osm || tr.objStan !== "czeka") return;
  tr.objStan = "trwa"; M.pam = null;
  const l = bezCen(M), zPlanu = doZmierzenia(M).map(k => wszystkie(M).find(s => s.key === k)).filter(Boolean).map(s => l.find(x => x.key === s.key) || zObj(M, s)),
      k = kandydaci(l, tr.l.km, 66, zPlanu).filter(s => !tr.obj.has(s.key));
  if (k.length) (await objazdy(M.skad, M.cel, k, tr.przez, tr.l.wezly)).forEach(s => { if (!s.szac) tr.obj.set(s.key, s.objazd); });
  tr.objStan = "";
  if (!ok()) return;
  odswiez(M);
  await cenyGoogle(M, tr, ok);
}
/* ceny wybranych stacji: raz na trasę, dopiero gdy plan zna prawdziwe objazdy */
async function cenyGoogle(M, tr, ok) {
  const l = kluczG() ? doGooglePytan(M) : [];
  if (!l.length) return;
  tr.goog = "trwa"; odswiez(M);
  tr.bladG = await cenyG(M, l);
  tr.goog = "";
  if (ok()) await policzRanking(M, tr, ok);
}
export async function policzRanking(M, tr, ok = () => M.T === tr && zyje(M)) {
  M.pam = null;
  const a = auto(M), k = wszystkie(M).filter(s => s.eur > 0).map(s => ({ ...s, ...przyTrasie(M, s) })).filter(s => s.bok <= 25)
    .sort((x, y) => x.eur * (1 + (x.bok * 2.6 * a.l100) / 100 / LITRY) - y.eur * (1 + (y.bok * 2.6 * a.l100) / 100 / LITRY)).slice(0, 12);
  tr.rank = ranking(k.map(s => ({ ...s, objazd: s.bok * 2.6, szac: true })), LITRY, a.l100);
  if (ok()) odswiez(M);
  const kl = k.map(s => s.key).join(";");
  if (!k.length) return;
  if (k.some(s => !tr.obj.has(s.key)) && tr.klucze !== kl) {
    tr.klucze = kl;
    (await objazdy(M.skad, M.cel, k, tr.przez, tr.l.wezly)).forEach(s => { if (!s.szac) tr.obj.set(s.key, s.objazd); });
  }
  tr.rank = ranking(k.map(s => (tr.obj.has(s.key) ? { ...s, objazd: tr.obj.get(s.key) } : { ...s, objazd: s.bok * 2.6, szac: true })), LITRY, a.l100);
  if (ok()) odswiez(M);
}
/* na długiej trasie setki stacji z ceną: na każde 15 km zostaje najtańsza (z dojazdem); własne ceny zawsze */
export const przerzedz = (l, l100) => {
  const k = new Map(), koszt = s => s.eur * (1 + (s.bok * 2.6 * l100) / 100 / LITRY);
  for (const s of l) if (s.bok <= 3) { const x = s.moja ? "m" + s.key : s.kraj + Math.floor(s.naKm / 15), y = k.get(x); if (!y || koszt(s) < koszt(y)) k.set(x, s); }
  return [...k.values()];
};
export const srednie = async (M) => { if (!M.sr) try { M.sr = await kraje(); } catch {} return M.sr; };
function bezCenTrasa(M) {
  const l = bezCen(M);
  if (!l.length) return "";
  const g = grupuj(l), km = M.T.l.km, czeka = M.T.faza !== "gotowe" || M.T.objStan;
  if (!g.t.length && !g.p.length && !g.z.length) return "";
  const tanie = M.tylkoTanie && g.t.length,
    w = s => wierszB(s, [`km\u00a0${Math.round(s.naKm)}`, esc(kraj(s.kraj)), s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s), poziomT(s)]);
  const gr1 = (k, tyt) => { const n = ILE[M.wiecejG[k] || 0]; return grupa(k, tyt, g[k], rozloz(g[k], n, km, M.wiecejG[k] ? 0 : Math.min(5, km / 20)), w); };
  return `<section class="m-bez" aria-labelledby="m-bh"><h3 id="m-bh">${t("Bez cen na żywo")}</h3>${ocenaOd()}${
    czeka ? `<p class="pusto">${t("Sprawdzam objazdy…")}</p>`
      : `${g.t.length && (g.p.length || g.z.length)
      ? `<div class="m-filtr" role="group" aria-label="${t("Pokaż stacje")}"><button type="button" data-tt="1" aria-pressed="${!!tanie}"><span>${t("Tanie")}</span></button><button type="button" data-tt="0" aria-pressed="${!tanie}"><span>${t("Wszystkie")}</span></button></div>` : ""
      }${gr1("t", t("Lekki zjazd, zwykle tanio"))}${tanie ? "" : gr1("p", t("Przy samej trasie")) + gr1("z", t("Lekki zjazd"))}`}</section>`;
}
export function wTrasie(M) {
  if (!M.T || M.T.faza === "trasa") return { nag: naglowek(t("Liczę trasę…")), tresc: `${offline()}<div class="m-szukam"></div>${klopoty(M)}`, stan: "" };
  if (M.T.faza === "blad")
    return { nag: naglowek(t("Nie ma trasy")),
      tresc: offline() + klopot(M.T.blad, "trasa") + klopoty(M)
        + panelKrajow(M, [...new Set([M.gr && krajPunktu(M.gr, [M.skad.lng, M.skad.lat]), M.cel.kraj].filter(Boolean))].map(k => [k]))
        + zrodla(), stan: M.T.blad };
  const l = M.T.rank || [], limit = M.wiecej ? 12 : 4, pl = policzPlan(M), odc = new Map();
  for (const o of M.T.odc || []) { const x = odc.get(o.kraj); if (x) x.km += o.do - o.od; else odc.set(o.kraj, { od: o.od, km: o.do - o.od }); }
  const kr = [...odc].map(([k, o]) => [k, kmT(o.km)]);
  /* porównanie z najtańszą średnią w krajach bez cen stacji */
  const sred = [...odc.keys()].filter(k => !Z_CENAMI.includes(k))
    .map(k => { const x = M.sr && M.sr[k]; return { k, eur: x && x[M.rodzaj] ? x[M.rodzaj] * kursTeraz(x.cu) : 0 }; }).filter(x => x.eur)
    .sort((a, b) => a.eur - b.eur)[0],
    roz = sred && l[0] ? (sred.eur - l[0].razem) * LITRY : 0,
    por = Math.abs(roz) >= 1 && M.T.l.km <= 150
      ? `<p class="m-por">${naklejka(sred.k)}<span>${
      t(roz > 0 ? "{k} średnio: {c}, czyli drożej o {r}" : "{k} średnio: {c}, czyli taniej o {r}",
        { k: esc(kraj(sred.k)), c: euro(sred.eur * LITRY), r: `<b>${euro(Math.abs(roz))}</b>` })}</span></p>` : "";
  const rk = l.length ? `<h3>${t("Najtaniej z objazdem")}</h3><p class="od">${t("Razem: {n} l i paliwo na dojazd do stacji", { n: LITRY })
  }</p><div class="pylon">${
    l.slice(0, limit).map((s, i) =>
      wierszS(s, !i, [esc(s.m), s.naKm < 1 ? t("przy starcie") : "km\u00a0" + Math.round(s.naKm), s.objazd < 0.3 ? t("po drodze") : objazdT(s), ...zrodlo(s)],
        t("razem {c}", { c: `<strong>${euro(s.razem * LITRY)}</strong>` }))).join("")
    }</div>${l.length > limit ? `<button type="button" class="btn m-wiecej" data-wiecej>${t("Pokaż wszystkie ({n})", { n: l.length })}</button>` : ""}${por}`
    : M.T.faza !== "gotowe" ? `<div class="m-szukam"><p class="pusto">${t("Szukam cen po drodze…")}</p></div>`
    : M.T.at === "blad" ? "" : `<p class="pusto">${t("Przy tej trasie nie ma stacji z ceną.")}</p>`;
  const plan = planH(M, pl), cz = { p1: plan.p1, p2: plan.p2,
    p0: `${M.uwaga ? `<p class="od m-uwaga">${esc(M.uwaga)}</p>` : ""}${offline()}${
      M.T.at === "blad" ? klopot(l.length ? t("Nie udało się odświeżyć wszystkich cen.") : t("Nie udało się pobrać cen stacji."), "trasa") : ""}${
      M.T.bladG ? klopot(M.T.bladG) : M.T.goog ? `<p class="od" role="status">${t("Sprawdzam ceny w Google…")}</p>` : ""}`,
    p3: `${rk}${klopoty(M)}${bezCenTrasa(M)}${panelKrajow(M, kr)}${
      M.T.osmStan === "blad" ? klopot(t("Nie udało się pobrać listy stacji."), "osm")
        : M.T.osmStan === "zapas" && [...odc.keys()].some(maDane) ? klopot(t("Nie udało się pobrać cen stacji."), "osm") : ""}${zrodla()}` };
  return {
    nag: naglowek(`${kmT(M.T.l.km)}, ${czas(M.T.l.min)}`, M.T.faza === "ceny" ? t("Szukam cen po drodze…") : ""),
    tresc: `<div id="m-p0">${cz.p0}</div><section aria-labelledby="m-ph"><div id="m-p1">${cz.p1}</div>${plan.auto}<div id="m-p2">${cz.p2}</div></section><div id="m-p3">${cz.p3}</div>`,
    cz,
    stan: M.T.faza !== "gotowe" ? "" : `${t("Trasa {k} km.", { k: lb(M.T.l.km, 0) })} ${l[0] ? t("Najtaniej: {s}", { s: l[0].n }) : t("Brak stacji z ceną")}`
  };
}
