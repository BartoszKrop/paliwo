/* Ekran startowy: home() rysuje tablice wyjazdów, uwaga() i status() pokazują stan zapisu w bazie. */
import { balances } from "../calc.js";
import * as cloud from "../cloud.js";
import { t as _ } from "../jezyk.js";
import * as mt from "../mountained.js";
import { kolejno, pobytKoniec, koniec, pobyty, biezacyPobyt, nowyWpis } from "../pobyt.js";
import * as ceny from "../stacje.js";
import { S, T } from "../stan.js";
import { esc, nm, tarcza, wn, fmt, $, dlg } from "../ui.js";
import { IK } from "../znaki.js";
import { mapaPaliw } from "./ceny.js";
import { kartaAuta, kartaKlik, oknoAuta } from "./auto.js";
import { gdzieAuto } from "./dane-auta.js";
import { backupForm } from "./dane.js";
import { tripForm } from "./edycja.js";
import { znakMt } from "./mountained.js";
import { rideForm } from "./przejazd.js";
import { szkiceTablice, szkiceKlik } from "./szkice.js";
import { teraz as trwa } from "./wycieczka.js";
import { costForm } from "./wydatek.js";
import { ustawWidok, pasek, app, wejdz, wejdzW } from "./widok.js";

const ekipaS = t => {
  const l = (t.mies ? kolejno(t) : t.ppl).filter(p => p !== "me"), n = t.mies && l.length > 8 ? 7 : l.length;
  return l.length ? `<span class="tarcze" role="img" aria-label="${esc(l.map(nm).join(", "))}">${l.slice(0, n).map(tarcza).join("")}${
    n < l.length ? `<span class="tarcza wiecej">+${l.length - n}</span>` : ""}</span>` : "";
};
/* ta sama liczba co V w sw.js (pilnuje test): widać, czy telefon ma już nową wersję */
const WERSJA = 40;
/* dodawanie prosto ze startu: pod tytułem okna widać (i można zmienić) pobyt, do którego trafi wpis */
function dodajDo(id, forma) {
  const t = T(id);
  forma(t);
  dlg.querySelector(".gora").insertAdjacentHTML("afterend", `<div class="gdzie"><label for="gd">${_("Dodajesz do")}</label><select id="gd">${
    pobyty().map(x => `<option value="${esc(x.id)}"${x.id === id ? " selected" : ""}>${esc(wn(x.name))}</option>`).join("")}</select></div>`);
  $("#gd").onchange = e => dodajDo(e.target.value, forma);
}
export function home() {
  nowyWpis.id = null;
  ustawWidok({});
  pasek("#E6EAEB");
  const ts = S.trips.map(t => { return { t, b: balances(t), done: t.mies ? pobytKoniec(t) : koniec(t) }; }).sort((x, y) => x.done - y.done || y.t.at - x.t.at);
  const p = biezacyPobyt();
  app.className = "start";
  app.innerHTML = `<header class="marka"><h1>Paliwo <small class="wersja">v${WERSJA}</small></h1><button class="ib" id="moje" aria-label="${_("Moje auto")}">${IK.auto}</button><button class="ib" id="pal" aria-label="${_("Ceny paliw")}">${IK.dystrybutor}</button><button class="ib" id="bk" aria-label="${_("Dane i ustawienia")}">${IK.dane}</button></header>
  <div class="slupki">${gdzieAuto()}${kartaAuta()}${szkiceTablice()}${S.trips.flatMap(t => trwa(t).map(w => `<button class="tablica biala auto" data-tw="${esc(t.id)}/${esc(w.id)}"><span class="nazwa">${esc(wn(w.n))}</span><small>${
    _("W ramach: {gdzie}", { gdzie: esc(wn(t.name)) })}</small></button>`)).join("")}${ts.map(({ t, b, done }) => done
    ? `<button class="tablica koniec" data-t="${esc(t.id)}"><span class="nazwa">${esc(wn(t.name))}${
    t.mt ? `<span class="zmt sam">${IK.gory}<span class="sr">Mountained</span></span>` : ""}</span><span class="stan">${_("Rozliczone")}</span></button>`
    : `<button class="tablica" data-t="${esc(t.id)}"><span class="lewo"><span class="nazwa">${esc(wn(t.name))}</span>${t.mt ? znakMt : ""}${ekipaS(t)}</span>${
    b.total || t.settle.length
      ? `<span class="prawo">${
      b.bal.me ? `<b>${fmt(Math.abs(b.bal.me), t.cur)}</b><span>${b.bal.me > 0 ? _("dostajesz") : _("oddajesz")}</span>` : `<span>${_("jesteś na zero")}</span>`}</span>`
      : ""}</button>`).join("")
    || `<button class="tablica dokad" id="nt"><span class="nazwa">${_("Dokąd jedziesz?")}</span>${IK.strzalka}</button>`}${
    p ? `<button class="tablica biala" id="nt"><span class="nazwa">${_("Nowy wyjazd")}</span></button>` : ""}</div>
  ${mt.konto() ? "" : `<a class="mtn" id="mn0" href="https://mountained.pl" target="_blank" rel="noopener noreferrer">${IK.gory}<span class="m"><b>Mountained</b><small>${_("Planuj wyjazdy w góry")}</small></span>${IK.strzalka}</a>`}
  ${p ? `<div class="bar"><div class="dwa"><button class="btn pri" id="ar">${IK.auto}<span>${_("Przejazd")}</span></button><button class="btn pri" id="ad">${IK.wozek}<span>${_("Wydatek")}</span></button></div></div>`
    : ts.length ? `<div class="bar"><button class="btn pri" id="nt">${_("Nowy wyjazd")}</button></div>` : ""}`;
  app.querySelectorAll("[data-t]").forEach(b => (b.onclick = () => wejdz(b.dataset.t)));
  app.querySelectorAll("[data-tw]").forEach(b => (b.onclick = () => wejdzW(...b.dataset.tw.split("/"))));
  szkiceKlik();
  kartaKlik();
  if ($("#nt")) $("#nt").onclick = () => tripForm();
  if (p) {
    $("#ar").onclick = () => dodajDo(p.id, rideForm);
    $("#ad").onclick = () => dodajDo(p.id, costForm);
  }
  $("#moje").onclick = () => oknoAuta();
  $("#bk").onclick = backupForm;
  $("#pal").onclick = () => mapaPaliw({ dom: (ts.find(x => x.t.mies && x.t.dom) || { t: {} }).t.dom || ceny.VADUZ });
  uwaga();
}
/* czerwona kropka na ikonie danych: tylko gdy trzeba coś zrobić (kod albo logowanie) */
export function uwaga() {
  const b = $(".marka #bk"), k = mt.konto(),
    co = [cloud.state === "bad" ? _("Baza nie przyjmuje kodu") : "", k && k.stan === "login" ? _("Zaloguj się ponownie do Mountained") : ""].filter(Boolean).join(", ");
  if (!b) return;
  b.classList.toggle("kropka", !!co);
  b.setAttribute("aria-label", _("Dane i ustawienia") + (co ? ": " + co : ""));
}
export function status() {
  const el = $("#st"), s = cloud.state;
  uwaga();
  if (!el) return;
  el.textContent = { off: "", wait: _("Czeka na zapis w bazie"), ok: _("Zapisane w bazie"), bad: _("Baza nie przyjmuje kodu") }[s];
  el.className = "st " + s;
}
