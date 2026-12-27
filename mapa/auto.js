/* Dane auta w planie: autoH(M) panel z suwakiem „Teraz w baku”, wpisane(M, e) zmiana w trakcie i po puszczeniu, odswiezAuto(M) napisy bez podmiany pól. */
import { profil, zapiszProfil } from "../auto.js";
import { num } from "../calc.js";
import { t } from "../jezyk.js";
import { rysujListe, odswiez } from "./arkusz.js";
import { lb, li, sel } from "./format.js";
import { P, zapisz } from "./pamiec.js";
import { planSlowem } from "./plan.js";
import { auto, zyje } from "./stan.js";
import { policzRanking } from "./trasa.js";
import { rysuj } from "./znaki-mapy.js";

/* pole: [klucz w P, najmniej, najwięcej, całkowite] */
const POLA = { "m-jest": ["jest", 0, 200, 1], "m-bak": ["bak", 10, 200, 1], "m-l100": ["l100", 1, 40, 0], "m-zapas": ["zapas", 3, 20, 1] };
const naIle = a => a.jest > a.zapas ? t("starczy na ok. {n} km i zostanie zapas", { n: lb(((a.jest - a.zapas) * 100) / a.l100, 0) })
  : t("to już zapas, starczy na ok. {n} km", { n: lb((a.jest * 100) / a.l100, 0) });
const slowem = a => `${t("{n} litrów", { n: lb(a.jest) })}, ${naIle(a)}`;
const skrot = a => t("bak {b} l, pali {s} l/100 km, zapas {z} l", { b: lb(a.bak), s: lb(a.l100), z: lb(a.zapas) });
const zapasKm = a => t("ok. {n} km", { n: lb((a.zapas * 100) / a.l100, 0) });
export function autoH(M) {
  const a = auto(M), pole = (id, naz, w, opis = "") => `<div><label for="${id}">${naz}</label><input class="in" id="${id}" inputmode="decimal" autocomplete="off" maxlength="5" value="${li(w)}"${
    opis && ` aria-describedby="${id}-o"`}>${opis && `<small id="${id}-o">${opis}</small>`}</div>`;
  return `<div class="m-auto" id="m-auto"><label for="m-jest" class="m-ile"><span>${t("Teraz w baku")}</span><output id="m-jest-o">${lb(a.jest)} l</output></label><input type="range" class="m-suwak" id="m-jest" min="0" max="${
    a.bak}" step="1" value="${a.jest}" style="--p:${(100 * a.jest) / a.bak}%" aria-valuetext="${slowem(a)}"><p class="m-naile${a.jest < a.zapas ? " malo" : ""}" id="m-naile">${naIle(a)}</p><details><summary><span id="m-skrot">${
    skrot(a)}</span><b>${t("Zmień")}</b></summary><div class="m-pola">${pole("m-bak", t("Bak, litry"), a.bak)}${pole("m-l100", t("Spalanie na 100 km"), a.l100)}${
    pole("m-zapas", t("Zapas, litry"), a.zapas, zapasKm(a))}</div></details></div>`;
}
/* pola zostają te same, zmieniają się tylko wartości: suwak pod palcem i kursor w polu nie znikają */
export function odswiezAuto(M) {
  const a = auto(M), s = sel("#m-jest"), tekst = (id, x) => { const e = sel(id); if (e.textContent !== x) e.textContent = x; };
  if (!s) return;
  s.max = a.bak;
  if (+s.value !== a.jest) s.value = a.jest;
  s.style.setProperty("--p", (100 * a.jest) / a.bak + "%");
  s.setAttribute("aria-valuetext", slowem(a));
  tekst("#m-jest-o", lb(a.jest) + " l"); tekst("#m-naile", naIle(a)); tekst("#m-skrot", skrot(a)); tekst("#m-zapas-o", zapasKm(a));
  sel("#m-naile").classList.toggle("malo", a.jest < a.zapas);
  for (const [id, x] of [["m-bak", a.bak], ["m-l100", a.l100], ["m-zapas", a.zapas]]) { const e = sel("#" + id); if (e !== document.activeElement) e.value = li(x); }
}
let klatka = 0, mowa = 0, mapaO = 0;
/* w trakcie zmiany liczy się sam plan, bez sieci; najwyżej raz na klatkę, znaki na mapie rzadziej */
export function wpisane(M, i, koniec) {
  const p = POLA[i.id];
  if (!p) return false;
  const v = num(i.value), nowa = v >= p[1] && v <= p[2];
  if (nowa) P[p[0]] = p[3] ? Math.round(v) : v;
  if (!koniec) {
    if (nowa) klatka ||= requestAnimationFrame(() => {
      klatka = 0;
      if (!zyje(M) || M.widok !== "lista") return;
      rysujListe(M);
      const n = performance.now(); if (n - mapaO > 160) { mapaO = n; rysuj(M, true); }
    });
    return true;
  }
  zapisz();
  /* bak i spalanie z profilu auta mają pierwszeństwo, więc poprawka z mapy trafia też tam */
  if (nowa && profil() && (p[0] === "bak" || p[0] === "l100")) zapiszProfil({ [p[0]]: P[p[0]] });
  if (i.id !== "m-jest") i.value = li(auto(M)[p[0]]);
  odswiez(M);
  if (i.id === "m-l100" && M.T && M.T.l) policzRanking(M, M.T);
  clearTimeout(mowa);
  mowa = setTimeout(() => { if (zyje(M) && M.widok === "lista" && M.tryb === "trasa") sel("#m-stan").textContent = planSlowem(M); }, 900);
  return true;
}
