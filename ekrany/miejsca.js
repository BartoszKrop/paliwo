/* Miejsca w oknie przejazdu: podpowiadaj() pod polem, startem() skąd się rusza, zGps() i kursCHF(). */
import { odl } from "../droga.js";
import { t as _ } from "../jezyk.js";
import { STARTY, CELE } from "../miejsca.js";
import * as ceny from "../stacje.js";
import { S } from "../stan.js";
import { esc, wn, $, doZapisu, today } from "../ui.js";
import { IK } from "../znaki.js";
import { rate } from "./pola.js";

/* podpowiedzi miejsc pod polem; starsza odpowiedź nigdy nie zastępuje nowszej */
export function podpowiadaj(pole, box, { blisko, wybrano, blad = () => {}, od = 3, brak = "" }) {
  let nr = 0, tm, l = [];
  const stop = () => { clearTimeout(tm); nr++; l = []; box.innerHTML = ""; };
  const szukaj = async () => {
    const q = pole.value.trim(), my = ++nr;
    if (q.length < od) return stop();
    try {
      const x = await ceny.miejsca(q, blisko?.());
      if (my !== nr || !box.isConnected) return;
      l = x;
      box.innerHTML = l.length
        ? `<div class="panel">${
        l.map((m, i) => `<button type="button" class="row" data-j="${i}"><span class="m">${esc(m.n)}<small>${
          esc([m.region, ceny.KRAJE[m.kraj] || m.kraj].filter(Boolean).join(", "))}</small></span></button>`).join("")}</div>`
        : brak ? `<p class="pusto">${brak}</p>` : "";
    } catch (e) { if (my === nr && box.isConnected) { stop(); blad(e.message); } }
  };
  const wez = m => { stop(); wybrano(m); };
  pole.addEventListener("input", () => { blad(""); nr++; clearTimeout(tm); if (pole.value.trim().length < od) stop(); else tm = setTimeout(szukaj, 350); });
  pole.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    e.preventDefault(); /* Enter wybiera miejsce, nie zapisuje wpisu */
    if (l[0] && l[0].n.toLowerCase().startsWith(pole.value.trim().toLowerCase())) wez(l[0]);
    else if (od < 3) { clearTimeout(tm); szukaj(); }
    else pole.blur();
  });
  box.onclick = e => { const b = e.target.closest("[data-j]"); if (b) wez(l[b.dataset.j]); };
  /* stuknięcie gdzie indziej chowa listę; przyciski dopiero po kliknięciu, żeby nie uciekły spod palca */
  const okno = pole.closest("form,.tresc"), poza = e => { if (l.length && !box.contains(e.target) && e.target !== pole) stop(); };
  okno.addEventListener("click", poza);
  okno.addEventListener("focusin", e => { if (e.target.matches("input,select")) poza(e); });
  return stop;
}
/* kafelek jak drogowskaz: nazwa i mały dopisek */
export const drogowskaz = (dane, n, dop = "", ik = "") =>
  `<button type="button" class="drg" ${dane}>${ik}<span>${esc(n)}</span>${dop ? `<small>${esc(dop)}</small>` : ""}</button>`;
export const kmMiedzy = (a, b) => odl([a.lng, a.lat], [b.lng, b.lat]);
export const toSamo = (a, b) => a.lat === b.lat && a.lng === b.lng;
const MOJE = "Moje położenie";
/* położenie zaokrąglone do ok. 100 m; blisko gotowego miejsca ma jego nazwę */
export function zGps(p) {
  const m = { lat: +p.lat.toFixed(3), lng: +p.lng.toFixed(3) }, x = [...STARTY, ...CELE].map(y => ({ n: y.n, d: kmMiedzy(y, p) })).sort((a, b) => a.d - b.d)[0];
  return { n: x.d < 2 ? x.n : MOJE, ...m };
}
/* skąd się rusza: jeden wiersz „Z: Vaduz”, a pod „Zmień” gotowe miejsca i szukanie */
export const poleStartu = (lab, m) =>
  `<div class="zwin skad"><span>${lab}: <b id="dom-n">${m ? esc(wn(m.n))
    : _("Tu, gdzie jestem")}</b> <small id="dom-s"></small></span><button type="button" class="lk" id="dom-b" aria-expanded="false" aria-label="${_("Zmień miejsce startu")}">${_("Zmień")}</button></div>
    <div id="dom-w" hidden><div class="cele" id="dom-k" role="group" aria-label="${_("Skąd ruszasz")}"></div><input class="in" id="dom-i" type="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${_("Inne miejsce lub adres")}" aria-label="${_("Szukaj miejsca startu")}"><div id="dom-l"></div></div>
    <div class="err" id="dom-e" role="alert"></div>
    <div id="dom-u" hidden><button type="button" class="lk" id="dom-z">${_("Ustaw jako stały")}</button><div id="dom-f" hidden><label for="dom-x">${_("Nazwa")}</label><div class="ln"><input class="in" id="dom-x" maxlength="60" autocomplete="off" enterkeyhint="done"><button type="button" class="btn" id="dom-o">${_("Zapisz")}</button></div></div></div>`;
/* dom() = stały start, teraz() = wybrany (null, gdy jeszcze szuka położenia); wybrano(m), tutaj() ustawiają go.
   ustaw(nazwa) zapisuje wybrany jako stały; zamiast tego nazwa(n) zmienia nazwę od razu (w „Edytuj”) */
export function startem({ dom, teraz, wybrano, tutaj, ustaw, nazwa }) {
  const w = $("#dom-w"), b = $("#dom-b"), i = $("#dom-i"), k = $("#dom-k"), x = $("#dom-x"), f = $("#dom-f"), z = $("#dom-z"), blad = $("#dom-e");
  let gotowe = [], recznie = false;
  const pokaz = () => {
    const m = teraz(), d = dom(), kolej = !!m && !toSamo(m, d), otw = !w.hidden;
    gotowe = [d, ...STARTY.filter(s => kmMiedzy(s, d) > 1.5)];
    k.innerHTML = drogowskaz('data-z="tu"', _("Tu, gdzie jestem"), "", IK.tutaj)
      + gotowe.map((s, j) => drogowskaz(`data-z="${j}" aria-pressed="${!!m && toSamo(s, m)}"`, wn(s.n))).join("");
    $("#dom-n").textContent = m ? wn(m.n) : _("Tu, gdzie jestem");
    $("#dom-s").textContent = m ? "" : _("szukam…");
    $("#dom-u").hidden = nazwa ? !otw : !(kolej && (otw || recznie));
    z.hidden = !!nazwa || !f.hidden;
    if (nazwa) { f.hidden = false; $("#dom-o").hidden = true; }
    if (document.activeElement !== x) x.value = m ? (m.n === MOJE && !nazwa ? _("Akademik") : wn(m.n)) : "";
    b.setAttribute("aria-expanded", otw);
  };
  const rozwin = on => { w.hidden = !on; pokaz(); },
    wez = (m, tu) => {
      stop();
      i.value = "";
      blad.textContent = "";
      recznie = true;
      if (!nazwa) f.hidden = true;
      w.hidden = true;
      tu ? tutaj() : wybrano({ n: m.n.slice(0, 60) || "Start", lat: m.lat, lng: m.lng });
      pokaz();
      b.focus({ preventScroll: true });
    },
    stop = podpowiadaj(i, $("#dom-l"), { blisko: dom, blad: e => (blad.textContent = e), wybrano: m => wez(m), brak: _("Nie ma takiego miejsca") });
  b.onclick = () => { stop(); blad.textContent = ""; if (!nazwa) f.hidden = true; rozwin(w.hidden); };
  k.onclick = e => { const y = e.target.closest("[data-z]"); if (y) y.dataset.z === "tu" ? wez(null, true) : wez(gotowe[y.dataset.z]); };
  z.onclick = () => { f.hidden = false; pokaz(); x.focus(); x.select(); };
  const zapisz = () => { ustaw(doZapisu(x.value.trim()) || teraz().n); f.hidden = true; w.hidden = true; recznie = false; pokaz(); b.focus({ preventScroll: true }); };
  $("#dom-o").onclick = zapisz;
  x.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); nazwa ? x.blur() : zapisz(); } };
  if (nazwa) x.oninput = () => { const n = x.value.trim(); if (n) { nazwa(doZapisu(n)); pokaz(); } };
  pokaz();
  return { pokaz, blad };
}
export const doCzasu = (p, ms) => new Promise((ok, zle) => { const t = setTimeout(() => zle(new Error("czas")), ms); p.then(ok, zle).finally(() => clearTimeout(t)); });
/* ile euro za franka; bez sieci ostatni znany */
let kursDnia = null;
export async function kursCHF() {
  if (kursDnia && kursDnia.d === today()) return kursDnia.v;
  const r = await doCzasu(rate("CHF", "EUR", today()), 2500).catch(() => null);
  if (r && r.v && !r.old) kursDnia = { d: today(), v: r.v };
  return (r && r.v) || S.rates.CHFEUR || null;
}
