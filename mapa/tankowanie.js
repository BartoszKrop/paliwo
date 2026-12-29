/* Własny wybór tankowania: opcjeH(M) stacje do wyboru na postój, suwakH(M) miejsce na trasie, wybraneS(M) stacje wiążące plan, tankujH(M, s) przycisk na karcie, klikT(M, x) kliknięcia. */
import { ileDolac, klucz, objazdy, odl, punkt, wBaku } from "../droga.js";
import { pobierzG } from "../goog.js";
import { t } from "../jezyk.js";
import { ONO, bardzoDrogo, opcjeTankowania } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { odswiez } from "./arkusz.js";
import { otworz } from "./czynnosci.js";
import { cenaE, czek, kraj, lb, sel } from "./format.js";
import { klopot, mapyH, naglowek, objazdT, ocenaOd, sredniaE, zrodlo } from "./kawalki.js";
import { zakresyH } from "./pasek.js";
import { policzPlan, zakresT } from "./plan.js";
import { kurs } from "./pamiec.js";
import { obejmij } from "./podklad.js";
import { auto, zyje } from "./stan.js";
import { opisz, przyTrasie, wszystkie, zObj } from "./zbior.js";

/* M.tank = { km, litry, z: { od, do } zakres postoju z planu (własne tankowanie go nie ma), max: dokąd starczy paliwa, zast: klucz zastępowanej wybranej stacji, teraz: klucz stacji, która jest w planie,
   wlasne: z suwaka, ile: ile pokazać, blad: kłopot z cenami Google, l: klucze w ustalonej kolejności (null = jeszcze sprawdzam), skrol } */
const NA_RAZ = 8, PYTAJ = 40, GOOGLE = 10;
export const znakWyboru = `<svg class="m-ptak" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>`;
export const idP = s => s.key || "km" + Math.round(s.km);

/* ta sama stacja bywa w danych dwa razy, z ceną i bez, kilkadziesiąt metrów od siebie */
const ta = (a, b) => a.key === b.key || odl([a.lng, a.lat], [b.lng, b.lat]) < 0.08;
export const wybraneS = (M) => M.wybraneT.map(w => {
  const l = wszystkie(M), s = l.find(x => x.key === w.key) || l.find(x => ta(x, w)) || opisz(M, { ...w, cena: null });
  return { ...zObj(M, s), wyb: true, kw: w.key };
});
export function zmianaCelu(M) {
  const k = klucz(M.skad) + ";" + klucz(M.cel);
  if (M.wybraneDla !== k) M.wybraneT = [];
  M.wybraneDla = k; M.tank = null;
  if (["opcje", "suwak"].includes(M.widok)) M.widok = "lista";
  if (M.widok === "stacja") M.wroc = "";
}
/* po zmianie punktów „Przez” zostają tylko stacje, które nadal są przy trasie */
export function pilnujWybranych(M, tr) {
  const poza = M.wybraneT.filter(w => w.tid !== tr.id && przyTrasie(M, w).bok > 5);
  M.wybraneT = M.wybraneT.filter(w => !poza.includes(w)).map(w => ({ ...w, tid: tr.id }));
  if (poza.length) M.uwaga = M.zapowiedz = t("Usunięto z planu, bo jest za daleko od nowej trasy: {s}", { s: poza.map(w => w.n).join(", ") });
}

/* ---------- lista opcji ---------- */
const planT = (M) => { const p = policzPlan(M); return p && p.r ? p.r.postoje : []; };
const doCelu = (M, km) => ((M.T.l.km - km) * auto(M).l100) / 100 + auto(M).zapas;
function zasieg(M, km) {
  const a = auto(M), p = planT(M).filter(s => s.km < km - 0.01).at(-1);
  return p ? p.km + ((a.bak - a.zapas) * 100) / a.l100 : (Math.max(0, a.jest - (policzPlan(M)?.o.dno ?? a.zapas)) * 100) / a.l100;
}
function szukaj(M) {
  const k = M.tank, wPlanie = policzPlan(M)?.l || [], st = wszystkie(M).map(s => zObj(M, s))
    .filter(s => s.bok <= 12 && (k.z ? s.naKm >= k.z.od - 0.01 : Math.abs(s.naKm - k.km) <= 140) && !wPlanie.some(p => p.key && p.key !== k.teraz && ta(p, s)));
  return opcjeTankowania(st, { km: Math.min(k.km, k.max), od: k.z?.od, max: k.max, litry: Math.max(10, k.litry), l100: auto(M).l100, srednia: x => sredniaE(M, x) });
}
export function opcje(M) {
  if (!M.tank?.l) return [];
  const m = new Map(wszystkie(M).map(s => [s.key, s]));
  return M.tank.l.map(k => m.get(k)).filter(Boolean).map(s => zObj(M, s));
}
/* o te można zapytać Google: kraj bez państwowych cen i nie ma żadnej innej ceny */
export const bezCenyG = s => s.poz != null && !(s.cena > 0);
export async function cenyG(M, st) {
  const blad = await pobierzG(st);
  await Promise.all(["CHF", "PLN", "CZK", "HUF"].filter(c => st.some(s => ({ CHF: "CH LI", PLN: "PL", CZK: "CZ", HUF: "HU" })[c].includes(s.kraj || "?"))).map(kurs));
  M.pam = null;
  return blad;
}
async function otworzOpcje(M, k) {
  const tr = M.T;
  if (M.widok === "lista") M.pamSkrol = M.tresc.scrollTop;
  M.tank = k = { ile: NA_RAZ, skrol: 0, ...k, l: null };
  M.widok = "opcje"; M.wybrana = null; M.poz = "pol";
  odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
  const aktualne = () => zyje(M) && M.T === tr && M.tank === k, brak = szukaj(M).slice(0, PYTAJ).filter(s => !tr.obj.has(s.key));
  if (brak.length) {
    const p = objazdy(M.skad, M.cel, brak, tr.przez, tr.l.wezly).then(l => { for (const s of l) if (!s.szac) tr.obj.set(s.key, s.objazd); });
    /* spóźniona odpowiedź poprawia same liczby: kolejność nie zmienia się pod palcem */
    p.then(() => aktualne() && k.l && odswiez(M));
    await Promise.race([p, czek(3500)]);
    if (!aktualne()) return;
  }
  const g = cenyG(M, szukaj(M).filter(bezCenyG).slice(0, GOOGLE)).then(b => { k.blad = b; });
  g.then(() => aktualne() && k.l && odswiez(M));
  await Promise.race([g, czek(6000)]);
  if (!aktualne()) return;
  k.l = szukaj(M).map(s => s.key);
  odswiez(M);
  if (M.widok === "opcje") pokazOpcje(M);
}
const pokazOpcje = (M) => {
  const l = opcje(M).slice(0, M.tank.ile);
  if (l.length) obejmij(M, [...l.map(s => [s.lng, s.lat]), ...(M.tank.z ? [punkt(M.T.l, M.tank.z.od), punkt(M.T.l, M.tank.z.do)] : [punkt(M.T.l, Math.min(M.tank.km, M.tank.max))])], 12);
};
const slowo = s => (bardzoDrogo(s) ? t("bardzo drogo") : s.poz < 0 ? t("zwykle tanio") : s.poz > 0 ? t("zwykle drogo") : s.poz === 0 ? t("przeciętnie") : t("bez ceny"));
function wierszO(M, s, naj) {
  const k = M.tank, c = s.eur > 0, opis = [esc(s.m), "km\u00a0" + Math.round(s.naKm), s.objazd < 0.3 && !s.szac ? t("po drodze") : objazdT(s), s.mop ? t("przy autostradzie") : "",
    ...(c ? zrodlo(s) : [])].filter(Boolean).join(", ");
  return `<div class="${c ? "stacja" : "m-opc"}${naj && c ? " naj" : ""}"><button type="button" data-opcja="${esc(s.key)}"><span class="m">${
    naj ? `<span class="m-pod1">${t("Najlepsza propozycja")}</span>` : ""}${s.key === k.teraz ? `<span class="m-teraz">${t("Teraz w planie")}</span>` : ""}<b>${
    ONO(s) ? `<span class="m-ono">${esc(s.n)}</span>` : esc(s.n)}</b><small>${opis}</small></span>${
    c ? cenaE(s.eur) : `<span class="m-slowo${s.poz < 0 ? " tanio" : ""}">${slowo(s)}</span>`}</button><button type="button" class="ib" data-info="${esc(s.key)}" aria-label="${
    t("Szczegóły: {s}", { s: esc(s.n) })}">${IK.strzalka}</button>${c || s.poz == null ? "" : mapyH(s)}</div>`;
}
export function opcjeH(M) {
  const k = M.tank, l = opcje(M), w = l.slice(0, k.ile), a = w.filter(s => s.eur > 0), b = w.filter(s => !(s.eur > 0)), rz = s => wierszO(M, s, s === l[0]);
  return {
    nag: naglowek(t("Gdzie tankujesz?"), `${k.z ? zakresT(k.z) : t("około {k}. km", { k: Math.round(k.km) })}, ${t("dolej ok. {n} l", { n: lb(k.litry, 0) })}`, true),
    tresc: !k.l ? `<div class="m-szukam"><p class="pusto">${t("Sprawdzam objazdy…")}</p></div>`
      : !l.length ? `<p class="pusto">${t("W zasięgu paliwa w baku nie ma tu żadnej stacji.")}</p>`
        : `${k.blad ? klopot(k.blad) : ""}${a.length ? `<div class="pylon m-opcje">${a.map(rz).join("")}</div>` : ""}${
        b.length ? `<div class="m-bez">${a.length ? `<h4>${t("Bez cen na żywo")}</h4>` : ""}${ocenaOd()}<div class="panel m-opcje">${b.map(rz).join("")}</div></div>` : ""}${
        l.length > w.length ? `<button type="button" class="btn m-wiecej" data-wiecejo>${t("Pokaż więcej")}</button>` : ""}`,
    stan: !k.l ? "" : l.length ? t("Najlepsza propozycja: {s}", { s: l[0].n }) : t("W zasięgu paliwa w baku nie ma tu żadnej stacji.")
  };
}

/* ---------- suwak: miejsce na trasie ---------- */
const krajKm = (M, km) => kraj((M.T.odc || []).find(o => km <= o.do + 0.01)?.kraj || "");
function opisKm(M, km) {
  const l = wBaku(planT(M), km, auto(M));
  return { gdzie: [`km\u00a0${Math.round(km)}`, krajKm(M, km)].filter(Boolean).join(", "),
    bak: l > 0.5 ? t("w baku zostanie tu ok. {n} l", { n: lb(l, 0) }) : t("bez tankowania tu nie dojedziesz"), malo: l < auto(M).zapas };
}
export function suwakH(M) {
  const km = M.tank.km, max = Math.floor(M.T.l.km), o = opisKm(M, km), krok = (d, naz) =>
    `<button type="button" class="ib" data-krok="${d}" aria-label="${naz}">${IK.strzalka}</button>`;
  return {
    nag: naglowek(t("Gdzie chcesz zatankować?"), "", true),
    tresc: `<label for="m-gdzie" class="m-gdzie"><b id="m-gk">${esc(o.gdzie)}</b><span id="m-gb"${o.malo ? ` class="malo"` : ""}>${o.bak}</span></label>
      <div class="m-krok">${krok(-5, t("5 km wcześniej"))}<input type="range" class="m-suwak" id="m-gdzie" min="0" max="${max}" step="1" value="${km}" style="--p:${(100 * km) / max}%" aria-valuetext="${
      esc(o.gdzie)}, ${o.bak}">${krok(5, t("5 km dalej"))}</div>
      ${planT(M).length ? `<div class="m-podsuw" aria-hidden="true">${zakresyH(M, policzPlan(M).l)}</div><p class="m-legenda"><i aria-hidden="true"></i><span>${t("tu trzeba zatankować według planu")}</span></p>` : ""}
      <div class="m-skala" aria-hidden="true"><span>${esc(M.skad.n)}</span><span>${esc(M.cel.n)}</span></div>
      <button type="button" class="btn pri m-wiecej" data-pokaz>${t("Pokaż stacje w pobliżu")}</button>`, stan: ""
  };
}
/* w trakcie przesuwania zmieniają się tylko napisy i znacznik, bez rysowania wszystkiego od nowa */
export function suwaj(M, km) {
  const i = sel("#m-gdzie"), o = opisKm(M, (M.tank.km = Math.max(0, Math.min(+i.max, km)))), z = M.znaki.get("tu"), p = punkt(M.T.l, M.tank.km);
  i.value = M.tank.km;
  i.style.setProperty("--p", (100 * M.tank.km) / i.max + "%");
  i.setAttribute("aria-valuetext", `${o.gdzie}, ${o.bak}`);
  sel("#m-gk").textContent = o.gdzie; sel("#m-gb").textContent = o.bak; sel("#m-gb").classList.toggle("malo", o.malo);
  if (z) { z.m.setLngLat(p); z.poz = p; }
}
function otworzSuwak(M, km = Math.round(M.T.l.km / 2)) {
  if (M.widok === "lista") M.pamSkrol = M.tresc.scrollTop;
  M.tank = { wlasne: true, km }; M.widok = "suwak"; M.wybrana = null; M.powrotT = "[data-dodajt]";
  odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
  obejmij(M, M.T.l.pts);
}

/* ---------- wybór i powrót do planu ---------- */
function doPlanuT(M, fokus) {
  M.widok = "lista"; M.wybrana = null; M.tank = null; M.powrot = null;
  odswiez(M);
  const e = M.tresc.querySelector(fokus) || M.tresc.querySelector("#m-ph") || sel("#m-h");
  e.focus({ preventScroll: true });
  /* arkusz może się właśnie zniżać, więc postój trafia pod górną krawędź, a nie tylko „w widoczne” */
  const w = e.closest("[data-p]");
  if (w) M.tresc.scrollTop += w.getBoundingClientRect().top - M.tresc.getBoundingClientRect().top - 24; else e.scrollIntoView({ block: "nearest" });
  obejmij(M, M.T.l.pts);
}
export function wybierzT(M, key) {
  const s = wszystkie(M).find(x => x.key === key), k = M.tank;
  if (!s || !M.T?.l) return;
  const w = { key, n: s.n, m: s.m || "", adres: s.adres || "", lat: s.lat, lng: s.lng, kraj: s.kraj, ...(s.mop && { mop: s.mop }), tid: M.T.id };
  M.wybraneT = [...M.wybraneT.filter(x => x.key !== k?.zast && !ta(x, w)), w];
  M.zapowiedz = t("W planie: {s}.", { s: s.n });
  doPlanuT(M, `[data-zmien="${CSS.escape(key)}"]`);
}
function usunT(M, key) {
  const w = M.wybraneT.find(x => x.key === key);
  M.wybraneT = M.wybraneT.filter(x => x !== w);
  M.zapowiedz = t("Usunięto z planu: {s}.", { s: w?.n || "" });
  doPlanuT(M, "[data-dodajt]");
}
/* „Wstecz” z karty wraca do listy opcji, z niej do suwaka albo do planu; false = zwykły powrót */
export function zListy(M) {
  if (M.widok === "stacja" && M.wroc && M.tank) {
    const k = M.wybrana.key;
    M.widok = M.wroc; M.wroc = ""; M.wybrana = null;
    odswiez(M);
    (M.tresc.querySelector(`[data-info="${CSS.escape(k)}"]`) || sel("#m-h")).focus({ preventScroll: true });
    return true;
  }
  if (M.widok !== "opcje" && M.widok !== "suwak") return false;
  if (M.widok === "opcje" && M.tank.wlasne) otworzSuwak(M, M.tank.km); else doPlanuT(M, M.powrotT);
  return true;
}
export function tankujH(M, s, jestZolty) {
  if (M.tryb !== "trasa" || !M.T?.l || M.T.faza !== "gotowe") return "";
  const w = M.wybraneT.find(x => ta(x, s));
  return w ? `<button type="button" class="btn m-przezst" data-bezt="${esc(w.key)}">${t("Usuń z planu")}</button>`
    : `<button type="button" class="btn m-przezst${jestZolty ? "" : " pri"}" data-tankuj="${esc(s.key)}">${t("Tankuj tutaj")}</button>`;
}
export function klikT(M, x) {
  if (x.zmien) {
    const s = policzPlan(M)?.l.find(p => idP(p) === x.zmien), a = auto(M);
    if (!s) return true;
    M.powrotT = `[data-zmien="${CSS.escape(x.zmien)}"]`;
    const max = s.z ? s.z.do : zasieg(M, s.km), z = s.z || { od: Math.min(max, planT(M).filter(p => p.km < s.km).at(-1)?.km ?? 0), do: max };
    otworzOpcje(M, { km: s.km, litry: s.litry ?? ileDolac(a.zapas, doCelu(M, s.km), a.bak), z, max, zast: s.kw, teraz: s.key });
  }
  else if (x.opcja || x.tankuj) wybierzT(M, x.opcja || x.tankuj);
  else if (x.info) otworz(M, x.info);
  else if (x.bezt) usunT(M, x.bezt);
  else if ("wiecejo" in x) {
    const n = M.tank.ile; M.tank.ile += 12;
    odswiez(M); pokazOpcje(M);
    M.tresc.querySelectorAll("[data-opcja]")[n]?.focus({ preventScroll: true });
  }
  else if ("dodajt" in x) otworzSuwak(M);
  else if (x.krok) suwaj(M, M.tank.km + +x.krok);
  else if ("pokaz" in x) {
    const { km } = M.tank, a = auto(M);
    otworzOpcje(M, { wlasne: true, km, litry: ileDolac(Math.max(0, wBaku(planT(M), km, a)), doCelu(M, km), a.bak), max: zasieg(M, km) });
  }
  else if ("autoplan" in x) { M.wybraneT = []; M.zapowiedz = t("Plan automatyczny przywrócony."); doPlanuT(M, "#m-ph"); }
  else return false;
  return true;
}
