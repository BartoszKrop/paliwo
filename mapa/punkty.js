/* Punkty „Przez”: lista punktyH(M), dodawanie, kolejność, nazwy i przytrzymanie palca na mapie. */
import { wstawPunkt, odl } from "../droga.js";
import { t } from "../jezyk.js";
import { MAX_PRZEZ } from "../link.js";
import { CELE, STARTY } from "../miejsca.js";
import { najblizsze } from "../stacje.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { odswiez } from "./arkusz.js";
import { kmT, czas, sel } from "./format.js";
import { naglowek } from "./kawalki.js";
import { wym, okienko } from "./podklad.js";
import { zyje } from "./stan.js";
import { jedz } from "./trasa.js";

export function punktyH(M) {
  const n = M.przez.length,
    b = (i, co, ikona, naz, nie) => `<button type="button" class="ib" data-${co}="${i}" aria-label="${naz}"${nie ? " disabled" : ""}>${ikona}</button>`;
  return {
    nag: naglowek(t("Przez co jedziesz?"), !M.T || M.T.faza === "trasa" ? t("Liczę trasę…") : M.T.l ? `${kmT(M.T.l.km)}, ${czas(M.T.l.min)}` : esc(M.T.blad), true),
    tresc: `<ol class="panel m-lista">${
      M.przez.map((m, i) => `<li><span class="m-nr" aria-hidden="true">${i + 1}</span><b>${esc(m.n)}</b>${
        n > 1 ? b(i, "wyzej", IK.strzalka, t("Wcześniej: {m}", { m: esc(m.n) }), !i) + b(i, "nizej", IK.strzalka, t("Później: {m}", { m: esc(m.n) }), i === n - 1) : ""
        }${b(i, "usun", IK.zamknij, t("Usuń punkt: {m}", { m: esc(m.n) }))}</li>`).join("")
      }</ol>${n < MAX_PRZEZ ? `<button type="button" class="btn m-wiecej" data-dodaj>${t("Dodaj punkt")}</button>`
        : `<p class="od">${t("Najwyżej {n} punktów", { n: MAX_PRZEZ })}</p>`}`, stan: ""
  };
}
export function otworzPunkty(M) {
  if (!M.przez.length) return;
  M.widok = "punkty";
  M.wybrana = null;
  zdejmijWybor(M);
  odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
}
export function dodajPunkt(M, x) {
  if (M.przez.length >= MAX_PRZEZ) return;
  M.przez = wstawPunkt(M.skad, M.przez, M.cel, x); M.uwaga = "";
  M.zapowiedz = t("Dodano punkt {i}: {m}.", { i: M.przez.indexOf(x) + 1, m: x.n });
  M.tryb = "trasa"; M.widok = "lista"; M.wybrana = null; M.poz = "pol"; M.pamSkrol = 0;
  jedz(M); odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
}
export function zmienPunkty(M, l, tekst, fokus) {
  M.przez = l; M.uwaga = ""; M.zapowiedz = tekst;
  if (!l.length) M.widok = "lista";
  jedz(M); odswiez(M);
  (fokus.map(x => M.tresc.querySelector(x)).find(e => e && !e.disabled) || sel("#m-h")).focus({ preventScroll: true });
}
export function przesun(M, i, o) {
  const l = [...M.przez], [m] = l.splice(i, 1), n = i + o;
  l.splice(n, 0, m);
  zmienPunkty(M, l, t("{m}: punkt {i} z {n}.", { m: m.n, i: n + 1, n: l.length }),
    o < 0 ? [`[data-wyzej="${n}"]`, `[data-nizej="${n}"]`] : [`[data-nizej="${n}"]`, `[data-wyzej="${n}"]`]);
}
/* nazwa punktu z mapy albo ze współrzędnych: gotowe miejsce obok, inaczej miejscowość z Photona; bez odpowiedzi zostaje „Punkt na mapie” */
const obok = (M, x) => [M.dom, ...CELE, ...STARTY].find(m => m.n !== t("Moje położenie") && odl([m.lng, m.lat], [x.lng, x.lat]) < 1.5)?.n;
async function nazwij(M, x) {
  const n = await najblizsze(x.lat, x.lng).catch(() => "");
  if (!n || !zyje(M)) return;
  x.n = n;
  odswiez(M);
}
export const zWspolrzednych = (M, p) => {
  const n = obok(M, p), x = { n: n || t("Punkt na mapie"), lat: +(+p.lat).toFixed(5), lng: +(+p.lng).toFixed(5), kraj: "" };
  if (!n) nazwij(M, x);
  return x;
};
export const zdejmijWybor = (M) => { M.wybor?.remove(); M.wybor = null; };
function pokazWybor(M, x, y) {
  if (!M.map || M.tryb !== "trasa" || !M.cel || !M.rodzaj) return;
  zdejmijWybor(M);
  const m = M.map.unproject([x, y]), { w } = wym(M), o = okienko(M), pelno = M.przez.length >= MAX_PRZEZ,
    el = document.createElement("div"), b = document.createElement("button");
  el.className = "m-tedy"; b.type = "button"; b.textContent = pelno ? t("Najwyżej {n} punktów", { n: MAX_PRZEZ }) : t("Jedź tędy"); b.disabled = pelno;
  b.onclick = e => { e.stopPropagation(); zdejmijWybor(M); dodajPunkt(M, zWspolrzednych(M, m)); };
  el.append(b);
  const pion = y - o.y0 < 84 ? "top" : "bottom", bok = x < 90 ? "-left" : x > w - 90 ? "-right" : "";
  el.classList.add(pion === "top" ? "dol" : "gora");
  M.wybor = new M.GL.Marker({ element: el, anchor: pion + bok, offset: [bok === "-left" ? -14 : bok ? 14 : 0, 0] }).setLngLat(m).addTo(M.map);
  ["aria-label", "role", "tabindex"].forEach(k => el.removeAttribute(k));
  sel("#m-stan").textContent = b.textContent;
}
export function przytrzymanie(M, k) {
  let p = null, tp;
  const stop = () => { clearTimeout(tp); p = null; }, na = e => { const r = k.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  k.addEventListener("pointerdown", e => {
    const drugi = !e.isPrimary;
    stop(); M.poPrzytrzymaniu = false;
    if (drugi || e.button || e.target.closest(".maplibregl-marker")) return;
    p = { x: e.clientX, y: e.clientY };
    tp = setTimeout(() => { p = null; if (M.tryb === "trasa" && M.cel) { M.poPrzytrzymaniu = true; pokazWybor(M, ...na(e)); } }, 500);
  }, true);
  k.addEventListener("pointermove", e => { if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) stop(); }, true);
  for (const z of ["pointerup", "pointercancel", "wheel"]) k.addEventListener(z, stop, { capture: true, passive: true });
  k.addEventListener("contextmenu",
    e => {
      if (M.tryb !== "trasa" || e.target.closest(".maplibregl-marker")) return;
      e.preventDefault();
      stop();
      if (!M.poPrzytrzymaniu) pokazWybor(M, ...na(e));
    }, true);
}
