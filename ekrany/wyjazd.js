/* Ekran wyjazdu i miesiąca pobytu: tripView() rysuje bilans, przelewy i listę wydatków. */
import { profil } from "../auto.js";
import { r2, wMiesiacu, balances, przelewy, withEach, baseCents } from "../calc.js";
import { t as _, LOC } from "../jezyk.js";
import { jazda, kogo, miesPobytu, koniec, lista, zeMna, nowsze, miesN, trasy, netto, teraz, naMiesiac, uzytoPobytu, nowyWpis, miesM } from "../pobyt.js";
import { T, save } from "../stan.js";
import { nm, lb, esc, tarcza, cls, fmt, wn, kwota, sign, today, przewin, $, date, uid, toast } from "../ui.js";
import { kartaAuta, kartaKlik } from "./auto.js";
import { paliwoForm } from "./przeglad.js";
import { podsumowanieForm } from "./podsumowanie.js";
import { przesuwanie } from "./przesun.js";
import { usunKoszt } from "./pola.js";
import { odslon, dolicz, rozliczanie } from "./ruch.js";
import { wyc, wycMiesiaca } from "../wyjazdy.js";
import { znak, IK } from "../znaki.js";
import { tripForm } from "./edycja.js";
import { znakMt, linkedForm, foreignCost } from "./mountained.js";
import { monthsForm, stayPerson, personForm, payForm } from "./osoby.js";
import { rideForm } from "./przejazd.js";
import { widok, ustawWidok, pasek, app, goHome, wejdzW } from "./widok.js";
import { szkiceRzedy, szkiceKlik, mimoSzkicow } from "./szkice.js";
import { wycRzad } from "./wycieczka.js";
import { costForm } from "./wydatek.js";
import { sendForm } from "./wyslij.js";

export const znakK = c => znak(jazda(c) ? "Przejazd" : c.w);
const kto = (t, c) => {
  const who = kogo(c), im = who.map(nm).join(", "), placi = c.by === "me" ? _("Płacisz") : _("Płaci {kto}", { kto: nm(c.by) }),
    dziela = () => _("dzielą: {kto}", { kto: im });
  if (jazda(c)) return [c.by === "me" ? "" : placi, lb(r2(c.fu.km), 2) + " km",
    c.sh ? _("nierówny podział") : who.length === 1 && who[0] === "me" ? _("tylko Ty") : _("jadą: {kto}", { kto: im })].filter(Boolean).join(", ");
  if (c.sh) return placi + ", " + _("nierówny podział");
  if (t.mies) return who.length === 1 && who[0] === c.by
    ? (c.by === "me" ? _("Płacisz za siebie") : _("Płaci {kto} za siebie", { kto: nm(c.by) })) : placi + ", " + dziela();
  return who.length === t.ppl.length ? (c.by === "me" ? _("Płacisz za wszystkich") : _("Płaci {kto} za wszystkich", { kto: nm(c.by) })) : placi + ", " + dziela();
};
/* przelew: z Tobą imię, między innymi dwie tarcze */
const przelew = (t, x, i) => {
  const o = x.from === "me" ? x.to : x.from, m = x.to === "me" ? 1 : x.from === "me" ? -1 : 0;
  return `<div class="para"><button class="row" data-o="${esc(o)}">${
    m ? tarcza(o) + `<span class="m">${esc(nm(o))}</span>`
      : `<span class="m kier"><span class="sr">${_("{od} oddaje: {do}", { od: esc(nm(x.from)), do: esc(nm(x.to)) })
      }</span>${tarcza(x.from)}${IK.strzalka}${tarcza(x.to)}</span>`
    }<span class="v ${cls(m)}">${fmt(x.v,
      t.cur)}</span></button><button class="btn maly" data-pay="${i}" aria-label="${_("Oddane")}: ${esc(nm(x.from))}, ${esc(nm(x.to))}">${_("Oddane")}</button></div>`;
};
/* wpisy przy drodze, dzień po dniu */
export const postoje = t => {
  let day = "";
  return [...t.costs].sort(nowsze).map(c => {
    const v = baseCents(t, c), h = c.dt === day ? "" : slupek(c.dt);
    day = c.dt;
    return `${h}<button class="postoj" data-c="${esc(c.id)}"><span class="znak">${znakK(c)}</span><span class="m"><b>${esc(wn(c.w))}</b><small>${esc(kto(t,
      c))}</small>${wyc(t, c.tr) ? `<small class="wyjn">${esc(wn(wyc(t, c.tr).n))}</small>` : ""}</span><span class="v">${fmt(Math.round(c.a * 100), c.cu)}${
      c.cu !== t.cur ? `<small${v == null ? ` class="minus"` : ""}>${v == null ? _("brak kursu") : fmt(v, t.cur)}</small>` : ""}</span></button>`;
  }).join("");
};
/* t = to, co widać: cały wyjazd albo jeden miesiąc pobytu (kopia, tylko do czytania) */
export function tripView(caly) {
  const m = caly.mies ? miesPobytu(caly) : "", t = m ? wMiesiacu(caly, m) : caly,
    { bal, paid, owe, total, missing } = balances(t), xs = przelewy(t), mine = xs.filter(x => x.from === "me" || x.to === "me"), rest = xs.filter(x => !mine.includes(x)),
    my = bal.me, done = koniec(t), suma = my ? fmt(Math.abs(my), t.cur) : "", bylo = widok, tenSam = bylo.id === t.id && bylo.m === m,
    ms = m ? lista(caly) : [],
    /* za cały pobyt, wszystkie miesiące razem */
    razem = m ? Object.entries(withEach([caly])).map(([p, o]) => [p, o[caly.cur]]).filter(x => x[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])) : [],
    zalegle = ms.filter(x => x !== m).map(x => ({ m: x, xs: zeMna(wMiesiacu(caly, x)) })).filter(x => x.xs.length),
    /* skos rysuje się tylko wtedy, gdy właśnie oddano ostatni dług */
    nowy = done && tenSam && !bylo.done && t.settle.length > bylo.settle;
  const dodany = nowyWpis.id;
  nowyWpis.id = null;
  const final = done && tenSam && !bylo.done && t.settle.length > bylo.settle ? rozliczanie(app, Math.abs(bylo.my || 0), t.cur) : null;
  ustawWidok({ id: t.id, m, kwota: suma, my, done, settle: t.settle.length });
  if (m) uzytoPobytu(t.id);
  pasek(done ? "#FFFFFF" : "#0A4DA6");
  const costs = postoje(t);
  /* są krótkie wyjazdy: nad drogą; samo „+” nie spycha wydatków, więc jest pod nią */
  const sa = m ? wycMiesiaca(caly, m).length : caly.wyc, wycs = m || sa ? `<section class="dlugi wycs">${wycRzad(caly, m)}</section>` : "";
  app.className = "wyjazd";
  app.innerHTML = `<header class="szyld${done ? " koniec" : ""}${nowy ? " nowy"
    : ""}"><div class="pas"><button class="ib" id="bk" aria-label="${_("Wszystkie wyjazdy")}">${IK.wstecz}</button>${
    total ? `<button class="ib" id="sd" aria-label="${_("Wyślij rozliczenie")}">${IK.wyslij}</button>` : ""
    }<button class="ib" id="ed" aria-label="${_("Edytuj wyjazd")}">${IK.edytuj}</button></div>
    <h1>${esc(wn(t.name))}</h1>${t.mt ? znakMt : ""}
    ${m ? paski(caly, ms, m) : ""}${done && m ? `<div class="pod-mies">` : ""}
    ${m && t.ppl.length < 2 ? ""
      : `<div class="ekipa">${
      t.ppl.map(p => `<button data-o="${esc(p)}" aria-label="${_("Rozliczenie: {kto}", { kto: esc(nm(p)) })}">${tarcza(p)}</button>`).join("")}</div>`}
    ${total || t.settle.length
      ? (my ? `<p>${my > 0 ? _("Dostajesz") : _("Oddajesz")}</p>${kwota("ile", suma)}`
      : `<p class="zero">${xs.length || missing ? _("Jesteś na zero") : m ? _("Miesiąc rozliczony") : _("Wszyscy rozliczeni")}</p>`) : ""}
    ${m && trasy(t) ? `<div class="trasy">${trasy(t)}</div>` : ""}${done && m ? "</div>" : ""}</header>
  ${total || t.settle.length || zalegle.length ? `<section class="dlugi">
    ${mine.map(x => przelew(t, x, xs.indexOf(x))).join("")}
    ${rest.length ? `<h3>${_("Między innymi osobami")}</h3>${rest.map(x => przelew(t, x, xs.indexOf(x))).join("")}` : ""}
    ${m && xs.length ? `<button class="btn rozlicz" id="rz">${_("Rozlicz {m}", { m: miesM(m) })}</button>` : ""}
    ${zalegle.length ? `<h3>${zalegle.every(x => x.m < m) ? _("Zaległe") : _("Inne miesiące")}</h3>${
      zalegle.map(x => {
        const v = netto(x.xs);
        return `<button class="row" data-m="${x.m}"><span class="m">${miesN(x.m)}</span><span class="v ${cls(v)}">${v ? sign(v, t.cur)
          : _("na zero")}</span>${IK.strzalka}</button>`;
      }).join("")}` : ""}
    ${!total && !t.settle.length ? ""
      : `<details id="d1"><summary>${_("Bilans osób")}</summary>${
      t.ppl.map(p => `<button class="row" data-o="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}<small>${
        _("Zapłacone {a}, udział {b}", { a: fmt(paid[p], t.cur), b: fmt(owe[p], t.cur) })
        }</small></span><span class="v ${cls(bal[p])}">${sign(bal[p], t.cur)}</span></button>`)
        .join("")}</details>`}
    ${t.settle.length ? `<details id="d2"><summary>${_("Oddane")} (${t.settle.length})</summary>${
      [...t.settle].reverse().map(s =>
        `<div class="para"><div class="row"><span class="m kier"><span class="sr">${esc(nm(s.from))}, ${esc(nm(s.to))}</span>${tarcza(s.from)}${IK.strzalka}${tarcza(s.to)}<small>${
          new Date(s.at).toLocaleDateString(LOC, { day: "numeric", month: "short" })
          }</small></span><span class="v">${fmt(Math.round(s.a * 100), t.cur)}</span></div><button class="btn maly" data-un="${esc(s.id)}">${_("Cofnij")}</button></div>`)
        .join("")}</details>` : ""}
  </section>` : ""}
  ${m && caly.costs.length ? `<div class="przeg">${caly.costs.some(jazda) ? `<button type="button" class="btn" id="pp">${_("Paliwo")}</button>` : ""}<button type="button" class="btn" id="po0">${_("Podsumowanie")}</button></div>` : ""}
  ${szkiceRzedy(caly.id)}${sa ? wycs : ""}
  ${m && profil()?.km > profil()?.roz ? `<div class="autow">${kartaAuta()}</div>` : ""}
  <section class="trasa"><div class="hd"><h2>${t.costs.length ? _("Wydatki") : _("Brak wydatków")}</h2>${total ? `<b>${fmt(total, t.cur)}</b>` : ""}</div>${
    missing ? `<p class="uwaga">${_("Bez kursu: {n}. Nie wliczone do sumy.", { n: missing })}</p>` : ""}<div class="droga">${
      costs || (!m || m === teraz() ? slupek(today()) : "")}</div></section>
  ${sa ? "" : wycs}
  ${razem.length ? `<details class="razem" id="d3" open><summary>${_("Razem z każdym")}</summary>${
    razem.map(([p, v]) => `<button class="row" data-r="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}</span><span class="v ${cls(v)}">${sign(v,
      t.cur)}</span></button>`)
      .join("")}</details>` : ""}
  <div class="bar">${m ? `<div class="dwa"><button class="btn pri" id="ar">${IK.auto}<span>${_("Przejazd")}</span></button><button class="btn pri" id="ad">${IK.wozek}<span>${_("Wydatek")}</span></button></div>`
    : `<button class="btn pri" id="ad">${_("Dodaj wydatek")}</button>`}</div>`;
  if (suma && tenSam && bylo.kwota && bylo.kwota !== suma) {
    if (dodany) dolicz($("#ile"), Math.abs(bylo.my), Math.abs(my), t.cur);
    else przewin($("#ile"), bylo.kwota);
  }
  if (dodany) odslon(app.querySelector(`[data-c="${CSS.escape(dodany)}"]`));
  final?.();
  $("#bk").onclick = goHome;
  $("#ed").onclick = () => (caly.mt ? linkedForm : tripForm)(caly);
  kartaKlik();
  szkiceKlik();
  app.querySelectorAll(".wycs [data-w]").forEach(b => (b.onclick = () => wejdzW(caly.id, b.dataset.w)));
  if ($("#wn")) $("#wn").onclick = () => tripForm(null, caly.id);
  $("#ad").onclick = () => costForm(caly);
  if (m) {
    $("#ar").onclick = () => rideForm(caly);
    /* wybrany miesiąc otwiera spis wszystkich, inny przełącza */
    app.querySelectorAll("[data-mc]").forEach(b => (b.onclick = () => (b.dataset.mc === m ? monthsForm(caly) : naMiesiac(caly, b.dataset.mc))));
    const pas = app.querySelector(".mies"), wyb = $("#mm");
    pas.scrollLeft = wyb.offsetLeft - (pas.clientWidth - wyb.offsetWidth) / 2;
    if ($("#pp")) $("#pp").onclick = () => paliwoForm(caly);
    if ($("#po0")) $("#po0").onclick = () => podsumowanieForm(caly);
    if ($("#rz")) $("#rz").onclick = () => mimoSzkicow(caly.id, m, () => rozlicz(caly.id, m, xs));
    app.querySelectorAll("[data-r]").forEach(b => (b.onclick = () => stayPerson(caly, b.dataset.r, m)));
    app.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => { naMiesiac(caly, b.dataset.m); scrollTo(0, 0); }));
  }
  if ($("#sd")) $("#sd").onclick = () => sendForm(t);
  postojeKlik(caly, t);
  app.querySelectorAll("[data-o]").forEach(b => (b.onclick = () => (m && b.dataset.o !== "me" ? stayPerson(caly, b.dataset.o, m) : personForm(t, b.dataset.o))));
  app.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, xs[b.dataset.pay])));
  app.querySelectorAll("[data-un]").forEach(b => (b.onclick = () => { const x = T(t.id); x.settle = x.settle.filter(s => s.id !== b.dataset.un); save(); }));
}
/* dotknięcie i przesunięcie wpisu */
export function postojeKlik(caly, t) {
  const wpis = id => t.costs.find(c => c.id === id),
    edytuj = id => { const c = wpis(id); (c.ad ? foreignCost : jazda(c) && !c.sh && !caly.mt ? rideForm : costForm)(caly, c); };
  app.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => edytuj(b.dataset.c)));
  /* cudzych wpisów z Mountained nie da się tu usunąć */
  przesuwanie(app.querySelector(".droga"), { moze: id => !wpis(id)?.ad, zmien: edytuj, usun: id => usunKoszt(caly, wpis(id)) });
}
/* miesiące od najstarszego, każdy ze swoim saldem; rozliczony przekreślony */
const paski = (t, ms, m) => `<div class="mies rzad" role="group" aria-label="${_("Miesiące")}">${[...ms].reverse().map(x => {
  const w = wMiesiacu(t, x), v = balances(w).bal.me, zro = koniec(w), tu = x === m;
  return `<button type="button" data-mc="${x}"${tu ? ` id="mm" aria-current="true" aria-haspopup="dialog"` : ""}${zro ? ` class="oddany"` : ""}><b>${miesN(x, tu)}</b><span>${
    zro ? _("rozliczone") : v ? sign(v, t.cur) : w.costs.length ? _("na zero") : "–"}</span></button>`;
}).join("")}</div>`;
/* wszystkie brakujące spłaty miesiąca naraz; pojedyncze są dalej pod wierszami */
function rozlicz(id, m, xs) {
  const at = Date.now(), nowe = xs.map(x => ({ id: uid(), from: x.from, to: x.to, a: x.v / 100, at, m })), ids = new Set(nowe.map(x => x.id));
  T(id).settle.push(...nowe);
  save();
  toast(_("Miesiąc rozliczony"), _("Cofnij"), () => { const x = T(id); if (x) { x.settle = x.settle.filter(y => !ids.has(y.id)); save(); } });
}
/* dzień: słupek kilometrowy z zieloną górą */
const slupek = d => `<h3 class="dzien"><span class="slupek" aria-hidden="true"><i>${esc(date(d, { month: "short" }).replace(".",
  ""))}</i><b>${+d.slice(8)}</b></span><span class="sr">${esc(date(d, { day: "numeric", month: "long" }))}, </span><span>${
  d === today() ? _("dziś") : esc(date(d, { weekday: "long" }))}</span></h3>`;
