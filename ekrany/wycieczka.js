/* Krótki wyjazd w ramach pobytu: wycView() ekran, wycForm() edycja, wycRzad() lista w pobycie, dolaczWyjazd() wciąga osobny wyjazd. Liczenie: wyjazdy.js. */
import { balances } from "../calc.js";
import { t as _, LOC } from "../jezyk.js";
import { trasy, uzytoPobytu, nowyWpis, nowsze, dzien } from "../pobyt.js";
import { S, T, save } from "../stan.js";
import { esc, wn, fmt, nm, tarcza, kwota, $, okno, dlg, doZapisu, date, toast, press, today } from "../ui.js";
import { wyc, wWyjezdzie, luzne, wycMiesiaca, dolacz, bez, splacone, osobno } from "../wyjazdy.js";
import { IK } from "../znaki.js";
import { udzialOsoby } from "./osoby.js";
import { rate } from "./pola.js";
import { rideForm } from "./przejazd.js";
import { odslon } from "./ruch.js";
import { szkiceRzedy, szkiceKlik } from "./szkice.js";
import { app, pasek, ustawWidok, wejdz, wejdzW, wsteczDo } from "./widok.js";
import { costForm } from "./wydatek.js";
import { postoje, postojeKlik } from "./wyjazd.js";

const podmien = (id, f) => { const i = S.trips.findIndex(t => t.id === id); if (i >= 0) S.trips[i] = f(S.trips[i]); };
/* „27–30 grudnia”, „30 grudnia – 2 stycznia” */
export const dni = w => {
  const d = x => new Date(x + "T12:00:00");
  return w.od === w.do ? date(w.od, { day: "numeric", month: "long" }) : new Intl.DateTimeFormat(LOC, { day: "numeric", month: "long" }).formatRange(d(w.od), d(w.do));
};
/* rzędy w pobycie; dotknięcie otwiera krótki wyjazd */
export const wycRzad = (caly, m) => {
  const l = m ? wycMiesiaca(caly, m) : caly.wyc || [];
  return `${l.length ? `<h3>${_("Krótkie wyjazdy")}</h3>${l.map(w => `<button type="button" class="row" data-w="${esc(w.id)}"><span class="m">${esc(wn(w.n))}<small>${esc(dni(w))}</small></span><span class="v">${
    fmt(balances(wWyjezdzie(caly, w)).total, caly.cur)}</span>${IK.strzalka}</button>`).join("")}` : ""}<button type="button" class="lk" id="wn">+ ${_("Krótki wyjazd")}</button>`;
};
export const teraz = t => (t.wyc || []).filter(w => w.od <= today() && w.do >= today());

export function wycView(caly, w) {
  const t = wWyjezdzie(caly, w), { total, paid, owe, missing } = balances(t), gdzie = esc(wn(caly.name)), luz = luzne(caly, w).sort(nowsze), dodany = nowyWpis.id;
  nowyWpis.id = null;
  ustawWidok({ id: caly.id + "/" + w.id });
  uzytoPobytu(caly.id);
  pasek("#0A4DA6");
  app.className = "wyjazd";
  app.innerHTML = `<header class="szyld"><div class="pas"><button class="ib" id="bk" aria-label="${_("Wstecz")}">${IK.wstecz}</button><button class="ib" id="ed" aria-label="${_("Edytuj wyjazd")}">${IK.edytuj}</button></div>
    <h1>${esc(wn(w.n))}</h1><p class="wramach">${esc(dni(w))}</p>
    ${t.ppl.length < 2 ? "" : `<div class="ekipa">${t.ppl.map(p => `<button data-o="${esc(p)}" aria-label="${esc(nm(p))}">${tarcza(p)}</button>`).join("")}</div>`}
    ${total ? `<p>${_("Koszt wyjazdu")}</p>${kwota("ile", fmt(total, t.cur))}` : ""}${trasy(t) ? `<div class="trasy">${trasy(t)}</div>` : ""}</header>
  <section class="dlugi"><button type="button" class="row" id="wr0"><span class="m">${_("W ramach: {gdzie}", { gdzie })}<small>${_("rozliczane razem, co miesiąc")}</small></span>${IK.strzalka}</button>
    ${total ? `<h3>${_("Udział każdego")}</h3>${t.ppl.map(p => `<button type="button" class="row" data-o="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}<small>${
      _("Zapłacone {a}", { a: fmt(paid[p], t.cur) })}</small></span><span class="v">${fmt(owe[p], t.cur)}</span></button>`).join("")}` : ""}
    ${luz.length ? `<details id="d5"><summary>${_("Inne wpisy z tych dni")} (${luz.length})</summary>${luz.map(c =>
      `<div class="para"><div class="row"><span class="m">${esc(wn(c.w))}<small>${esc(dzien(c.dt))}, ${fmt(Math.round(c.a * 100), c.cu)}</small></span></div><button type="button" class="btn maly" data-wl="${
        esc(c.id)}" aria-label="${_("Dodaj")}: ${esc(wn(c.w))}">${_("Dodaj")}</button></div>`).join("")}</details>` : ""}</section>
  ${szkiceRzedy(caly.id, w.id)}
  <section class="trasa"><div class="hd"><h2>${t.costs.length ? _("Wydatki") : _("Brak wydatków")}</h2>${total ? `<b>${fmt(total, t.cur)}</b>` : ""}</div>${
    missing ? `<p class="uwaga">${_("Bez kursu: {n}. Nie wliczone do sumy.", { n: missing })}</p>` : ""}<div class="droga">${postoje(t)}</div></section>
  <div class="bar"><div class="dwa"><button class="btn pri" id="ar">${IK.auto}<span>${_("Przejazd")}</span></button><button class="btn pri" id="ad">${IK.wozek}<span>${_("Wydatek")}</span></button></div></div>`;
  if (dodany) odslon(app.querySelector(`[data-c="${CSS.escape(dodany)}"]`));
  $("#bk").onclick = () => wsteczDo(caly.id);
  $("#ed").onclick = () => wycForm(caly, w);
  $("#wr0").onclick = () => wejdz(caly.id);
  $("#ar").onclick = () => rideForm(caly, null, null, w);
  $("#ad").onclick = () => costForm(caly, null, w);
  app.querySelectorAll("[data-o]").forEach(b => (b.onclick = () => udzialOsoby(t, b.dataset.o)));
  app.querySelectorAll("[data-wl]").forEach(b => (b.onclick = () => { const c = T(caly.id)?.costs.find(x => x.id === b.dataset.wl); if (c) { c.tr = w.id; save(); } }));
  szkiceKlik();
  postojeKlik(caly, t);
}

export const poleDni = (od = "", doo = "") => `<div class="kmy" id="wd"><div><label for="wod">${_("Pierwszy dzień")}</label><input class="in" type="date" id="wod" value="${od}"></div><div><label for="wdo">${
  _("Ostatni dzień")}</label><input class="in" type="date" id="wdo" value="${doo}"></div></div>`;
/* [od, do] albo tekst błędu */
export const czytajDni = () => {
  const od = $("#wod").value, doo = $("#wdo").value;
  return !od || !doo ? _("Wybierz daty wyjazdu") : od > doo ? _("Koniec jest przed początkiem") : [od, doo];
};
function wycForm(caly, w) {
  const sel = new Set(w.ppl || ["me"]), uzyte = new Set(wWyjezdzie(caly, { ...w, ppl: [] }).ppl);
  okno({
    title: _("Edytuj wyjazd"),
    body: `<div class="f"><label for="tn">${_("Nazwa")}</label><input class="in" id="tn" maxlength="60" value="${esc(wn(w.n))}"></div>${poleDni(w.od, w.do)}
    ${caly.ppl.length > 1 ? `<div class="f"><div class="lb" id="wol">${_("Kto jedzie poza Tobą")}</div><div class="chips" id="wo" role="group" aria-labelledby="wol">${caly.ppl.filter(p => p !== "me").map(p =>
      `<button type="button" class="chip" data-p="${esc(p)}" aria-pressed="${sel.has(p) || uzyte.has(p)}"${uzyte.has(p) ? " disabled" : ""}>${tarcza(p)}<span>${esc(nm(p))}</span></button>`).join("")}</div></div>` : ""}
    <button type="button" class="btn" id="wos">${_("Zrób z tego osobny wyjazd")}</button>`,
    foot: `<button type="button" class="btn bad" id="dl">${_("Usuń")}</button><button class="btn pri">${_("Zapisz")}</button>`,
    submit: () => {
      const d = czytajDni(), x = wyc(T(caly.id), w.id);
      if (typeof d === "string") return d;
      if (x) Object.assign(x, { n: doZapisu($("#tn").value.trim()) || "Wyjazd", od: d[0], do: d[1], ppl: ["me", ...caly.ppl.filter(p => p !== "me" && (sel.has(p) || uzyte.has(p)))] });
      save();
    }
  });
  if ($("#wo")) $("#wo").onclick = e => {
    const b = e.target.closest("[data-p]"), p = b?.dataset.p;
    if (!p) return;
    if (!sel.delete(p)) sel.add(p);
    press(b, sel.has(p));
  };
  /* wpisy zostają w pobycie; „Cofnij” oddaje im etykietę */
  $("#dl").onclick = () => {
    const ids = new Set(T(caly.id).costs.filter(c => c.tr === w.id).map(c => c.id));
    dlg.close();
    podmien(caly.id, p => bez(p, w.id));
    save();
    wsteczDo(caly.id);
    toast(_("Wyjazd usunięty, wpisy zostały w: {gdzie}", { gdzie: wn(caly.name) }), _("Cofnij"), () => {
      const p = T(caly.id);
      if (!p || wyc(p, w.id)) return;
      (p.wyc ||= []).push(w);
      p.costs.forEach(c => { if (ids.has(c.id) && !c.tr) c.tr = w.id; });
      save();
    });
  };
  $("#wos").onclick = () => {
    const p = T(caly.id);
    if (splacone(p, w.id)) { $("#er").textContent = _("W tym miesiącu są już spłaty. Cofnij je najpierw"); return; }
    const t = osobno(p, w.id, Date.now()), costs = p.costs.filter(c => c.tr === w.id);
    dlg.close();
    podmien(caly.id, x => bez(x, w.id, true));
    S.trips.push(t);
    history.replaceState(null, "", "#" + t.id);
    save();
    toast(_("To teraz osobny wyjazd"), _("Cofnij"), () => {
      /* dopisane po odłączeniu nie może zginąć */
      if (!T(caly.id) || T(t.id)?.costs.length !== costs.length) return;
      S.trips = S.trips.filter(x => x.id !== t.id);
      podmien(caly.id, x => ({ ...x, costs: [...x.costs, ...costs], wyc: [...(x.wyc || []), w] }));
      history.replaceState(null, "", "#" + caly.id + "/" + w.id);
      save();
    });
  };
}
/* nowy krótki wyjazd w pobycie */
export function nowyW(id, w) {
  const p = T(id);
  p.ppl = [...new Set([...p.ppl, ...w.ppl])];
  (p.wyc ||= []).push(w);
  wejdzW(id, w.id);
}
/* osobny wyjazd wchodzi do pobytu. Zwraca tekst błędu albo nic */
export async function dolaczWyjazd(idT, idP, w) {
  const t0 = T(idT), p0 = T(idP), kursy = {};
  if (t0.settle.length) return _("W tym wyjeździe są już spłaty. Cofnij je najpierw albo zostaw go osobno");
  if (t0.cur !== p0.cur) for (const c of t0.costs) {
    if (c.cu === p0.cur || kursy[c.cu + c.dt]) continue;
    const r = await rate(c.cu, p0.cur, c.dt);
    if (!(r.v > 0)) return _("Nie udało się pobrać kursu, spróbuj później");
    kursy[c.cu + c.dt] = r.v;
  }
  /* w trakcie pytania o kurs synchronizacja mogła podmienić dane */
  const t = T(idT), p = T(idP);
  if (!t || !p || t.costs.some(c => t.cur !== p.cur && c.cu !== p.cur && !kursy[c.cu + c.dt])) return _("Spróbuj jeszcze raz");
  podmien(idP, x => dolacz(x, t, w, (cu, dt) => kursy[cu + dt]));
  S.trips = S.trips.filter(x => x.id !== idT);
  history.replaceState(null, "", "#" + idP + "/" + w.id);
  save();
  toast(_("Dołączony do: {gdzie}", { gdzie: wn(p.name) }), _("Cofnij"), () => {
    if (!T(idP) || T(idT)) return;
    const byly = new Set(t.costs.map(c => c.id));
    podmien(idP, x => { const o = bez(x, w.id); return { ...o, costs: o.costs.filter(c => !byly.has(c.id)) }; });
    S.trips.push(t);
    history.replaceState(null, "", "#" + idT);
    save();
  });
}
