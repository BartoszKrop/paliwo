/* Kliknięcia i pola w oknie mapy: podepnijCzynnosci(M); otworz(M) kartę, doListy(M) powrót, znow(M) ponowne pytanie, oddaj(M) cena do formularza. */
import { num } from "../calc.js";
import { klucz, zapiszCene } from "../droga.js";
import { t } from "../jezyk.js";
import { zapamietaj } from "../stacje.js";
import { odswiez, rysujListe, ustaw, pozycja } from "./arkusz.js";
import { sel, kraj, stara, kiedyS, dni, kiedy, li } from "./format.js";
import { WAL, ZAKRES } from "./karta.js";
import { zamknij } from "./mapa.js";
import { poRuchu, obszar, dopytaj } from "./okolica.js";
import { kurs, kursTeraz, MIEDZY, KOMORKI, P, zapisz } from "./pamiec.js";
import { okienko, leci, szeroko } from "./podklad.js";
import { zdejmijWybor, otworzPunkty, zmienPunkty, przesun } from "./punkty.js";
import { zyje, auto } from "./stan.js";
import { klikT, suwaj, zListy } from "./tankowanie.js";
import { otworzSzukanie, gdzieJestem, wybierzMiejsce } from "./szukanie.js";
import { jedz, policzRanking } from "./trasa.js";
import { pokazane, wszystkie, opisz } from "./zbior.js";

export function otworz(M, key) {
  const s = (M.tryb === "trasa" && M.T ? pokazane(M) : wszystkie(M)).find(x => x.key === key);
  if (!s) return;
  if (M.widok === "lista") { M.pamSkrol = M.tresc.scrollTop; M.powrot = M.tresc.contains(document.activeElement) ? key : null; M.wroc = ""; }
  else if (M.widok !== "stacja") { M.wroc = M.widok; if (M.tank) M.tank.skrol = M.tresc.scrollTop; }
  M.widok = "stacja"; M.wybrana = s; M.dopas = true; M.wpis = false;
  kurs(s.cu || WAL[s.kraj]).then(() => zyje(M) && M.wybrana?.key === key && odswiez(M));
  odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
  const o = okienko(M), p = M.map && M.map.project([s.lng, s.lat]);
  if (p && (p.x < o.x0 + 40 || p.x > o.x1 - 40 || p.y < o.y0 + 60 || p.y > o.y1 - 84)) leci(M, s);
}
export function doListy(M) {
  if (M.widok === "szukaj" && !M.cel && M.tryb === "trasa") M.tryb = "okolica";
  if (zListy(M)) return;
  M.widok = "lista"; M.wybrana = null;
  odswiez(M);
  const p = M.powrot && M.tresc.querySelector(`[data-s="${CSS.escape(M.powrot)}"]`);
  M.powrot = null;
  (p || sel("#m-h"))?.focus({ preventScroll: true });
  if (M.tryb === "okolica") poRuchu(M);
}
const oddaj = (M, cena, cu, sk) => {
  const e = !["EUR", "CHF"].includes(cu || "EUR");
  M.uzyj?.(e ? +(cena * kursTeraz(cu)).toFixed(3) : cena, e ? "EUR" : cu || "EUR", sk,
    ...(M.przez.length && M.T && M.T.l && M.zFormularza === klucz(M.skad) + ";" + klucz(M.cel) ? [Math.max(0.1, Math.round(M.T.l.km * 10) / 10)] : []));
  zamknij(M);
};
export function znow(M, co) {
  if (co === "trasa") return void jedz(M);
  if (co === "osm") { if (M.tryb === "trasa") return void jedz(M); M.om.blad = false; MIEDZY.obszar = null; return void obszar(M); }
  for (const [k, x] of KOMORKI) if (x.zle) KOMORKI.delete(k);
  dopytaj(M);
}
function zPaliwem(M, r) {
  M.rodzaj = r; zapamietaj({ rodzaj: r });
  if (["stacja", "opcje", "suwak"].includes(M.widok)) { M.widok = "lista"; M.wybrana = null; }
  if (M.tryb === "trasa") { if (M.cel) jedz(M); else return otworzSzukanie(M, "cel"); }
  odswiez(M);
  if (M.tryb === "okolica") dopytaj(M);
}
const poCenie = (M) => {
  M.wpis = false;
  M.planPam = {};
  odswiez(M);
  if (M.tryb === "trasa" && M.T && M.T.l) policzRanking(M, M.T);
  sel("#m-h").focus({ preventScroll: true });
};
export function podepnijCzynnosci(M) {
  sel("#m-x").onclick = () => zamknij(M);
  M.d.querySelector(".m-tryb").onclick = e => {
    const b = e.target.closest("[data-tryb]");
    if (!b || (b.dataset.tryb === M.tryb && M.widok === "lista")) return;
    zdejmijWybor(M);
    M.tryb = b.dataset.tryb; M.widok = "lista"; M.wybrana = null; M.wiecej = false; M.wiecejG = {}; M.pamSkrol = 0;
    if (M.tryb === "trasa" && !M.cel && M.rodzaj) return otworzSzukanie(M, "cel");
    odswiez(M);
    if (M.tryb === "trasa") jedz(M); else { M.seq++; leci(M, M.ja || M.dom, 10.5); M.ruszyl = M.dopas = false; poRuchu(M); }
  };
  sel("#m-kier").onclick = e => {
    const b = e.target.closest("[data-szukaj]");
    if (!M.rodzaj) return;
    if (b) otworzSzukanie(M, b.dataset.szukaj); else if (e.target.closest("#m-punkty")) otworzPunkty(M);
  };
  sel("#m-odwroc").onclick = () => {
    if (!M.cel) return;
    [M.skad, M.cel] = [M.cel, M.skad];
    M.przez = [...M.przez].reverse();
    M.uwaga = "";
    M.widok = "lista";
    M.wybrana = null;
    jedz(M);
    odswiez(M);
  };
  sel("#m-pal").onclick = () => zPaliwem(M, M.rodzaj === "p" ? "d" : "p");
  sel("#m-tu").onclick = async () => {
    const m = await gdzieJestem(M);
    if (!m) return;
    M.ruszyl = false;
    M.dopas = true;
    leci(M, m, Math.max(M.map?.getZoom() || 0, 11.5));
    if (M.tryb === "okolica") poRuchu(M);
  };
  M.nag.onclick = e => { if (e.target.closest("[data-wstecz]")) doListy(M); else if (e.target.closest("#m-lista")) M.lista?.(); };
  M.tresc.onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    const x = b.dataset;
    if (klikT(M, x)) return;
    if (x.s) otworz(M, x.s);
    else if (x.usun) {
      const i = +x.usun;
      zmienPunkty(M, M.przez.filter((_, j) => j !== i), t("Usunięto punkt: {m}.", { m: M.przez[i].n }), [`[data-usun="${i}"]`, `[data-usun="${i - 1}"]`]);
    }
    else if (x.wyzej) przesun(M, +x.wyzej, -1);
    else if (x.nizej) przesun(M, +x.nizej, 1);
    else if ("dodaj" in x) otworzSzukanie(M, "przez");
    else if (x.r) { zPaliwem(M, x.r); sel("#m-h")?.focus({ preventScroll: true }); }
    else if (x.znow) znow(M, x.znow);
    else if ("wiecej" in x) { M.wiecej = true; rysujListe(M); M.tresc.querySelectorAll("[data-s]")[M.tryb === "trasa" ? 4 : 8]?.focus({ preventScroll: true }); }
    else if (x.tt) { M.tylkoTanie = x.tt === "1"; rysujListe(M); }
    else if (x.wg) {
      const juz = new Set([...M.tresc.querySelectorAll(`[data-g4="${x.wg}"] [data-s]`)].map(e => e.dataset.s));
      M.wiecejG[x.wg] = (M.wiecejG[x.wg] || 0) + 1; rysujListe(M);
      [...M.tresc.querySelectorAll(`[data-g4="${x.wg}"] [data-s]`)].find(e => !juz.has(e.dataset.s))?.focus({ preventScroll: true });
    }
    else if (x.g) wybierzMiejsce(M, M.gotowe[x.g]);
    else if ("tu" in x) {
      b.disabled = true;
      const m = await gdzieJestem(M);
      if (!zyje(M) || M.widok !== "szukaj") return;
      b.disabled = false;
      if (m) wybierzMiejsce(M, m); else sel("#m-qe").textContent = M.bladTu;
    }
    else if (x.uk) { const k = M.sr[x.uk]; oddaj(M, k[M.rodzaj], k.cu, kraj(x.uk) + ", " + t("średnia z tygodnia")); }
    else if (b.id === "m-uzyj") {
      const s = M.wybrana;
      oddaj(M, s.cena, s.cu,
        s.n + (s.m && !s.n.toLowerCase().includes(s.m.toLowerCase()) ? ", " + s.m : "") + ", " + (stara(s) || s.dz ? kiedyS(s) : dni(s.at) ? kiedy(s.at) : t("dziś")));
    }
    else if (b.id === "m-zm") { M.wpis = true; rysujListe(M); sel("#m-cena").select(); sel("#m-form").scrollIntoView({ block: "nearest" }); }
    else if (b.id === "m-us") { zapiszCene(M.wybrana, M.rodzaj, 0); M.wybrana = { ...M.wybrana, cena: null, moja: false, cu: "", eur: 0 }; poCenie(M); }
  };
  M.tresc.addEventListener("submit", async e => {
    e.preventDefault();
    const cu = sel("#m-cu").value, [a, b] = ZAKRES[cu] || [0.3, 2000], w = num(sel("#m-cena").value);
    /* „1789” z klawiatury bez przecinka to 1,789 */
    const c = ["EUR", "CHF"].includes(cu) ? [w, w / 100, w / 1000].find(x => x >= a && x <= b && (x === w || w >= 100)) : w;
    if (!(c >= a && c <= b)) {
      sel("#m-cb").textContent = t("Wpisz cenę za litr w {w}, np. {p}",
        { w: cu, p: li({ CHF: "1.789", EUR: "1.619", CZK: "38.90", PLN: "5.99", HUF: "609" }[cu] || a * 2) });
      ustaw(M);
      return void sel("#m-cena").focus();
    }
    const s = M.wybrana;
    document.activeElement?.blur();
    zapiszCene(s, M.rodzaj, +c.toFixed(3), cu);
    M.wybrana = opisz(M, { ...s, cena: null, moja: false });
    poCenie(M);
    await kurs(cu);
    if (zyje(M) && M.wybrana?.key === s.key) { M.wybrana = opisz(M, { ...s, cena: null, moja: false }); poCenie(M); }
  });
  /* dane auta: suwak od razu pokazuje litry, plan liczy się po puszczeniu */
  M.tresc.addEventListener("input",
    e => {
      const i = e.target;
      if (i.id === "m-jest") {
        i.style.setProperty("--p", (100 * i.value) / i.max + "%");
        i.setAttribute("aria-valuetext", t("{n} litrów", { n: i.value }));
        sel("#m-jest-o").textContent = i.value + " l";
      }
      if (i.id === "m-gdzie") suwaj(M, +i.value);
      if (i.id === "m-cena") sel("#m-cb").textContent = "";
    });
  M.tresc.addEventListener("change", e => {
    const i = e.target, a = auto(M);
    if (!["m-bak", "m-l100", "m-jest"].includes(i.id)) return;
    const v = num(i.value);
    if (i.id === "m-bak" && v >= 10 && v <= 200) { a.jest = Math.min(v, a.jest); a.bak = Math.round(v); }
    if (i.id === "m-l100" && v >= 1 && v <= 40) a.l100 = v;
    if (i.id === "m-jest") a.jest = +i.value;
    if (i.id !== "m-jest") i.value = li(i.id === "m-bak" ? a.bak : a.l100);
    Object.assign(P, a); zapisz();
    const o = M.tresc.querySelector("[data-auto]")?.open;
    odswiez(M);
    if (o) M.tresc.querySelector("[data-auto]").open = true;
    if (i.id === "m-l100" && M.T && M.T.l) policzRanking(M, M.T);
  });
  M.tresc.addEventListener("wheel", e => { if (!szeroko(M) && M.poz !== "pelny" && M.wTym === M.poz && e.deltaY > 0) pozycja(M, "pelny"); }, { passive: true });
}
