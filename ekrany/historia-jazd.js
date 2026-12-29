/* Wszystkie jazdy auta: rokForm() statystyki roku i lista dzień po dniu, jazdaForm() jedna jazda z kształtem drogi i nazwą („to było tu”),
   polaczStare() kojarzy stare jazdy z przejazdami wpisanymi kiedyś ręcznie. */
import { profil, pobierzStarsze } from "../auto.js";
import { zbior, zapiszZbior, rok, lata, dzienJazdy, pusty, nazwij, skojarz, przywroc, zywe, zapomnij } from "../jazdy.js";
import { t as _, ile, LOC } from "../jezyk.js";
import { CELE } from "../miejsca.js";
import { dzien, jazda } from "../pobyt.js";
import { S } from "../stan.js";
import { okno, esc, wn, doZapisu, lb, $, dlg, toast } from "../ui.js";
import { IK } from "../znaki.js";
import { godz, rysunek, obok, wiersze, wpisy, doPrzejazdu, oddajKm } from "./jazdy.js";
import { trasaForm, wynikiForm } from "./szukaj-trasy.js";
import { render } from "./widok.js";

const km1 = x => lb(x, 1) + "\u00a0km", minut = ms => Math.max(1, Math.round(ms / 6e4)), PORCJA = 14;
/* tylko przejazdy, które zapłaciłeś Ty: cudzym autem licznik się nie ruszył */
export const polaczStare = () => skojarz(S.trips.flatMap(t => t.costs.filter(c => jazda(c) && c.by === "me").map(c => ({ id: c.id, t: t.id, w: c.w, l: c.fu.l, km: c.fu.km, dt: c.dt, c: c.fu.c }))));
/* nazwa z zapisanego przejazdu jest świeższa niż zapamiętana przy jeździe */
const nazwa = (j, wpis) => (j.id && wpis(j.id)?.w) || j.n || "";
const stan = j => (!j.st ? _("Do sprawdzenia") : j.st === 1 ? _("Dodana jako przejazd") : j.st === 2 ? _("Pominięta") : j.id ? _("Połączona z Twoim wpisem") : _("Tylko w historii"));

/* jeden wiersz na cel, choć prowadzi do niego kilka dróg; ile = ilu jazd się z nich nauczył. Same powroty i dłuższe układy pokazuje pierwsza noga */
function zapamietane(wpis) {
  const m = new Map();
  zywe(zbior().tr, wpis).filter(t => !t.pr).forEach(t => {
    const x = m.get(t.n) || { n: t.n, km: t.nogi[0].km, ile: 0, nogi: [], c: t.c };
    x.ile += t.prz.filter(p => p.ms > 0).length; x.c ||= t.c;
    if (x.nogi.length < 4) x.nogi.push(t.nogi[0]);
    m.set(t.n, x);
  });
  return [...m.values()].sort((a, b) => b.ile - a.ile).slice(0, 12);
}
export function rokForm(r, dni = PORCJA) {
  polaczStare();
  const l = zbior().j.filter(j => j.km > 0), lat = lata(l), rr = r || lat[0], x = rr && rok(l, rr), naj = x && Math.max(...x.mies, 1),
    nazwaM = i => new Date(2026, i, 15).toLocaleDateString(LOC, { month: "short" }), wpis = wpisy(), trasy = zapamietane(wpis), grupy = new Map(), starsze = profil()?.pleos;
  if (x) [...l].reverse().filter(j => dzienJazdy(j).startsWith(rr + "-")).forEach(j => grupy.set(dzienJazdy(j), [...(grupy.get(dzienJazdy(j)) || []), j]));
  okno({
    title: _("Jazdy, {rok}", { rok: rr || new Date().getFullYear() }),
    body: `${x ? `${lat.length > 1 ? `<div class="chips">${lat.map(y => `<button type="button" class="chip" data-rok="${y}" aria-pressed="${y === rr}"><span>${y}</span></button>`).join("")}</div>` : ""}
    <div class="auwidok jrokw"><div class="auliczby"><div><b>${lb(x.km, 0)} km</b><span>${ile(x.ile, "jazda", "jazdy", "jazd")}</span></div><div><b>${lb(x.ms / 36e5, 0)} h</b><span>${_("za kierownicą")}</span></div>${
      x.wiadomo ? `<div><b>${Math.round((100 * x.zKims) / x.wiadomo)}%</b><span>${_("jazd z kimś obok")}</span></div>` : ""}</div>
      <div class="jmies" role="img" aria-label="${_("Kilometry w miesiącach")}: ${x.mies.map((v, i) => `${nazwaM(i)} ${lb(v, 0)}`).join(", ")}">${x.mies.map((v, i) =>
        `<div><em>${v >= 1 ? lb(v, 0) : ""}</em><i style="height:${v ? Math.max(3, (v / naj) * 100).toFixed(0) : 0}%"></i><span>${nazwaM(i)}</span></div>`).join("")}</div></div>
    ${x.cele.length ? `<h3 class="jh">${_("Najczęstsze cele")}</h3><div class="panel">${x.cele.map(c => `<div class="row"><span class="m">${esc(wn(c.n))}<small>${
      ile(c.ile, "przejazd", "przejazdy", "przejazdów")}</small></span><span class="v">${km1(c.km)}</span></div>`).join("")}</div>` : ""}
    <h3 class="jh">${_("Zapamiętane trasy")}</h3>${trasy.length ? `<div class="panel">${trasy.map((y, i) => `<div class="para"><button type="button" class="row" data-tr="${i}"><span class="m">${esc(wn(y.n))}<small>${
      y.ile ? ile(y.ile, "jazda", "jazdy", "jazd") : _("z mapy, jeszcze bez jazdy")}</small></span><span class="v">${km1(y.km)}</span></button><button type="button" class="btn maly" data-trx="${i}">${_("Usuń")}</button></div>`).join("")}</div>` : ""}
    <button type="button" class="btn jrokb jszt" id="jszt">${_("Dodaj trasę z mapy")}</button><p class="jinfo">${_("Wklej link z Google Maps albo wpisz cel. Znajdę podobne jazdy i będę ją podpowiadać następnym razem.")}</p>
    <h3 class="jh">${_("Wszystkie jazdy")}</h3>${[...grupy].slice(0, dni).map(([d, w]) => `<div class="jdzien">${esc(dzien(d))}, ${km1(w.reduce((a, j) => a + j.km, 0))}</div><div class="panel">${w.map(j => {
      const n = nazwa(j, wpis);
      return `<button type="button" class="row jaz" data-jz="${j.s}"><span class="m">${n ? esc(wn(n)) : godz(j.s)}<small>${n ? godz(j.s) + ", " : ""}${_("{n} min", { n: minut(j.ms) })}${j.pas === true ? ", " + _("ktoś jechał obok") : ""}</small></span>${
        rysunek(j, null, 64, 34, true)}<span class="v">${km1(j.km)}</span>${IK.strzalka}</button>`;
    }).join("")}</div>`).join("")}
    ${grupy.size > dni ? `<button type="button" class="btn jrokb" id="jwiecej">${_("Pokaż wcześniejsze")}</button>` : ""}` : `<p class="pusto">${_("Auto nie przysłało jeszcze żadnych jazd")}</p>`}
    ${starsze ? `<button type="button" class="btn jrokb" id="jstar">${_("Zapytaj auto o starsze jazdy")}</button><p class="jinfo" id="jstart" role="status"></p>` : ""}
    <p class="jinfo">${_("Historia jazd i miejsca parkowania są tylko w tym telefonie. Adres, pod którym stoi auto, podaje serwis Photon (OpenStreetMap).")}</p>
    ${x ? `<button type="button" class="btn bad jrokb" id="jkas">${_("Usuń historię jazd")}</button>` : ""}`
  });
  const wroc = y => { rokForm(rr, dni); dlg.scrollTop = y; };
  dlg.querySelectorAll("[data-rok]").forEach(b => (b.onclick = () => rokForm(b.dataset.rok)));
  dlg.querySelectorAll("[data-jz]").forEach(b => (b.onclick = () => { const y = dlg.scrollTop; jazdaForm(+b.dataset.jz, () => wroc(y)); }));
  if ($("#jszt")) $("#jszt").onclick = () => { const y = dlg.scrollTop; trasaForm(() => wroc(y)); };
  dlg.querySelectorAll("[data-tr]").forEach(b => (b.onclick = () => { const y = dlg.scrollTop, t = trasy[+b.dataset.tr]; wynikiForm({ n: t.n, c: t.c, warianty: t.nogi, zapisana: true }, () => wroc(y)); }));
  dlg.querySelectorAll("[data-trx]").forEach(b => (b.onclick = () => {
    const byl = zbior(), y = dlg.scrollTop, t = trasy[+b.dataset.trx];
    zapomnij(t.n); render(); wroc(y);
    toast(_("Trasa usunięta: {gdzie}", { gdzie: wn(t.n) }), _("Cofnij"), () => { zapiszZbior(byl); render(); if (dlg.open) wroc(y); });
  }));
  if ($("#jwiecej")) $("#jwiecej").onclick = () => { const y = dlg.scrollTop; rokForm(rr, dni + 30); dlg.scrollTop = y; };
  if (starsze) $("#jstar").onclick = async e => {
    const b = e.currentTarget, st = $("#jstart"), d = ms => new Date(ms).toLocaleDateString(LOC, { day: "numeric", month: "short" });
    b.disabled = true;
    try {
      const n = await pobierzStarsze((od, doo) => { st.textContent = _("Pytam o {od} – {do}…", { od: d(od), do: d(doo) }); });
      if (!st.isConnected) return;
      const y = dlg.scrollTop;
      if (n) wroc(y);
      b.disabled = false;
      $("#jstart").textContent = n ? _("Starsze jazdy: {n}", { n }) : _("Auto nie ma starszych jazd");
    } catch (er) { if (st.isConnected) { b.disabled = false; st.textContent = er.message; } }
  };
  if (x) $("#jkas").onclick = () => {
    const byl = zbior(), ost = byl.j.at(-1);
    /* ostatnia jazda zostaje bez śladu trasy: bez niej auto przysłałoby cały tydzień od nowa */
    zapiszZbior({ ...pusty(), lustro: byl.lustro, j: ost ? [{ s: ost.s, ms: 0, od: ost.do, do: ost.do, km: 0, kr: 0.1, z: [], st: 3 }] : [] });
    dlg.close();
    render();
    toast(_("Historia jazd usunięta"), _("Cofnij"), () => { zapiszZbior(byl); render(); });
  };
}

/* gotowe nazwy do dotknięcia: cele z przejazdów i już nazwane jazdy, najczęstsze pierwsze */
function nazwy() {
  const m = new Map(), dodaj = n => n && n !== "Przejazd" && m.set(n, (m.get(n) || 0) + 1);
  S.trips.forEach(t => t.costs.filter(jazda).forEach(c => dodaj(c.w)));
  zbior().j.forEach(j => !j.id && dodaj(j.n));
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
}
/* miejsce celu o tej nazwie: z zapisanych przejazdów albo gotowych celów; potrzebne do ceny paliwa w podpowiedzi */
function miejsceCelu(n) {
  const m = n.toLowerCase(), c = S.trips.flatMap(t => t.costs.filter(x => jazda(x) && x.fu.c && x.w.toLowerCase() === m)).at(-1)?.fu.c, g = CELE.find(x => x.n.toLowerCase() === m);
  return c || (g && { lat: g.lat, lng: g.lng, k: g.kraj });
}
const naMape = (p, co) => `<a href="https://www.google.com/maps/search/?api=1&amp;query=${+p.sz},${+p.dl}" target="_blank" rel="noopener noreferrer">${co}</a>`;

export function jazdaForm(s, wroc) {
  const j = zbior().j.find(x => x.s === s);
  if (!j) return wroc();
  const n = nazwa(j, wpisy()), swoja = j.st !== 1 && !(j.st === 3 && j.id && n), chce = nazwy().filter(x => x !== n);
  okno({
    title: n ? esc(wn(n)) : _("Jazda"),
    body: `<div class="japlan"><small>${esc(dzien(dzienJazdy(j)))}, ${godz(j.s)} – ${godz(j.s + j.ms)}</small><h3>${km1(j.km)}</h3>${rysunek(j, null, 320, 180) || `<p>${_("Tej jazdy nie da się narysować")}</p>`}</div>${wiersze([
      [_("Czas"), _("{n} min", { n: minut(j.ms) })], [_("Średnio"), _("{n} km/h", { n: lb(j.km / (j.ms / 36e5), 0) })],
      [_("Postój z włączonym silnikiem"), j.stoi === null || j.stoi === undefined ? "" : _("{n} min", { n: Math.round(j.stoi / 60) })], [_("Obok Ciebie"), obok([j])],
      [_("Skąd"), j.p ? naMape(j.p, _("na mapie")) : ""], [_("Miejsce parkowania"), j.k ? naMape(j.k, _("na mapie")) : _("nieznane")], [_("Stan"), stan(j)]])}
    <div class="f jnaz"><label for="jnz">${swoja ? _("To było tu") : _("Zmień, jeśli to była inna jazda")}</label><div class="ln"><input class="in" id="jnz" maxlength="60" autocomplete="off" autocapitalize="words" placeholder="${_("Nazwa miejsca")}" value="${esc(wn(j.id ? "" : n))}"><button class="btn" id="jnzo">${_("Zapisz")}</button></div>
    ${chce.length ? `<div class="chips">${chce.map((x, i) => `<button type="button" class="chip" data-nz="${i}"><span>${esc(wn(x))}</span></button>`).join("")}</div>` : ""}<p class="jinfo">${
      _("Nazwa uczy aplikację tej trasy. Nic nie dolicza do kosztów.")}</p></div>
    ${!j.st ? `<button type="button" class="btn pri jrokb" id="jdp">${_("Dodaj jako przejazd")}</button>` : j.st === 2 ? `<button type="button" class="btn jrokb" id="jprz">${_("Przywróć do sprawdzenia")}</button>` : ""}
    <button type="button" class="btn jrokb" id="jwr">${_("Wszystkie jazdy")}</button>`,
    submit: () => { zapisz($("#jnz").value); return null; }
  });
  /* przejazd już dodany ma nazwę z wpisu: tu zmienia się tylko skojarzenie starej jazdy */
  if (j.st === 1) dlg.querySelector(".jnaz").remove();
  const zapisz = w => {
    const x = doZapisu(w.trim().slice(0, 60)), byl = zbior();
    if (!x && !j.n) { $("#er").textContent = _("Wpisz nazwę miejsca"); return; }
    nazwij(s, x, x ? miejsceCelu(x) : null);
    render();
    wroc();
    toast(x ? _("Zapamiętane: {gdzie}", { gdzie: wn(x) }) : _("Nazwa usunięta"), _("Cofnij"), () => { zapiszZbior(byl); render(); if (dlg.open) wroc(); });
  };
  dlg.querySelectorAll("[data-nz]").forEach(b => (b.onclick = () => zapisz(wn(chce[+b.dataset.nz]))));
  $("#jwr").onclick = wroc;
  if ($("#jdp")) $("#jdp").onclick = () => doPrzejazdu([j], {});
  if ($("#jprz")) $("#jprz").onclick = () => { przywroc(s); oddajKm(j.km); render(); jazdaForm(s, wroc); };
}
