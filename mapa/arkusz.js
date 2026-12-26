/* Arkusz pod mapą: odswiez(M) rysuje wszystko od nowa, rysujListe(M) samą treść, ustaw(M) i pozycja(M) wysokość, podepnijArkusz(M) przeciąganie. */
import { t } from "../jezyk.js";
import { MAX_PRZEZ } from "../link.js";
import { zFokusem, press } from "../ui.js";
import { odswiezAuto } from "./auto.js";
import { sel } from "./format.js";
import { stacjaH } from "./karta.js";
import { okolica } from "./okolica.js";
import { wym, szeroko, ruch } from "./podklad.js";
import { punktyH } from "./punkty.js";
import { zyje } from "./stan.js";
import { szukajH, szukanie } from "./szukanie.js";
import { opcjeH, suwakH } from "./tankowanie.js";
import { wTrasie } from "./trasa.js";
import { pokazane } from "./zbior.js";
import { rysuj } from "./znaki-mapy.js";

const paliwoH = () => ({ nag: `<div class="m-ty"><h2 id="m-h" tabindex="-1">${t("Co tankujesz?")}</h2></div>`,
  tresc: `<div class="rodzaj paliwa" role="group" aria-label="${t("Paliwo")}"><button type="button" data-r="p" aria-pressed="false"><b>${t("Benzyna")}</b></button><button type="button" data-r="d" aria-pressed="false"><b>${t("Diesel")}</b></button></div>`, stan: "" });
export function rysujListe(M) {
  if (!zyje(M)) return;
  const w = !M.rodzaj ? paliwoH()
    : M.widok === "stacja" ? stacjaH(M) : M.widok === "szukaj" ? szukajH(M) : M.widok === "punkty" ? punktyH(M)
    : M.widok === "opcje" ? opcjeH(M) : M.widok === "suwak" ? suwakH(M) : M.tryb === "trasa" ? wTrasie(M) : okolica(M);
  /* nic nie skacze, gdy nic się nie zmieniło; w polach z kursorem lista czeka */
  const pisze = M.tresc.contains(document.activeElement) && document.activeElement.matches("input,select") && M.ostatni.widok === M.widok;
  if (w.nag !== M.ostatni.nag) zFokusem(M.nag, () => (M.nag.innerHTML = M.ostatni.nag = w.nag));
  /* w planie trasy podmieniają się kawałki wokół danych auta: suwak pod palcem i kursor w polu zostają */
  if (w.cz && M.ostatni.cz && M.ostatni.widok === M.widok && sel("#m-auto")) {
    for (const k of ["p0", "p1", "p2", "p3"]) if (w.cz[k] !== M.ostatni.cz[k]) zFokusem(M.tresc, () => (sel("#m-" + k).innerHTML = w.cz[k]));
    odswiezAuto(M);
    M.ostatni.tresc = w.tresc;
  }
  M.ostatni.cz = w.cz;
  if (w.tresc !== M.ostatni.tresc && !(pisze && M.widok === "szukaj")) {
    const sk = M.tresc.scrollTop, stary = document.activeElement, poz2 = pisze && stary.type !== "range" ? [stary.selectionStart, stary.value] : null;
    const wart = M.widok === "stacja" && M.ostatni.widok === M.widok && M.ostatni.st === M.wybrana.key && !M.wybrana.moja && !(M.wybrana.cena > 0)
      ? M.tresc.querySelector("#m-cena")?.value : null;
    zFokusem(M.tresc, () => (M.tresc.innerHTML = M.ostatni.tresc = w.tresc));
    if (wart) M.tresc.querySelector("#m-cena").value = wart;
    if (poz2 && document.activeElement.id === stary.id) {
      document.activeElement.value = poz2[1];
      try { document.activeElement.setSelectionRange(poz2[0], poz2[0]); } catch {}
    }
    M.tresc.scrollTop = M.ostatni.widok === M.widok ? sk : M.widok === "lista" ? M.pamSkrol : M.widok === "opcje" ? M.tank.skrol : 0;
    if (M.widok === "szukaj") { M.gotowe = w.l; szukanie(M); }
  }
  M.ostatni.widok = M.widok; M.ostatni.st = M.wybrana?.key;
  const st = sel("#m-stan"), mow = M.zapowiedz || w.stan;
  M.zapowiedz = ""; if (mow && st.textContent !== mow) st.textContent = mow;
  M.d.classList.toggle("bez-wyboru", !M.rodzaj);
  ustaw(M);
}
function gora(M) {
  M.d.querySelectorAll("[data-tryb]").forEach(b => press(b, b.dataset.tryb === M.tryb));
  const k = sel("#m-kier"); k.hidden = M.tryb !== "trasa";
  sel("#m-skad").textContent = M.skad.n; sel("#m-cel").textContent = M.cel ? M.cel.n : t("Wybierz");
  sel("#m-odwroc").disabled = !M.cel;
  sel("#m-przez").hidden = !M.cel;
  const pk = sel("#m-punkty"), nz = M.przez.map(m => m.n).join(", ");
  pk.hidden = !M.przez.length; pk.lastElementChild.textContent = nz; pk.setAttribute("aria-label", t("Przez: {s}. Zmień punkty", { s: nz }));
  const dp = sel("#m-dodaj"); dp.disabled = M.przez.length >= MAX_PRZEZ; dp.classList.toggle("sam", !M.przez.length);
  dp.setAttribute("aria-label", dp.disabled ? t("Najwyżej {n} punktów", { n: MAX_PRZEZ }) : t("Dodaj punkt"));
  const p = sel("#m-pal"), pal = M.rodzaj === "d" ? t("Diesel") : t("Benzyna");
  p.hidden = !M.rodzaj; p.lastElementChild.textContent = pal;
  p.setAttribute("aria-label", M.rodzaj === "d" ? t("Paliwo: Diesel. Zmień na benzynę") : t("Paliwo: Benzyna. Zmień na diesel"));
}
export const odswiez = (M) => {
  if (!zyje(M)) return;
  M.pam = null;
  if (M.wybrana) { const n = pokazane(M).find(s => s.key === M.wybrana.key); if (n) M.wybrana = { ...n }; }
  gora(M);
  rysujListe(M);
  rysuj(M);
};
export const wys = (M, p) => {
  const { h, g } = wym(M), pas = sel(".m-pas").getBoundingClientRect().bottom - M.d.getBoundingClientRect().top, ch = M.chwyt.offsetHeight, pelny = h - pas - 8;
  if (szeroko(M)) return p === "zwin" ? ch + 8 : pelny + pas - 6;
  if (p === "pelny") return pelny;
  const s = M.tresc.querySelector(".stacja,.m-bez .row,.m-suma,.pusto,.m-klopot"),
    pierwszy = s ? s.getBoundingClientRect().bottom - M.tresc.getBoundingClientRect().top + M.tresc.scrollTop + 4 : 76, zwin = ch + Math.min(pierwszy, h * 0.3);
  if (p === "zwin") return Math.min(zwin, h * 0.45);
  if (p === "tresc") return Math.min(ch
    + Math.max(...[...M.tresc.children].map(e => e.getBoundingClientRect().bottom)) /* ukryty formularz ma 0 */ - M.tresc.getBoundingClientRect().top + M.tresc.scrollTop
    + parseFloat(getComputedStyle(M.tresc).paddingBottom),
    Math.max(h - g - 90, h * 0.55));
  return Math.max(h * (h < 700 ? 0.42 : 0.47), Math.min(zwin, h * 0.6));
};
/* na telefonie arkusz jest zawsze wysoki na całość, a widać z niego h pikseli (mapa.css); obok mapy (szeroko) ma po prostu h */
function wysokosc(M, h, caly) {
  M.widac = h;
  M.ark.style.setProperty("--h", h + "px");
  M.ark.style.setProperty("--caly", Math.max(h, caly) + "px");
}
/* odstęp pod listą tyle, ile arkusza chowa się pod ekranem; poza klatkami przeciągania, bo to już układanie strony */
const odstep = M => M.tresc.style.setProperty("--pod", szeroko(M) ? "0px" : Math.max(0, parseFloat(M.ark.style.getPropertyValue("--caly")) - M.widac) + "px");
export function ustaw(M) {
  const p = M.widok === "szukaj" ? "pelny" : M.widok === "stacja" || M.widok === "punkty" || M.widok === "suwak" || !M.rodzaj ? "tresc" : M.poz;
  if (M.ark.classList.contains("ciagnie")) return; /* palec trzyma arkusz: odpowiedź z sieci mu go nie wyrywa */
  M.celH = Math.round(wys(M, p));
  wysokosc(M, M.celH, Math.round(wys(M, "pelny")));
  odstep(M);
  M.ark.classList.toggle("cala", p === "pelny" && !szeroko(M));
  M.wTym = p;
  /* duży tekst na małym ekranie: przyciski nad arkuszem nie wchodzą na górne tablice */
  M.ark.classList.toggle("ciasno", !szeroko(M) && wym(M).h - M.celH - wym(M).g < sel(".m-nad").offsetHeight + 6);
  const u = sel("#m-uchwyt");
  u.hidden = p !== M.poz; u.setAttribute("aria-label", M.poz === "pelny" ? t("Zwiń listę") : t("Rozwiń listę")); u.setAttribute("aria-expanded", M.poz !== "zwin");
}
export function pozycja(M, p) { M.poz = p; ustaw(M); setTimeout(() => zyje(M) && M.tryb === "okolica" && M.widok === "lista" && rysujListe(M), ruch() ? 260 : 0); }
export function podepnijArkusz(M) {
  sel("#m-uchwyt").onclick = () => pozycja(M, M.poz === "pol" ? "pelny" : M.poz === "pelny" ? "zwin" : "pol");
  sel("#m-uchwyt").onkeydown = e => {
    const i = ["zwin", "pol", "pelny"], n = i.indexOf(M.poz) + (e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0);
    if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); if (i[n]) pozycja(M, i[n]); }
  };
  /* przeciąganie: palcem za całość, dopóki nie jest rozwinięty; myszą za górę */
  {
    let g = null, poCiagu = false;
    const start = (x, y, cel) => { poCiagu = false; g = { x, y, h: M.widac, w: M.chwyt.contains(cel), t: 0, y1: y, on: null, t0: performance.now() }; };
    const ciag = (x, y) => {
      if (!g) return false;
      const dy = y - g.y, dx = x - g.x;
      if (g.on === null) {
        if (Math.hypot(dx, dy) < 7) return false;
        g.on = Math.abs(dy) > Math.abs(dx) && M.wTym === M.poz && !szeroko(M) && (g.w || M.poz !== "pelny" || (M.tresc.scrollTop <= 0 && dy > 0));
        if (g.on) M.ark.classList.add("ciagnie");
      }
      if (!g.on) return false;
      const n = performance.now(); g.v = (y - g.y1) / Math.max(1, n - (g.t1 || g.t0)); g.y1 = y; g.t1 = n;
      /* granice liczone raz na przeciągnięcie, żeby ruch palca nie układał strony */
      g.max ||= Math.round(wys(M, "pelny"));
      wysokosc(M, Math.round(Math.max(60, Math.min(g.max, g.h - dy))), g.max);
      return true;
    };
    const stop = () => {
      if (g && g.on) {
        M.ark.classList.remove("ciagnie"); poCiagu = true;
        const h = M.widac, l = ["zwin", "pol", "pelny"].map(p => [p, wys(M, p)]), i = l.findIndex(x => x[0] === M.poz);
        const szybko = Math.abs(g.v || 0) > 0.45 && performance.now() - g.t1 < 80;
        pozycja(M, szybko ? (l.filter(x => (g.v < 0 ? x[1] > g.h + 4 : x[1] < g.h - 4)).sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0] || l[i])[0]
          : l.sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0][0]);
      }
      g = null;
    };
    M.ark.addEventListener("pointerdown", () => { poCiagu = false; }, true);
    M.ark.addEventListener("touchstart",
      e => {
        if (e.touches.length === 1 && !e.target.closest("input,select,.m-nad")) start(e.touches[0].clientX, e.touches[0].clientY, e.target); else g = null;
      }, { passive: true });
    M.ark.addEventListener("touchmove", e => { if (ciag(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
    M.ark.addEventListener("touchend", stop); M.ark.addEventListener("touchcancel", stop);
    M.chwyt.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch" || e.button) return;
      start(e.clientX, e.clientY, e.target);
      const m = x => ciag(x.clientX, x.clientY),
        k = () => { ["pointerup", "pointercancel"].forEach(z => removeEventListener(z, k)); removeEventListener("pointermove", m); stop(); };
      addEventListener("pointermove", m); addEventListener("pointerup", k); addEventListener("pointercancel", k);
    });
    M.d.addEventListener("dragstart", e => e.preventDefault());
    M.ark.addEventListener("click", e => { if (poCiagu && e.detail) { poCiagu = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }
}
