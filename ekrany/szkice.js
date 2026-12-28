/* „Do dokończenia”: przejazdy, którym czegoś brakuje. Leżą tylko w telefonie („paliwo.szkice”), poza wydatkami, więc nie psują sald, bazy ani kopii.
   Szkic = { id, t, tr, dt, w, km, r, l, p, cu, by, sp, c, skad }; gotowy przejazd dostaje to samo id, więc zostają przy nim kilometry z licznika. */
import { oddaj, przypisz } from "../auto.js";
import { t as _ } from "../jezyk.js";
import { dzien } from "../pobyt.js";
import { S, T } from "../stan.js";
import { esc, wn, lb, toast, okno2, dlg2, $ } from "../ui.js";
import { wyc } from "../wyjazdy.js";
import { IK } from "../znaki.js";
import { rideForm } from "./przejazd.js";
import { render } from "./widok.js";

const KEY = "paliwo.szkice";
const wszystkie = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(x) ? x : []; } catch { return []; } };
const zapisz = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { toast(_("Nie udało się zapisać danych w telefonie")); return false; } };
export const zapiszSzkic = s => zapisz([...wszystkie().filter(x => x.id !== s.id), s]);
export const usunSzkic = id => zapisz(wszystkie().filter(x => x.id !== id));
/* wyjazd mógł w międzyczasie zostać dołączony do pobytu albo z niego wyjęty; skasowany chowa swoje szkice */
const miejsce = s => {
  if (s.tr && T(s.tr)) return { ...s, t: s.tr, tr: undefined };
  if (T(s.t)) return { ...s, tr: wyc(T(s.t), s.tr) ? s.tr : undefined };
  const p = S.trips.find(t => wyc(t, s.t));
  return p && { ...s, t: p.id, tr: s.t };
};
export const szkice = (t, tr) => wszystkie().map(miejsce).filter(s => s && (!t || s.t === t) && (!tr || s.tr === tr)).sort((a, b) => (a.dt < b.dt ? 1 : -1));
export const brakuje = s => [s.km > 0 ? "" : _("kilometry"), s.l > 0 ? "" : _("spalanie"), s.p > 0 ? "" : _("cena litra"), s.sp.length ? "" : _("kto jedzie")].filter(Boolean).join(", ");

const nazwa = s => esc([wn(s.w || "Przejazd"), s.km > 0 ? lb(s.km, 1) + " km" : ""].filter(Boolean).join(", "));
const pod = s => esc(dzien(s.dt) + (brakuje(s) ? ". " + _("Brakuje: {co}", { co: brakuje(s) }) : ""));
/* tablice na starcie */
export const szkiceTablice = () => szkice().map(s =>
  `<button type="button" class="tablica biala auto" data-sz="${esc(s.id)}"><span class="nazwa">${_("Dokończ: {co}", { co: nazwa(s) })}</span><small>${pod(s)}</small></button>`).join("");
/* rzędy w wyjeździe */
export const szkiceRzedy = (t, tr) => {
  const l = szkice(t, tr);
  return l.length ? `<section class="dlugi wycs"><h3>${_("Do dokończenia, nie wliczone")}</h3>${l.map(s =>
    `<button type="button" class="row" data-sz="${esc(s.id)}"><span class="m">${nazwa(s)}<small>${pod(s)}</small></span>${IK.strzalka}</button>`).join("")}</section>` : "";
};
export const szkiceKlik = () => document.querySelectorAll("#app [data-sz]").forEach(b => (b.onclick = () => {
  const s = szkice().find(x => x.id === b.dataset.sz);
  if (s) rideForm(T(s.t), null, null, wyc(T(s.t), s.tr), s);
}));
export function skasujSzkic(s) {
  usunSzkic(s.id);
  const km = oddaj(s.id);
  render();
  toast(_("Przejazd usunięty"), _("Cofnij"), () => { zapiszSzkic(s); if (km) przypisz(km, s.id); render(); });
}
/* rozliczanie miesiąca z niedokończonym przejazdem: raz zapytaj */
export function mimoSzkicow(t, m, dalej) {
  const l = szkice(t).filter(s => s.dt.slice(0, 7) === m);
  if (!l.length) return dalej();
  okno2(_("Zostało coś do dokończenia"), `${l.map(s => `<div class="row"><span class="m">${nazwa(s)}<small>${pod(s)}</small></span></div>`).join("")}<div class="dubel"><button type="button" class="btn pri" id="sz0">${
    _("Najpierw dokończę")}</button><button type="button" class="btn" id="sz1">${_("Rozlicz mimo to")}</button></div>`);
  $("#sz0").onclick = () => dlg2.close();
  $("#sz1").onclick = () => { dlg2.close(); dalej(); };
}
