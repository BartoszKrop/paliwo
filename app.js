import { CUR, SYM, num, r2, balances, baseCents, przelewy, miesiace, wMiesiacu, fuelCost, withEach, readBackup, shares } from "./calc.js";
import * as cloud from "./cloud.js";
import * as mt from "./mountained.js";
import * as ceny from "./stacje.js";
import { moje, odl } from "./droga.js";
import { CELE, STARTY } from "./miejsca.js";
import { KAT, znak, IK } from "./znaki.js";
import { paragon, tekst, miesiacN } from "./paragon.js";
import { t as _, ile as liczba, tlumacz, ustawJezyk, J, LOC, JEZYKI } from "./jezyk.js";
import { $, esc, uid, today, fmt, inp, sign, cls, date, spokoj, press, isOn, osoby, nm, tarcza, tarczaN, toast, komunikat, wolne, gdyWolne, dlg, dlg2, okno, okno2, cenaL, zFokusem, kwota, dopasuj, przewin, wn, doZapisu, lb } from "./ui.js";

const app = $("#app"), KEY = "paliwo.v1";

/* ---------- dane (najpierw w tym telefonie) ---------- */
let S = { app: "paliwo", ppl: [], trips: [], fuel: {}, rates: {} };
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); }
catch { try { localStorage.setItem(KEY + ".uszkodzone", localStorage.getItem(KEY)); } catch {} }
let trwale = true; /* czy ostatni stan jest zapisany w telefonie */
function utrwal() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); trwale = true; }
  catch { trwale = false; toast(_("Nie udało się zapisać danych w telefonie")); }
  return trwale;
}
function save() {
  utrwal();
  render();
  cloud.soon();
  mt.soon();
}
const data = () => JSON.parse(JSON.stringify({ app: "paliwo", ppl: S.ppl, trips: S.trips }));
/* osoby dopisane w otwartym oknie: do wyjazdu trafiają dopiero z zapisanym wpisem */
let nowi = [];
osoby(() => (nowi.length ? [...S.ppl, ...nowi] : S.ppl));
const trip = () => S.trips.find(t => "#" + t.id === location.hash),
  /* synchronizacja podmienia obiekty, dlatego zapis i „Cofnij” szukają wyjazdu po id */
  T = id => S.trips.find(t => t.id === id),
  /* bez kursu suma jest niepełna, więc wyjazd nie jest jeszcze rozliczony */
  koniec = t => { const b = balances(t); return b.total > 0 && !b.missing && !przelewy(t).length; },
  dzien = d => (d === today() ? _("Dziś") : date(d, { day: "numeric", month: "long", ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }) }));
/* ---------- pobyt: miesiące, przejazdy ---------- */
const teraz = () => today().slice(0, 7),
  miesN = (m, rok) => miesiacN(m, rok || m.slice(0, 4) !== teraz().slice(0, 4)),
  /* w środku zdania: po polsku małą literą */
  miesM = (m, rok) => (J === "pl" ? miesN(m, rok).toLowerCase() : miesN(m, rok)),
  PAL = /paliw|tankow|\btank(en|ung|stelle)?\b|benzyn|benzin|diesel|sprit|treibstoff|\bfuel|\bpetrol\b/i,
  jazda = c => !!c.fu && !PAL.test(c.w),
  znakK = c => znak(jazda(c) ? "Przejazd" : c.w),
  kogo = c => (c.sh ? Object.keys(c.sh) : c.sp),
  nowsze = (a, b) => (a.dt === b.dt ? b.at - a.at : a.dt < b.dt ? 1 : -1),
  trasy = w => { const x = w.costs.filter(c => c.fu); return x.length ? `${liczba(x.length, "przejazd", "przejazdy", "przejazdów")}, ${lb(x.reduce((a, c) => a + c.fu.km, 0), 0)} km` : ""; },
  /* przelewy między Tobą a osobą (albo każdym); netto: + dostajesz */
  zeMna = (w, p) => przelewy(w).filter(x => (x.from === "me" || x.to === "me") && (!p || x.from === p || x.to === p)),
  netto = xs => xs.reduce((a, x) => a + (x.to === "me" ? x.v : -x.v), 0),
  /* od ostatnio jeżdżących; Ty zawsze pierwszy */
  kolejno = t => [...new Set(["me", ...[...t.costs].sort(nowsze).flatMap(c => [...kogo(c), c.by]), ...t.ppl])],
  /* spalanie, cena i waluta z najnowszego przejazdu ze wszystkich wyjazdów, więc są też na drugim telefonie */
  ostatniePaliwo = () => S.trips.flatMap(t => t.costs.filter(c => c.fu)).sort(nowsze)[0];
/* wybrany miesiąc pobytu, do zamknięcia aplikacji */
const wybrany = {},
  miesPobytu = t => wybrany[t.id] || teraz(),
  lista = t => [...new Set([...miesiace(t, teraz()), miesPobytu(t)])].sort().reverse(),
  naMiesiac = (t, m) => { wybrany[t.id] = m; if (dlg.open) dlg.close(); render(); };
/* cały pobyt trafia na koniec dopiero, gdy rozliczono każdy miesiąc i od dawna nikt nie jeździł */
const pobytKoniec = t => {
  const ost = t.costs.map(c => c.dt).sort().pop(), [r, m] = teraz().split("-").map(Number),
    poprz = m > 1 ? r + "-" + String(m - 1).padStart(2, "0") : r - 1 + "-12";
  return !!ost && ost.slice(0, 7) < poprz && miesiace(t).every(x => { const w = wMiesiacu(t, x); return !przelewy(w).length && !balances(w).missing; });
};

/* ta sama osoba w kolejnym wyjeździe to ten sam wpis */
function person(name) {
  const n = name.trim().slice(0, 24);
  let p = S.ppl.find(x => x.n.toLowerCase() === n.toLowerCase());
  if (!p) S.ppl.push((p = { id: uid(), n }));
  return p.id;
}


/* ---------- ekrany ---------- */
let widok = {}; /* co widać teraz: { id, kwota, done, settle } */
function render() {
  zFokusem(app, () => {
    const t = trip(), was = [...app.querySelectorAll("details[id]")].map(d => [d.id, d.open]);
    document.title = t ? wn(t.name) + ", Paliwo" : "Paliwo";
    t ? tripView(t) : home();
    was.forEach(([i, on]) => { const d = document.getElementById(i); if (d) d.open = on; });
  });
}
const pasek = k => ($("meta[name=theme-color]").content = k),
  tablica = id => app.querySelector(`[data-t="${CSS.escape(id)}"]`);

/* tablica ze startu staje się nagłówkiem wyjazdu i z powrotem */
let startY = 0;
function przejdz() {
  const t = trip(), id = t ? t.id : widok.id, zmien = () => { render(); scrollTo(0, t ? 0 : startY); };
  if (!widok.id) startY = scrollY;
  if (!document.startViewTransition || spokoj() || !id || document.hidden) return zmien();
  const a = t ? tablica(id) : $(".szyld");
  if (a) a.style.viewTransitionName = "tablica";
  let b;
  const v = document.startViewTransition(() => { zmien(); b = t ? $(".szyld") : tablica(id); if (b) b.style.viewTransitionName = "tablica"; });
  v.ready.catch(() => {});
  v.finished.catch(() => {}).then(() => { if (b) b.style.viewTransitionName = ""; });
}
/* strzałka „wstecz” cofa historię, żeby systemowe „wstecz” nie wracało potem do wyjazdu */
let inApp = false;
function goHome() {
  if (inApp) { inApp = false; history.back(); }
  else { history.replaceState(null, "", location.pathname); przejdz(); }
}

const ekipaS = t => {
  const l = (t.mies ? kolejno(t) : t.ppl).filter(p => p !== "me"), n = t.mies && l.length > 8 ? 7 : l.length;
  return l.length ? `<span class="tarcze" role="img" aria-label="${esc(l.map(nm).join(", "))}">${l.slice(0, n).map(tarcza).join("")}${n < l.length ? `<span class="tarcza wiecej">+${l.length - n}</span>` : ""}</span>` : "";
};
function home() {
  widok = {};
  pasek("#E6EAEB");
  const ts = S.trips.map(t => { return { t, b: balances(t), done: t.mies ? pobytKoniec(t) : koniec(t) }; }).sort((x, y) => x.done - y.done || y.t.at - x.t.at);
  app.className = "start";
  app.innerHTML = `<header class="marka"><h1>Paliwo</h1><button class="ib" id="pal" aria-label="${_("Ceny paliw")}">${IK.dystrybutor}</button><button class="ib" id="bk" aria-label="${_("Dane i ustawienia")}">${IK.dane}</button></header>
  <div class="slupki">${ts.map(({ t, b, done }) => done
    ? `<button class="tablica koniec" data-t="${esc(t.id)}"><span class="nazwa">${esc(wn(t.name))}${t.mt ? `<span class="zmt sam">${IK.gory}<span class="sr">Mountained</span></span>` : ""}</span><span class="stan">${_("Rozliczone")}</span></button>`
    : `<button class="tablica" data-t="${esc(t.id)}"><span class="lewo"><span class="nazwa">${esc(wn(t.name))}</span>${t.mt ? znakMt : ""}${ekipaS(t)}</span>${b.total || t.settle.length ? `<span class="prawo">${b.bal.me ? `<b>${fmt(Math.abs(b.bal.me), t.cur)}</b><span>${b.bal.me > 0 ? _("dostajesz") : _("oddajesz")}</span>` : `<span>${_("jesteś na zero")}</span>`}</span>` : ""}</button>`).join("")
    || `<button class="tablica dokad" id="nt"><span class="nazwa">${_("Dokąd jedziesz?")}</span>${IK.strzalka}</button>`}</div>
  ${mt.konto() ? "" : `<a class="mtn" id="mn0" href="https://mountained.pl" target="_blank" rel="noopener noreferrer">${IK.gory}<span class="m"><b>Mountained</b><small>${_("Planuj wyjazdy w góry")}</small></span>${IK.strzalka}</a>`}
  ${ts.length ? `<div class="bar"><button class="btn pri" id="nt">${_("Nowy wyjazd")}</button></div>` : ""}`;
  app.querySelectorAll("[data-t]").forEach(b => (b.onclick = () => { inApp = true; location.hash = b.dataset.t; }));
  $("#nt").onclick = () => tripForm();
  $("#bk").onclick = backupForm;
  $("#pal").onclick = () => mapaPaliw({ dom: (ts.find(x => x.t.mies && x.t.dom) || { t: {} }).t.dom || ceny.VADUZ });
  uwaga();
}
/* czerwona kropka na ikonie danych: tylko gdy trzeba coś zrobić (kod albo logowanie) */
function uwaga() {
  const b = $(".marka #bk"), k = mt.konto(), co = [cloud.state === "bad" ? _("Baza nie przyjmuje kodu") : "", k && k.stan === "login" ? _("Zaloguj się ponownie do Mountained") : ""].filter(Boolean).join(", ");
  if (!b) return;
  b.classList.toggle("kropka", !!co);
  b.setAttribute("aria-label", _("Dane i ustawienia") + (co ? ": " + co : ""));
}
function status() {
  const el = $("#st"), s = cloud.state;
  uwaga();
  if (!el) return;
  el.textContent = { off: "", wait: _("Czeka na zapis w bazie"), ok: _("Zapisane w bazie"), bad: _("Baza nie przyjmuje kodu") }[s];
  el.className = "st " + s;
}

const kto = (t, c) => {
  const who = kogo(c), im = who.map(nm).join(", "), placi = c.by === "me" ? _("Płacisz") : _("Płaci {kto}", { kto: nm(c.by) }), dziela = () => _("dzielą: {kto}", { kto: im });
  if (jazda(c)) return [c.by === "me" ? "" : placi, lb(r2(c.fu.km), 2) + " km", c.sh ? _("nierówny podział") : who.length === 1 && who[0] === "me" ? _("tylko Ty") : _("jadą: {kto}", { kto: im })].filter(Boolean).join(", ");
  if (c.sh) return placi + ", " + _("nierówny podział");
  if (t.mies) return who.length === 1 && who[0] === c.by ? (c.by === "me" ? _("Płacisz za siebie") : _("Płaci {kto} za siebie", { kto: nm(c.by) })) : placi + ", " + dziela();
  return who.length === t.ppl.length ? (c.by === "me" ? _("Płacisz za wszystkich") : _("Płaci {kto} za wszystkich", { kto: nm(c.by) })) : placi + ", " + dziela();
};
/* przelew: z Tobą imię, między innymi dwie tarcze */
const przelew = (t, x, i) => {
  const o = x.from === "me" ? x.to : x.from, m = x.to === "me" ? 1 : x.from === "me" ? -1 : 0;
  return `<div class="para"><button class="row" data-o="${esc(o)}">${m ? tarcza(o) + `<span class="m">${esc(nm(o))}</span>` : `<span class="m kier"><span class="sr">${_("{od} oddaje: {do}", { od: esc(nm(x.from)), do: esc(nm(x.to)) })}</span>${tarcza(x.from)}${IK.strzalka}${tarcza(x.to)}</span>`}<span class="v ${cls(m)}">${fmt(x.v, t.cur)}</span></button><button class="btn maly" data-pay="${i}" aria-label="${_("Oddane")}: ${esc(nm(x.from))}, ${esc(nm(x.to))}">${_("Oddane")}</button></div>`;
};

/* t = to, co widać: cały wyjazd albo jeden miesiąc pobytu (kopia, tylko do czytania) */
function tripView(caly) {
  const m = caly.mies ? miesPobytu(caly) : "", t = m ? wMiesiacu(caly, m) : caly,
    { bal, paid, owe, total, missing } = balances(t), xs = przelewy(t), mine = xs.filter(x => x.from === "me" || x.to === "me"), rest = xs.filter(x => !mine.includes(x)),
    my = bal.me, done = koniec(t), suma = my ? fmt(Math.abs(my), t.cur) : "", bylo = widok, tenSam = bylo.id === t.id && bylo.m === m,
    ms = m ? lista(caly) : [], poz = ms.indexOf(m),
    /* za cały pobyt, wszystkie miesiące razem */
    razem = m ? Object.entries(withEach([caly])).map(([p, o]) => [p, o[caly.cur]]).filter(x => x[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])) : [],
    zalegle = ms.filter(x => x !== m).map(x => ({ m: x, xs: zeMna(wMiesiacu(caly, x)) })).filter(x => x.xs.length),
    /* skos rysuje się tylko wtedy, gdy właśnie oddano ostatni dług */
    nowy = done && tenSam && !bylo.done && t.settle.length > bylo.settle;
  widok = { id: t.id, m, kwota: suma, done, settle: t.settle.length };
  pasek(done ? "#FFFFFF" : "#0A4DA6");
  let day = "";
  const costs = [...t.costs].sort(nowsze).map(c => {
    const v = baseCents(t, c), h = c.dt === day ? "" : slupek(c.dt);
    day = c.dt;
    return `${h}<button class="postoj" data-c="${esc(c.id)}"><span class="znak">${znakK(c)}</span><span class="m"><b>${esc(wn(c.w))}</b><small>${esc(kto(t, c))}</small></span><span class="v">${fmt(Math.round(c.a * 100), c.cu)}${c.cu !== t.cur ? `<small${v == null ? ` class="minus"` : ""}>${v == null ? _("brak kursu") : fmt(v, t.cur)}</small>` : ""}</span></button>`;
  }).join("");
  app.className = "wyjazd";
  app.innerHTML = `<header class="szyld${done ? " koniec" : ""}${nowy ? " nowy" : ""}"><div class="pas"><button class="ib" id="bk" aria-label="${_("Wszystkie wyjazdy")}">${IK.wstecz}</button>${total ? `<button class="ib" id="sd" aria-label="${_("Wyślij rozliczenie")}">${IK.wyslij}</button>` : ""}<button class="ib" id="ed" aria-label="${_("Edytuj wyjazd")}">${IK.edytuj}</button></div>
    <h1>${esc(wn(t.name))}</h1>${t.mt ? znakMt : ""}
    ${m ? `<div class="mies"><button id="mp" aria-label="${_("Wcześniejszy miesiąc")}"${poz < ms.length - 1 ? "" : " disabled"}>${IK.strzalka}</button><button id="mm" aria-haspopup="dialog">${miesN(m, true)}</button><button id="mn" aria-label="${_("Późniejszy miesiąc")}"${poz > 0 ? "" : " disabled"}>${IK.strzalka}</button></div>` : ""}
    ${m && t.ppl.length < 2 ? "" : `<div class="ekipa">${t.ppl.map(p => `<button data-o="${esc(p)}" aria-label="${_("Rozliczenie: {kto}", { kto: esc(nm(p)) })}">${tarcza(p)}</button>`).join("")}</div>`}
    ${total || t.settle.length ? (my ? `<p>${my > 0 ? _("Dostajesz") : _("Oddajesz")}</p>${kwota("ile", suma)}` : `<p class="zero">${xs.length || missing ? _("Jesteś na zero") : m ? _("Miesiąc rozliczony") : _("Wszyscy rozliczeni")}</p>`) : ""}
    ${m && trasy(t) ? `<div class="trasy">${trasy(t)}</div>` : ""}</header>
  ${total || t.settle.length || zalegle.length ? `<section class="dlugi">
    ${mine.map(x => przelew(t, x, xs.indexOf(x))).join("")}
    ${rest.length ? `<h3>${_("Między innymi osobami")}</h3>${rest.map(x => przelew(t, x, xs.indexOf(x))).join("")}` : ""}
    ${zalegle.length ? `<h3>${zalegle.every(x => x.m < m) ? _("Zaległe") : _("Inne miesiące")}</h3>${zalegle.map(x => { const v = netto(x.xs); return `<button class="row" data-m="${x.m}"><span class="m">${miesN(x.m)}</span><span class="v ${cls(v)}">${v ? sign(v, t.cur) : _("na zero")}</span>${IK.strzalka}</button>`; }).join("")}` : ""}
    ${!total && !t.settle.length ? "" : `<details id="d1"><summary>${_("Bilans osób")}</summary>${t.ppl.map(p => `<button class="row" data-o="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}<small>${_("Zapłacone {a}, udział {b}", { a: fmt(paid[p], t.cur), b: fmt(owe[p], t.cur) })}</small></span><span class="v ${cls(bal[p])}">${sign(bal[p], t.cur)}</span></button>`).join("")}</details>`}
    ${t.settle.length ? `<details id="d2"><summary>${_("Oddane")} (${t.settle.length})</summary>${[...t.settle].reverse().map(s => `<div class="para"><div class="row"><span class="m kier"><span class="sr">${esc(nm(s.from))}, ${esc(nm(s.to))}</span>${tarcza(s.from)}${IK.strzalka}${tarcza(s.to)}<small>${new Date(s.at).toLocaleDateString(LOC, { day: "numeric", month: "short" })}</small></span><span class="v">${fmt(Math.round(s.a * 100), t.cur)}</span></div><button class="btn maly" data-un="${esc(s.id)}">${_("Cofnij")}</button></div>`).join("")}</details>` : ""}
  </section>` : ""}
  <section class="trasa"><div class="hd"><h2>${t.costs.length ? _("Wydatki") : _("Brak wydatków")}</h2>${total ? `<b>${fmt(total, t.cur)}</b>` : ""}</div>${missing ? `<p class="uwaga">${_("Bez kursu: {n}. Nie wliczone do sumy.", { n: missing })}</p>` : ""}<div class="droga">${costs || (!m || m === teraz() ? slupek(today()) : "")}</div></section>
  ${razem.length ? `<details class="razem" id="d3" open><summary>${_("Razem z każdym")}</summary>${razem.map(([p, v]) => `<button class="row" data-r="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}</span><span class="v ${cls(v)}">${sign(v, t.cur)}</span></button>`).join("")}</details>` : ""}
  <div class="bar">${m ? `<div class="dwa"><button class="btn pri" id="ar">${IK.auto}<span>${_("Przejazd")}</span></button><button class="btn pri" id="ad">${IK.wozek}<span>${_("Wydatek")}</span></button></div>` : `<button class="btn pri" id="ad">${_("Dodaj wydatek")}</button>`}</div>`;
  if (suma && tenSam && bylo.kwota && bylo.kwota !== suma) przewin($("#ile"), bylo.kwota);
  $("#bk").onclick = goHome;
  $("#ed").onclick = () => (caly.mt ? linkedForm : tripForm)(caly);
  $("#ad").onclick = () => costForm(caly);
  if (m) {
    $("#ar").onclick = () => rideForm(caly);
    $("#mp").onclick = () => naMiesiac(caly, ms[poz + 1]);
    $("#mn").onclick = () => naMiesiac(caly, ms[poz - 1]);
    $("#mm").onclick = () => monthsForm(caly);
    app.querySelectorAll("[data-r]").forEach(b => (b.onclick = () => stayPerson(caly, b.dataset.r, m)));
    app.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => { naMiesiac(caly, b.dataset.m); scrollTo(0, 0); }));
  }
  if ($("#sd")) $("#sd").onclick = () => sendForm(t);
  app.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => { const c = t.costs.find(c => c.id === b.dataset.c); (c.ad ? foreignCost : jazda(c) && !c.sh && !caly.mt ? rideForm : costForm)(caly, c); }));
  app.querySelectorAll("[data-o]").forEach(b => (b.onclick = () => (m && b.dataset.o !== "me" ? stayPerson(caly, b.dataset.o, m) : personForm(t, b.dataset.o))));
  app.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, xs[b.dataset.pay])));
  app.querySelectorAll("[data-un]").forEach(b => (b.onclick = () => { const x = T(t.id); x.settle = x.settle.filter(s => s.id !== b.dataset.un); save(); }));
}
/* dzień: słupek kilometrowy z zieloną górą */
const slupek = d => `<h3 class="dzien"><span class="slupek" aria-hidden="true"><i>${esc(date(d, { month: "short" }).replace(".", ""))}</i><b>${+d.slice(8)}</b></span><span class="sr">${esc(date(d, { day: "numeric", month: "long" }))}, </span><span>${d === today() ? _("dziś") : esc(date(d, { weekday: "long" }))}</span></h3>`;

/* ---------- okna ---------- */
const opts = (list, sel) => list.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${k}</option>`).join(""),
  kafel = (p, on) => `<button type="button" class="kaf" data-p="${esc(p)}" aria-pressed="${!!on}">${tarcza(p)}<span>${esc(nm(p))}</span></button>`,
  strona = (t, x, p, i, sam) => {
    const od = x.from === p, o = od ? x.to : x.from, slowo = o === "me" ? (od ? _("dostajesz") : _("oddajesz")) : od ? _("dostaje") : _("oddaje");
    return `<div class="para"><div class="row strona">${IK.strzalka.replace("<svg", `<svg class="${od ? "od" : "do"}"`)}${tarcza(o)}<span class="m"><span>${esc(nm(o))}</span><small>${slowo}</small></span>${sam ? "" : `<span class="v">${fmt(x.v, t.cur)}</span>`}</div>${sam ? "" : `<button type="button" class="btn maly" data-pay="${i}" aria-label="${_("Oddane")}: ${esc(nm(x.from))}, ${esc(nm(x.to))}">${_("Oddane")}</button>`}</div>`;
  },
  /* lista udziałów osoby i podsumowanie */
  udzialy = (t, s, tytul) => `<div class="panel"><h3>${tytul}</h3>${s.items.map(({ c, v }) => `<div class="row udzial"><span class="znak">${znakK(c)}</span><span class="m">${esc(wn(c.w))}<small>${esc(date(c.dt))}, ${_("całość {a}", { a: fmt(Math.round(c.a * 100), c.cu) })}</small></span><span class="v">${fmt(v, t.cur)}</span></div>`).join("")}
      <dl><div><dt>${_("Udział razem")}</dt><dd>${fmt(s.items.reduce((a, i) => a + i.v, 0), t.cur)}</dd></div><div><dt>${_("Zapłacone")}</dt><dd>${fmt(s.paid, t.cur)}</dd></div>${s.given ? `<div><dt>${s.given > 0 ? _("Oddane") : _("Otrzymane")}</dt><dd>${fmt(Math.abs(s.given), t.cur)}</dd></div>` : ""}</dl></div>`,
  tytulOs = p => `<span class="kto">${tarcza(p)}<span>${esc(nm(p))}</span></span>`,
  used = (t, p) => t.costs.some(c => c.by === p || (c.sh ? p in c.sh : c.sp.includes(p))) || t.settle.some(s => s.from === p || s.to === p);

/* rozliczenie jednej osoby w wyjeździe (albo Twoje w miesiącu pobytu) */
function personForm(t, p) {
  const s = shares(t, p), jeden = s.xs.length === 1,
    stan = (s.bal > 0 ? _("Do dostania") : s.bal < 0 ? _("Do oddania") : s.xs.length ? _("Na zero") : _("Rozliczone")) + (t.m ? ", " + miesM(t.m) : "");
  okno({
    title: tytulOs(p),
    body: `<div class="wynik"><p>${stan}</p>${s.bal ? `<b class="${p === "me" ? cls(s.bal) : ""}">${fmt(Math.abs(s.bal), t.cur)}</b>` : ""}</div>
    ${s.xs.length ? `<div class="panel">${s.xs.map((x, i) => strona(t, x, p, i, jeden)).join("")}</div>` : ""}
    ${udzialy(t, s, _("Udział w wydatkach"))}`,
    foot: `<button type="button" class="btn${jeden ? "" : " pri"}" id="os">${_("Wyślij")}</button>${jeden ? `<button type="button" class="btn pri" data-pay="0">${_("Oddane")}</button>` : ""}`
  });
  $("#os").onclick = () => sendForm(t, p);
  dlg.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, s.xs[b.dataset.pay])));
}

/* osoba w pobycie: ile jest między Wami w każdym miesiącu, niżej szczegóły wybranego */
function stayPerson(t, p, m) {
  const ms = miesiace(t).map(x => { const w = wMiesiacu(t, x); return { m: x, w, xs: zeMna(w, p) }; }).filter(x => x.w.ppl.includes(p)),
    otw = ms.filter(x => x.xs.length), v = otw.reduce((a, x) => a + netto(x.xs), 0),
    tu = ms.find(x => x.m === m) || otw[0] || ms[0];
  if (!tu) return;
  const s = shares(tu.w, p), inni = s.xs.filter(x => x.from !== "me" && x.to !== "me");
  okno({
    title: tytulOs(p),
    body: `<div class="wynik"><p>${v > 0 ? _("Oddaje Tobie") : v < 0 ? _("Oddajesz") : otw.length ? _("Razem na zero") : _("Rozliczone")}</p>${v ? `<b class="${cls(v)}">${fmt(Math.abs(v), t.cur)}</b>` : ""}</div>
    <div class="panel okresy">${ms.map((x, i) => { const n = netto(x.xs); return `<div class="para"><button type="button" class="row" data-w="${x.m}" aria-pressed="${x === tu}"><span class="m">${miesN(x.m)}</span><span class="v ${cls(n)}">${x.xs.length ? sign(n, t.cur) : `<small>${_("rozliczone")}</small>`}</span></button>${x.xs.length ? `<button type="button" class="btn maly" data-pm="${i}" aria-label="${_("Oddane")}: ${miesN(x.m)}">${_("Oddane")}</button>` : ""}</div>`; }).join("")}</div>
    ${inni.length ? `<div class="panel"><h3>${miesN(tu.m)}, ${_("z innymi osobami")}</h3>${inni.map((x, i) => strona(tu.w, x, p, i)).join("")}</div>` : ""}
    ${udzialy(tu.w, s, miesN(tu.m) + ", " + _("udział w wydatkach"))}`,
    foot: `<button type="button" class="btn${otw.length ? "" : " pri"}" id="os">${_("Wyślij {m}", { m: miesM(tu.m) })}</button>${otw.length ? `<button type="button" class="btn pri" id="ow">${otw.length > 1 ? _("Oddane za wszystko") : _("Oddane")}</button>` : ""}`
  });
  dlg.querySelectorAll("[data-w]").forEach(b => (b.onclick = () => { const y = dlg.scrollTop; stayPerson(t, p, b.dataset.w); dlg.scrollTop = y; dlg.querySelector(`[data-w="${b.dataset.w}"]`)?.focus({ preventScroll: true }); }));
  dlg.querySelectorAll("[data-pm]").forEach(b => (b.onclick = () => payForm(ms[b.dataset.pm].w, ms[b.dataset.pm].xs[0])));
  dlg.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(tu.w, inni[b.dataset.pay])));
  $("#os").onclick = () => sendForm(tu.w, p);
  if (otw.length) $("#ow").onclick = () => {
    if (otw.length === 1) return payForm(otw[0].w, otw[0].xs[0]);
    /* po jednej spłacie na każdy otwarty miesiąc */
    const at = Date.now(), nowe = otw.map(x => ({ id: uid(), from: x.xs[0].from, to: x.xs[0].to, a: x.xs[0].v / 100, at, m: x.m })), ids = nowe.map(x => x.id);
    T(t.id).settle.push(...nowe);
    dlg.close();
    save();
    toast(_("Oddane za wszystko"), _("Cofnij"), () => { const x = T(t.id); if (x) { x.settle = x.settle.filter(y => !ids.includes(y.id)); save(); } });
  };
}

/* tablice wszystkich miesięcy pobytu */
function monthsForm(t) {
  okno({
    title: _("Miesiące"),
    body: `<div class="slupki">${lista(t).map(m => {
      const w = wMiesiacu(t, m), b = balances(w), k = koniec(w), v = b.bal.me;
      return `<button type="button" class="tablica mala${k ? " koniec" : ""}" data-m="${m}"${m === miesPobytu(t) ? ` aria-current="true"` : ""}><span class="lewo"><span class="nazwa">${miesN(m)}</span>${k ? "" : `<span>${trasy(w) || (w.costs.length ? liczba(w.costs.length, "wydatek", "wydatki", "wydatków") : _("Brak wydatków"))}</span>`}</span>${k ? `<span class="stan">${_("Rozliczone")}</span>` : v ? `<span class="prawo"><b>${fmt(Math.abs(v), t.cur)}</b><span>${v > 0 ? _("dostajesz") : _("oddajesz")}</span></span>` : b.total ? `<span class="prawo"><span>${_("jesteś na zero")}</span></span>` : ""}</button>`;
    }).join("")}</div>`
  });
  dlg.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => naMiesiac(t, b.dataset.m)));
}

/* język paragonu i tekstu do wysłania: ostatnio wybrany, bo pasażerowie często nie znają polskiego */
const KEY_W = "paliwo.jezykw";
let jezykW = J;
try { const k = localStorage.getItem(KEY_W); if (JEZYKI[k]) jezykW = k; } catch {}
/* paragon powstaje od razu, żeby „Wyślij obraz” działało prosto z kliknięcia */
function sendForm(t, wyb = "") {
  const ja = p => (p === "me" ? tlumacz(jezykW).t("ja") : nm(p)), gotowe = {},
    /* cały miesiąc do wysłania: bez wydatków, które ktoś zapłacił tylko za siebie */
    ogol = t.m ? wMiesiacu({ ...t, costs: t.costs.filter(c => kogo(c).some(p => p !== c.by)) }, t.m) : t, zakres = () => (wyb ? t : ogol);
  okno({
    title: _("Wyślij rozliczenie"),
    body: `<div class="kafle" id="so"><button type="button" class="kaf" data-p="" aria-pressed="${!wyb}"><span class="tarcza wszyscy" aria-hidden="true">${ogol.ppl.length}</span><span>${t.m ? _("Cały miesiąc") : _("Wszyscy")}</span></button>${t.ppl.filter(p => p !== "me").map(p => kafel(p, p === wyb)).join("")}</div><div class="segm jw" id="sj" role="group" aria-label="${_("Język rozliczenia")}">${Object.entries(JEZYKI).map(([k, n]) => `<button type="button" lang="${k}" data-j="${k}" aria-label="${n}" aria-pressed="${k === jezykW}">${k.toUpperCase()}</button>`).join("")}</div><div class="podglad" id="pg"></div>`,
    foot: `<button type="button" class="btn" id="wt">${_("Wyślij tekst")}</button><button type="button" class="btn pri" id="wo" disabled>${_("Wyślij obraz")}</button>`
  });
  const pg = $("#pg"), wo = $("#wo"),
    osoba = () => wyb || undefined,
    blad = e => { if (e?.name !== "AbortError" && wo.isConnected) $("#er").textContent = _("Nie udało się wysłać"); };
  const klucz = () => jezykW + ":" + wyb;
  const rysuj = async () => {
    const k = klucz(), os = wyb, j = jezykW, mies = t.m ? " " + miesiacN(t.m, true, tlumacz(j).LOC) : "";
    wo.disabled = !gotowe[k];
    try {
      if (!gotowe[k]) {
        const cv = await paragon(zakres(), ja, osoba(), j),
          bl = await new Promise((ok, zle) => cv.toBlob(x => (x ? ok(x) : zle(new Error())), "image/png"));
        cv.setAttribute("role", "img");
        cv.lang = j;
        cv.setAttribute("aria-label", _("Paragon") + ": " + (os ? nm(os) : t.m ? miesN(t.m, true) : _("Wszyscy")));
        gotowe[k] = { cv, plik: new File([bl], `${(wn(t.name, tlumacz(j).t) + mies).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "paliwo"}.png`, { type: "image/png" }) };
      }
      if (k !== klucz() || !pg.isConnected) return;
      pg.replaceChildren(gotowe[k].cv);
      wo.disabled = false;
    } catch { if (k === klucz() && pg.isConnected) { pg.replaceChildren(); $("#er").textContent = _("Nie udało się narysować paragonu"); } }
  };
  $("#so").onclick = e => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    wyb = b.dataset.p;
    [...$("#so").children].forEach(x => press(x, x === b));
    rysuj();
  };
  $("#sj").onclick = e => {
    const b = e.target.closest("[data-j]");
    if (!b || b.dataset.j === jezykW) return;
    jezykW = b.dataset.j;
    try { localStorage.setItem(KEY_W, jezykW); } catch {}
    [...$("#sj").children].forEach(x => press(x, x === b));
    $("#er").textContent = "";
    rysuj();
  };
  wo.onclick = () => {
    const f = gotowe[klucz()].plik;
    if (navigator.canShare?.({ files: [f] })) return void navigator.share({ files: [f] }).then(() => dlg.close(), blad);
    zapisz(f, f.name);
    dlg.close();
    toast(_("Obraz zapisany"));
  };
  $("#wt").onclick = async () => {
    const text = tekst(zakres(), ja, osoba(), jezykW);
    try {
      if (navigator.share) { await navigator.share({ text }); dlg.close(); }
      else { await navigator.clipboard.writeText(text); dlg.close(); toast(_("Skopiowane")); }
    } catch (e) { blad(e); }
  };
  rysuj();
}
function zapisz(blob, nazwa) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nazwa;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

function tripForm(t) {
  let ren = null, mies = !!(t && t.mies), dom = null;
  const names = (t ? t.ppl.filter(p => p !== "me") : []).map(p => ({ n: nm(p), id: p, lock: used(t, p) }));
  okno({
    title: t ? _("Edytuj wyjazd") : _("Nowy wyjazd"),
    body: `<div class="rodzaj" id="tk" role="group" aria-label="${_("Rodzaj")}">${[[_("Krótki wyjazd"), _("rozliczany na końcu")], [_("Pobyt"), _("rozliczany co miesiąc")]].map(([n, o], i) => `<button type="button" data-y="${i}" aria-pressed="${mies === !!i}"><b>${n}</b><span>${o}</span></button>`).join("")}</div>
    <div class="f"><label for="tn">${_("Nazwa")}</label><input class="in" id="tn" maxlength="60" value="${esc(t ? wn(t.name) : "")}" placeholder="${_("np. {x}", { x: "Zillertal" })}"></div>
    <div class="f"><label for="tp" id="tq"></label><div class="ln"><input class="in" id="tp" maxlength="24" placeholder="${_("Imię")}" enterkeyhint="done"><button type="button" class="btn" id="ta">${_("Dodaj")}</button></div><div class="chips" id="tl"></div><div class="chips" id="ts"></div></div>
    <div class="f"><label for="tc">${_("Waluta rozliczenia")}</label><select class="in" id="tc" ${t && (t.costs.length || t.settle.length) ? "disabled" : ""}>${opts(CUR, t ? t.cur : "PLN")}</select></div>${t ? `<div id="dom">${poleStartu(_("Stały start"), t.dom || ceny.VADUZ)}</div>` : ""}`,
    foot: `${t ? `<button type="button" class="btn bad" id="dl">${_("Usuń")}</button>` : ""}<button class="btn pri">${t ? _("Zapisz") : _("Utwórz")}</button>`,
    submit: () => {
      if ($("#tp").value.trim() && !add()) return _("Ta osoba już jest");
      if (!names.length && !mies) return _("Dodaj chociaż jedną osobę");
      names.forEach(x => { if (x.id) S.ppl.find(p => p.id === x.id).n = x.n; });
      const ppl = ["me", ...names.map(x => x.id || person(x.n))], name = doZapisu($("#tn").value.trim()) || "Wyjazd";
      if (t) {
        t = Object.assign(T(t.id) || t, { name, ppl, cur: $("#tc").value });
        if (mies) t.mies = 1;
        else delete t.mies;
        if (dom) { t.dom = dom; ceny.zapamietaj({ start: { ...ceny.pamiec().start, [t.id]: Date.now() } }); }
      } else {
        t = { id: uid(), name, cur: $("#tc").value, at: Date.now(), ppl, ...(mies ? { mies: 1 } : {}), costs: [], settle: [] };
        S.trips.push(t);
        navigator.storage?.persist?.();
        history.pushState(null, "", "#" + t.id);
        inApp = true;
      }
    save();
  }});
  /* kolor tarczy taki, jaki osoba dostanie po zapisaniu */
  const miejsce = (x, i) => {
    const k = S.ppl.findIndex(p => p.id === x.id || p.n.toLowerCase() === x.n.toLowerCase());
    return k >= 0 ? k : S.ppl.length + names.slice(0, i).filter(y => !y.id && !S.ppl.some(p => p.n.toLowerCase() === y.n.toLowerCase())).length;
  };
  const draw = () => {
    $("#tl").innerHTML = names.map((x, i) => `<button type="button" class="chip jest" data-i="${i}" aria-label="${x.lock ? _("Zmień imię") : _("Usuń")}: ${esc(x.n)}">${tarczaN(x.n, miejsce(x, i))}<span>${esc(x.n)}</span>${x.lock ? IK.edytuj : IK.zamknij}</button>`).join("");
    const sug = S.ppl.filter(p => !names.some(x => x.id === p.id || x.n.toLowerCase() === p.n.toLowerCase())).slice(-8);
    $("#ts").innerHTML = sug.map(p => `<button type="button" class="chip" data-s="${esc(p.id)}" aria-label="${_("Dodaj")}: ${esc(p.n)}">${tarcza(p.id)}<span>${esc(p.n)}</span></button>`).join("");
    $("#tl").querySelectorAll("[data-i]").forEach(b => (b.onclick = () => {
      const x = names[b.dataset.i];
      if (x.lock) { ren = x; $("#tp").value = x.n; $("#ta").textContent = _("Zmień"); $("#tp").focus(); return; }
      if (ren === x) ren = null;
      names.splice(b.dataset.i, 1);
      $("#er").textContent = "";
      draw();
    }));
    $("#ts").querySelectorAll("[data-s]").forEach(b => (b.onclick = () => { names.push({ n: nm(b.dataset.s), id: b.dataset.s }); draw(); }));
  };
  const add = () => {
    const n = $("#tp").value.trim();
    if (!n || ["ty", _("Ty").toLowerCase()].includes(n.toLowerCase()) || names.some(x => x !== ren && x.n.toLowerCase() === n.toLowerCase()) || (ren && S.ppl.some(p => p.id !== ren.id && p.n.toLowerCase() === n.toLowerCase()))) {
      if (n) $("#er").textContent = _("Ta osoba już jest");
      return false;
    }
    if (ren) { ren.n = n; ren = null; $("#ta").textContent = _("Dodaj"); }
    else names.push({ n });
    $("#tp").value = "";
    $("#er").textContent = "";
    draw();
    return true;
  };
  const opis = () => {
    [...$("#tk").children].forEach((b, i) => press(b, mies === !!i));
    $("#tq").textContent = mies ? _("Osoby (można dodać później)") : _("Kto jedzie poza Tobą");
    $("#tn").placeholder = _("np. {x}", { x: mies ? "Vaduz" : "Zillertal" });
    if (t) $("#dom").hidden = !mies;
  };
  if (t) {
    const wez = m => { dom = { n: m.n, lat: +m.lat.toFixed(4), lng: +m.lng.toFixed(4) }; st.pokaz(); },
      st = startem({
        dom: () => dom || t.dom || ceny.VADUZ, teraz: () => dom || t.dom || ceny.VADUZ, wybrano: wez, nazwa: n => { dom = { ...(dom || t.dom || ceny.VADUZ), n }; },
        async tutaj() { try { const m = zGps(await doCzasu(ceny.tutaj(), 8000)); if ($("#dom-e") === st.blad) wez(m); } catch (e) { st.blad.textContent = e.message === "czas" ? _("Nie udało się ustalić położenia") : e.message; } }
      });
  }
  $("#tk").onclick = e => { const b = e.target.closest("[data-y]"); if (b) { mies = b.dataset.y === "1"; opis(); } };
  opis();
  $("#ta").onclick = () => { add(); $("#tp").focus(); };
  $("#tp").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add(); } };
  draw();
  if (t) $("#dl").onclick = e => {
    const b = e.currentTarget;
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = _("Na pewno?"); return; }
    usunWyjazd(t);
  };
}
function usunWyjazd(t) {
  dlg.close();
  const i = S.trips.findIndex(x => x.id === t.id);
  t = S.trips.splice(i, 1)[0];
  if (t.mt) mt.ukryj(t.mt);
  save();
  goHome();
  toast(t.mt ? _("Usunięty stąd, w Mountained został") : _("Wyjazd usunięty"), _("Cofnij"), () => { if (!T(t.id)) { S.trips.splice(i, 0, t); save(); } });
}

/* kurs EBC z dnia wydatku; bez sieci ostatni znany */
async function rate(cu, base, dt) {
  const k = cu + base;
  try {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 6000),
      r = await fetch(`https://api.frankfurter.dev/v1/${dt >= today() ? "latest" : dt}?base=${cu}&symbols=${base}`, { signal: c.signal });
    clearTimeout(tm);
    const v = r.ok && (await r.json()).rates?.[base];
    if (v > 0) { S.rates[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} return { v }; }
  } catch {}
  return { v: S.rates[k], old: true };
}

/* ---------- ceny paliw: drugie okno, wpis pod spodem zostaje nietknięty ---------- */
const NAKLEJKA = { AT: "A", DE: "D", IT: "I", SI: "SLO", HU: "H", FR: "F", BE: "B", LU: "L", SE: "S", ES: "E", LI: "FL" },
  naklejka = k => `<span class="naklejka" aria-hidden="true">${esc(NAKLEJKA[k] || k)}</span>`,
  zew = (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`,
  swiezeStacje = new Map();
/* uzyj(cena, waluta, skąd): tylko gdy okno otwarto z wpisu; cel = miejsce wybrane w przejeździe */
function pricesForm(uzyj, cel) {
  let { rodzaj, miejsce } = ceny.pamiec(), kraje = null, kurs = null, seq = 0;
  if (cel) miejsce = { n: cel.n, lat: cel.lat, lng: cel.lng };
  okno2(_("Ceny paliw"), `<div class="rodzaj paliwa" id="pr" role="group" aria-label="${_("Paliwo")}"><button type="button" data-y="p" aria-pressed="false"><b>${_("Benzyna")}</b></button><button type="button" data-y="d" aria-pressed="false"><b>${_("Diesel")}</b></button></div>
    <div id="pc"><h3>${_("Stacje w Austrii")}</h3>
    <div class="ln szukaj"><input class="in" id="pm" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${_("Miejscowość")}" aria-label="${_("Miejscowość")}" value="${esc(miejsce && !miejsce.tu ? miejsce.n : "")}"><button type="button" class="btn" id="pt" aria-pressed="${!!(miejsce && miejsce.tu)}">${IK.tutaj}<span>${_("Blisko mnie")}</span></button></div>
    <div id="ps"></div><div class="err" id="pe" role="alert"></div><div id="pl" aria-live="polite"></div>
    <h3>${_("Średnie w krajach")}</h3><div id="pk"></div>
    <a class="row obce" href="https://benzin.tcs.ch" target="_blank" rel="noopener noreferrer">${naklejka("CH")}<span class="m">${_("Stacje w Szwajcarii")}</span>${IK.strzalka}</a></div>
    <p class="zrodla">${_("Źródła")}: E-Control, ${_("Komisja Europejska")}, ${zew("https://openvan.camp/", "OpenVan.camp")} (CC BY 4.0), Open-Meteo, ${zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")}</p>`);
  const ps = $("#ps"), pe = $("#pe"), pl = $("#pl"), pk = $("#pk"), pm = $("#pm"), wez = d => { uzyj(+d.u, d.cu, d.n); dlg2.close(); document.querySelectorAll("dialog[open]").forEach(x => x !== dlg && x.close()); };
  const pylon = l => {
    const z = l.filter(s => s.cena), bez = l.length - z.length, blisko = Math.min(...l.map(s => s.km ?? 0)), naj = z.find(s => s.otwarte) || z[0];
    if (!l.length || blisko > 40) return `<p class="pusto">${_("W pobliżu nie ma austriackich stacji")}</p>`;
    if (!z.length) return `<p class="pusto">${_("Żadna stacja w pobliżu nie podała ceny")}</p>`;
    return `<div class="pylon">${z.map((s, i) => `<div class="stacja${s === naj ? " naj" : ""}"><button type="button" data-i="${i}" aria-expanded="false"><span class="m"><b>${esc(s.n)}</b><small>${[esc(s.m), s.km == null ? "" : lb(s.km, 1) + "\u00a0km", s.otwarte ? _("otwarte") : _("zamknięte")].filter(Boolean).join(", ")}</small></span>${cenaL(s.cena)}</button>
      <div class="akcje" hidden><p>${esc([s.adres, s.m].filter(Boolean).join(", "))}</p><div class="acts"><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=${+s.lat},${+s.lng}" target="_blank" rel="noopener noreferrer">${_("Nawiguj")}</a>${uzyj ? `<button type="button" class="btn pri" data-u="${+s.cena}" data-cu="EUR" data-n="${esc(s.n + (s.m && !s.n.toLowerCase().includes(s.m.toLowerCase()) ? ", " + s.m : "") + ", " + _("dziś"))}">${_("Użyj ceny")}</button>` : ""}</div></div></div>`).join("")}</div>${bez ? `<p class="bez">${_("+{n} bez ceny", { n: bez })}</p>` : ""}`;
  };
  const wczytaj = async () => {
    if (!miejsce || !rodzaj) return void (pl.innerHTML = "");
    const my = ++seq, k = [miejsce.lat, miejsce.lng, rodzaj].join();
    let x = swiezeStacje.get(k);
    if (!x || Date.now() - x.kiedy > 6e5) {
      pl.innerHTML = `<p class="pusto">${_("Szukam stacji…")}</p>`;
      try { swiezeStacje.set(k, (x = await ceny.stacje(miejsce.lat, miejsce.lng, rodzaj))); }
      catch (e) {
        if (my !== seq || !pl.isConnected) return;
        pl.innerHTML = `<div class="pusto"><p>${esc(e.message)}</p><button type="button" class="btn maly" id="pj2">${_("Spróbuj ponownie")}</button></div>`;
        $("#pj2").onclick = wczytaj;
        return;
      }
    }
    if (my === seq && pl.isConnected) pl.innerHTML = pylon(x.l);
  };
  const srednie = () => {
    if (!kraje || !rodzaj) return;
    const w = k => { const x = kraje[k][rodzaj], cu = kraje[k].cu || "EUR", n = ceny.KRAJE[k] || k; return `<div class="row kraj">${naklejka(k)}<span class="m">${esc(n)}${cu === "EUR" ? "" : `<small>${kurs ? _("w {cu}, czyli {eur}", { cu: esc(cu), eur: lb(x * kurs, 2, 2) + " €" }) : _("w {cu}", { cu: esc(cu) })}</small>`}</span>${cenaL(x, _("{cu} za litr", { cu: cu === "EUR" ? "€" : esc(cu) }))}${uzyj ? `<button type="button" class="btn maly" data-u="${+x}" data-cu="${esc(cu)}" data-n="${esc(n)}, ${_("średnia z tygodnia")}" aria-label="${_("Użyj ceny")}: ${esc(n)}">${_("Użyj")}</button>` : ""}</div>`; },
      mam = Object.keys(kraje).filter(k => /^[A-Z]{2}$/.test(k) && kraje[k] && kraje[k][rodzaj] > 0 && [undefined, "EUR", "CHF"].includes(kraje[k].cu)), gl = ["AT", "LI", "CH", "DE", "CZ", "PL"].filter(k => mam.includes(k)), inne = mam.filter(k => !gl.includes(k)),
      od = mam.filter(k => !kraje[k].cu).map(k => kraje[k].od).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort().pop();
    pk.innerHTML = `${od ? `<p class="od">${_("€ za litr, tydzień od {d}", { d: esc(date(od, { day: "numeric", month: "long" })) })}</p>` : ""}<div class="panel">${gl.map(w).join("")}${inne.length ? `<details><summary>${_("Inne kraje")}</summary>${inne.map(w).join("")}</details>` : ""}</div>`;
  };
  const wybierz = m => {
    miejsce = m;
    ceny.zapamietaj({ miejsce });
    stop();
    pe.textContent = "";
    pm.value = m.tu ? "" : m.n;
    press($("#pt"), m.tu);
    wczytaj();
  };
  const paliwo = () => {
    $("#pr").querySelectorAll("button").forEach(b => press(b, b.dataset.y === rodzaj));
    $("#pc").hidden = !rodzaj;
    srednie();
    wczytaj();
  };
  $("#pr").onclick = e => { const b = e.target.closest("[data-y]"); if (b) { rodzaj = b.dataset.y; ceny.zapamietaj({ rodzaj }); paliwo(); } };
  /* miejscowość tylko z listy podpowiedzi */
  const stop = podpowiadaj(pm, ps, { od: 2, brak: _("Nie ma takiej miejscowości"), blad: x => (pe.textContent = x), wybrano: m => wybierz({ n: m.n, lat: m.lat, lng: m.lng }) });
  pm.onfocus = () => pm.select();
  $("#pt").onclick = async e => {
    const b = e.currentTarget;
    b.disabled = true;
    pe.textContent = "";
    /* zaokrąglone do ok. 100 m */
    try { const m = await ceny.tutaj(); if (b.isConnected) wybierz({ tu: true, lat: +m.lat.toFixed(3), lng: +m.lng.toFixed(3) }); }
    catch (er) { pe.textContent = er.message; }
    b.disabled = false;
  };
  dlg2.querySelector(".tresc").onclick = e => {
    const u = e.target.closest("[data-u]"), s = e.target.closest("[data-i]");
    if (u && uzyj) return wez(u.dataset);
    if (!s) return;
    const on = s.getAttribute("aria-expanded") !== "true";
    pl.querySelectorAll("[data-i]").forEach(b => { b.setAttribute("aria-expanded", b === s && on); b.nextElementSibling.hidden = !(b === s && on); });
  };
  paliwo();
  kursCHF().then(v => { kurs = v; if (pk.isConnected) srednie(); });
  ceny.kraje().then(k => { kraje = k; if (pk.isConnected) srednie(); }, () => { if (pk.isConnected) pk.innerHTML = `<p class="pusto">${_("Nie udało się pobrać cen")}</p>`; });
}
/* mapa ładuje się dopiero tutaj; bez zasięgu i bez pamięci zostaje sama lista.
   uzyj jak w pricesForm; dom = skąd się rusza */
let otwieram = false;
async function mapaPaliw({ uzyj, cel = null, dom, l100 }) {
  const lista = () => pricesForm(uzyj, cel), zOkna = dlg.open && dlg.firstChild;
  if (otwieram) return;
  otwieram = true;
  try {
    const { mapa } = await import("./mapa.js");
    if (zOkna && !(dlg.open && zOkna.isConnected)) return;
    const m = mapa({ rodzaj: ceny.pamiec().rodzaj, dom, cel, zPrzejazdu: !!uzyj, uzyj, lista, l100 });
    otwieram = false; /* otwarta mapa sama pilnuje, żeby nie było drugiej */
    await m;
  } catch { if (!zOkna || (dlg.open && zOkna.isConnected)) lista(); }
  finally { otwieram = false; }
}
/* cena z listy do otwartego wpisu; zdarzenia uruchamiają zwykłe przeliczenie i znacznik niezapisanych zmian */
const wpiszCene = (x, cu) => {
  const cc = $("#cc"), fp = $("#fp");
  if (cc.value !== cu) { cc.value = cu; cc.dispatchEvent(new Event("change", { bubbles: true })); }
  fp.value = inp(x);
  fp.dispatchEvent(new Event("input", { bubbles: true }));
};
const linkCen = `<button type="button" class="lk cenyl" id="fc">${IK.dystrybutor}<span>${_("Ceny paliw")}</span></button>`;

/* ---------- Mountained ---------- */
const znakMt = `<span class="zmt">${IK.gory}<span>Mountained</span></span>`;
/* wyjazd z Mountained: nazwa, osoby i waluta tylko do odczytu */
function linkedForm(t) {
  const st = _("Usuń tylko stąd, w Mountained zostanie");
  okno({
    title: _("Edytuj wyjazd"),
    body: `<div class="polacz">${znakMt}<p>${_("Nazwę i osoby zmienisz w Mountained")}</p></div>
    <dl class="stale"><div><dt>${_("Nazwa")}</dt><dd>${esc(wn(t.name))}</dd></div><div><dt>${_("Osoby")}</dt><dd>${esc(t.ppl.map(nm).join(", "))}</dd></div><div><dt>${_("Waluta")}</dt><dd>${t.cur}</dd></div></dl>`,
    foot: `<button type="button" class="btn bad" id="dl">${_("Usuń")}</button><button type="button" class="btn" id="ol">${_("Odłącz")}</button>`
  });
  $("#dl").onclick = e => {
    const b = e.currentTarget;
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = st; return; }
    usunWyjazd(t);
  };
  $("#ol").onclick = () => {
    const x = T(t.id), byl = { mt: x.mt, mtb: x.mtb }, ad = new Map(x.costs.map(c => [c.id, c.ad]));
    mt.ukryj(x.mt);
    odepnij(x);
    dlg.close();
    save();
    toast(_("Odłączono od Mountained"), _("Cofnij"), () => {
      const y = T(t.id);
      if (!y || y.mt || S.trips.some(z => z.mt === byl.mt)) return;
      Object.assign(y, byl);
      y.costs.forEach(c => { if (ad.get(c.id)) c.ad = ad.get(c.id); });
      save();
    });
  };
}
const odepnij = t => { delete t.mt; delete t.mtb; t.costs.forEach(c => delete c.ad); };
/* cudzy wydatek: zmienia go tylko ten, kto go dodał */
function foreignCost(t, c) {
  const who = kogo(c), v = baseCents(t, c), cz = shares({ ...t, costs: [c], settle: [] }, "me").items[0];
  okno({
    title: `<span class="kto"><span class="znak maly">${znakK(c)}</span><span>${esc(wn(c.w))}</span></span>`,
    body: `<div class="ekran"><div class="ln"><b class="kw">${fmt(Math.round(c.a * 100), c.cu)}</b></div>${c.cu !== t.cur ? `<div class="pod">${v == null ? _("brak kursu") : "= " + fmt(v, t.cur)}</div>` : ""}</div>
    <div class="polacz">${znakMt}<p>${_("Dodane przez: {kto}", { kto: esc(nm(c.ad)) })}</p></div>
    <dl class="stale"><div><dt>${_("Kto zapłacił")}</dt><dd>${esc(nm(c.by))}</dd></div><div><dt>${_("Na kogo")}</dt><dd>${c.sh ? who.map(p => `${esc(nm(p))} ${fmt(Math.round(c.sh[p] * 100), c.cu)}`).join("<br>") : esc(who.map(nm).join(", "))}</dd></div>${cz ? `<div><dt>${_("Twój udział")}</dt><dd>${fmt(cz.v, t.cur)}</dd></div>` : ""}${c.fu ? `<div><dt>${_("Trasa")}</dt><dd>${opisTrasy(c.fu.km, c.fu.l)}</dd></div>` : ""}<div><dt>${_("Data")}</dt><dd>${esc(dzien(c.dt))}</dd></div></dl>`
  });
}
const STAN_MT = { ok: _("Połączone"), wait: _("Czeka na wysłanie"), login: _("Zaloguj się ponownie") };
function statusMt() {
  const k = mt.konto(), el = $("#ms");
  uwaga();
  if (k) $("#mn0")?.remove();
  if (!$("#mt")) return;
  /* formularza nie rysuj od nowa pod palcami */
  if ($("#mt").dataset.stan !== (k && k.stan !== "login" ? "konto" : "login")) return czescMt();
  if (el && k) { el.textContent = (k.stan === "wait" && mt.blad) || STAN_MT[k.stan]; el.className = "st " + (k.stan === "wait" && mt.blad ? "bad" : k.stan === "login" ? "bad" : k.stan); }
}
/* część okna danych; pola należą do osobnego formularza #mf, żeby Enter logował, a nie zapisywał plik */
function czescMt() {
  const box = $("#mt"), k = mt.konto(), jest = k && k.stan !== "login", blad = e => { if (box.isConnected) $("#er").textContent = e.message; };
  box.dataset.stan = jest ? "konto" : "login";
  $("#mf")?.remove();
  if (!jest) {
    dlg.append(Object.assign(document.createElement("form"), { id: "mf", noValidate: true }));
    box.innerHTML = `<h3 class="nagl">${IK.gory}<span>Mountained</span></h3>${k ? `<div class="konto"><b>${esc(k.nick)}</b><span class="st bad" id="ms"></span><button type="button" class="lk" id="mw">${_("Wyloguj")}</button></div>` : ""}
    <div class="f"><label for="me">${_("E-mail")}</label><input class="in" id="me" form="mf" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="120"></div>
    <div class="f"><label for="mh">${_("Hasło")}</label><div class="ln"><input class="in" id="mh" form="mf" type="password" autocomplete="current-password" maxlength="200"><button class="btn" id="ml" form="mf">${_("Zaloguj")}</button></div></div>
    <button type="button" class="lk" id="mg">${_("Zaloguj przez Google")}</button>${k ? "" : `
    <div class="nowek"><a class="btn" id="mz" href="https://mountained.pl" target="_blank" rel="noopener noreferrer">${_("Załóż konto")}</a><small>${_("To samo konto działa w obu apkach")}</small></div>`}`;
    $("#mf").onsubmit = async e => {
      e.preventDefault();
      const m = $("#me"), h = $("#mh"), b = $("#ml");
      $("#er").textContent = "";
      if (!m.value.trim() || !h.value) return void ($("#er").textContent = _("Wpisz e-mail i hasło"));
      b.disabled = true;
      try { await mt.zaloguj(m.value, h.value); h.value = ""; if (box.isConnected) czescMt(); }
      catch (er) { blad(er); }
      b.disabled = false;
    };
    $("#mg").onclick = mt.google;
  } else {
    box.innerHTML = `<h3 class="nagl">${IK.gory}<span>Mountained</span></h3><div class="konto"><b>${esc(k.nick)}</b><span id="ms"></span><button type="button" class="lk" id="mw">${_("Wyloguj")}</button></div>
    <div class="lb">${_("Wyjazdy z Mountained")}</div><div id="mi"><p class="pusto">${_("Wczytuję…")}</p></div>`;
    listaMt();
  }
  if ($("#mw")) $("#mw").onclick = () => { mt.wyloguj(); czescMt(); render(); };
  statusMt();
}
async function listaMt() {
  const box = $("#mi");
  try {
    const l = await mt.lista();
    if (!box.isConnected) return;
    box.innerHTML = l.length ? `<div class="panel">${l.map((x, i) => `<div class="para"><div class="row"><span class="m">${esc(wn(x.name))}<small>${[/^\d{4}-\d\d-\d\d/.test(x.od) ? esc(date(x.od.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })) : "", liczba(x.osoby, "osoba", "osoby", "osób")].filter(Boolean).join(", ")}</small></span>${x.polaczony ? `<span class="v plus"><small>${_("połączony")}</small></span>` : ""}</div>${x.polaczony ? "" : `<button type="button" class="btn maly" data-l="${i}" aria-label="${_("Połącz")}: ${esc(x.name)}">${_("Połącz")}</button>`}</div>`).join("")}</div>` : `<p class="pusto">${_("Brak wspólnych wyjazdów")}</p>`;
    box.querySelectorAll("[data-l]").forEach(b => (b.onclick = async () => {
      const id = l[b.dataset.l].mt;
      b.disabled = true;
      $("#er").textContent = "";
      await mt.polacz(id);
      if (!box.isConnected) return;
      if (!S.trips.some(t => t.mt === id)) $("#er").textContent = mt.blad || _("Nie udało się połączyć");
      listaMt();
    }));
  } catch (e) { if (box.isConnected) box.innerHTML = `<p class="pusto">${esc(e.message)}</p>`; }
}
/* to, czego potrzebuje mountained.js */
const appMt = {
  wyjazdy: () => S.trips,
  osoby: () => S.ppl,
  osoba(nick) {
    let p = S.ppl.find(x => x.u === nick);
    if (!p && (p = S.ppl.find(x => !x.u && x.n.toLowerCase() === nick.toLowerCase()))) p.u = nick;
    if (!p) { const id = mt.idOsoby(nick); S.ppl.push((p = { id: S.ppl.some(x => x.id === id) ? uid() : id, n: nick.slice(0, 24), u: nick })); }
    return p.id;
  },
  /* najpierw pamięć telefonu; bez niej nic nie uznajemy za wspólne */
  wstaw(t, znikly) {
    const stare = S.trips;
    S.trips = stare.some(x => x.mt === t.mt) ? stare.map(x => (x.mt === t.mt ? t : x)) : [...stare, t];
    if (!utrwal()) { S.trips = stare; throw new Error(_("Brak miejsca w telefonie")); }
    render();
    cloud.soon();
    if (znikly.length) komunikat(_("Usunięte w Mountained: {co}", { co: znikly.map(c => wn(c.w)).join(", ") }), _("Przywróć"), () => {
      const x = S.trips.find(y => y.mt === t.mt);
      if (!x) return;
      znikly.forEach(({ ad, ...c }) => x.costs.push({ ...c, id: uid(), at: Date.now() }));
      save();
    });
  },
  odlacz(id) {
    const t = T(id);
    if (!t) return;
    odepnij(t);
    utrwal();
    render();
    cloud.soon();
    komunikat(_("{n} nie jest już w Mountained, zostaje tutaj", { n: wn(t.name) }));
  },
  /* niezapisane w telefonie nie może trafić do Mountained: po odświeżeniu wyglądałoby na skasowane tutaj */
  busyUI: () => !trwale || (dlg.open && !dlg.querySelector("#kd")),
  onState: statusMt
};

/* ---------- wspólne części okna wydatku i przejazdu ---------- */
const ekran = (c, cu, pod = "") => `<div class="ekran"><div class="ln"><input id="ca" inputmode="decimal" placeholder="0" aria-label="${_("Kwota")}" value="${c ? inp(c.a) : ""}"><select id="cc" aria-label="${_("Waluta")}">${opts(CUR, cu)}</select></div>${pod}<div class="pod" id="cv"></div></div>
    <div class="f" id="fr"><label for="cr">${_("Kurs")}</label><input class="in" id="cr" inputmode="decimal" value="${c && c.fr ? inp(c.fr) : ""}"></div>`,
  poleDaty = c => `<div class="f data"><label for="cd" class="lb">${_("Data")}</label><button type="button" class="btn" id="db">${esc(dzien(c ? c.dt : today()))}</button><input class="in" type="date" id="cd" max="${today()}" value="${c ? c.dt : today()}" hidden></div>`,
  stopka = c => `${c ? `<button type="button" class="btn bad" id="dl">${_("Usuń")}</button>` : ""}<button class="btn pri">${c ? _("Zapisz") : _("Dodaj")}</button>`,
  opisTrasy = (km, l) => (km > 0 ? lb(km, 3) + " km" + (l > 0 ? ", " + lb((km * l) / 100, 1) + " l" : "") : ""),
  polaTrasy = rt => { const [km, l, p] = ["#fk", "#fl", "#fp"].map(x => num($(x).value)); return [r2(km * (rt ? 2 : 1)), l, p]; };

/* kwota, waluta, kurs, data; odRazu = pokaż ostatni znany kurs, zanim nowy dojdzie z sieci */
function kwoty(t, c, sum, odRazu) {
  /* Mountained nie zna znacznika ręcznego kursu, więc zapisanego kursu nie ruszaj */
  let man = !!(c && (c.fm || (t.mt && c.fr))), old = false, seq = 0;
  const k = {
    pokaz() {
      const a = num($("#ca").value), cu = $("#cc").value, fr = num($("#cr").value), obca = cu !== t.cur;
      $("#fr").hidden = !obca;
      $("#fr label").textContent = _("Kurs: 1 {a} w {b}", { a: cu, b: t.cur });
      $("#cv").textContent = obca && a > 0 && fr > 0 ? "= " + fmt(Math.round(a * fr * 100), t.cur) + (old ? ", " + _("ostatni znany kurs") : "") : "";
      dopasuj($("#ca"));
    },
    async pobierz() {
      const cu = $("#cc").value, my = ++seq, el = $("#cr");
      if (cu === t.cur || man) return;
      const zn = odRazu && (S.rates[cu + t.cur] || (S.trips.filter(x => x.cur === t.cur).flatMap(x => x.costs.filter(y => y.cu === cu && y.fr > 0)).sort(nowsze)[0] || {}).fr);
      el.value = zn ? inp(zn) : "";
      old = !!zn;
      el.placeholder = _("Pobieram…");
      sum();
      const r = await rate(cu, t.cur, $("#cd").value || today());
      if (my !== seq || !el.isConnected || man) return;
      el.placeholder = _("Wpisz kurs");
      if (r.v) { el.value = inp(r.v); old = !!r.old; }
      sum();
    },
    /* waluta zmieniona: kurs od nowa */
    kursOd() { man = false; seq++; $("#cr").value = ""; k.pobierz(); },
    waluta(cu) { const cc = $("#cc"); if (cc.value !== cu && CUR.includes(cu)) { cc.value = cu; k.kursOd(); } },
    /* tekst błędu albo początek wpisu */
    wpis(w) {
      const a = r2(num($("#ca").value)), cu = $("#cc").value, fr = num($("#cr").value), dt = $("#cd").value;
      if (!(a > 0)) return _("Wpisz kwotę");
      if (cu !== t.cur && !(fr > 0)) return _("Wpisz kurs: ile {b} za 1 {a}", { a: cu, b: t.cur });
      if (!dt) return _("Wybierz datę");
      return { id: c ? c.id : uid(), w, a, cu, dt, by: "me", at: c ? c.at : Date.now(), ...(cu !== t.cur ? { fr, ...(man ? { fm: 1 } : {}) } : {}) };
    }
  };
  $("#ca").oninput = sum;
  $("#cr").oninput = () => { man = true; old = false; sum(); };
  $("#cc").onchange = () => { k.kursOd(); sum(); };
  $("#cd").onchange = k.pobierz;
  $("#db").onclick = () => { const d = $("#cd"); $("#db").hidden = true; d.hidden = false; d.focus(); try { d.showPicker(); } catch {} };
  if (c) $("#dl").onclick = () => {
    const l = T(t.id).costs, i = l.findIndex(x => x.id === c.id);
    l.splice(i, 1);
    dlg.close();
    save();
    toast(jazda(c) ? _("Przejazd usunięty") : _("Wydatek usunięty"), _("Cofnij"), () => { const x = T(t.id); if (x && !x.costs.some(y => y.id === c.id)) { x.costs.splice(i, 0, c); save(); } });
  };
  return k;
}
/* zapis wpisu razem z osobami, które się w nim pojawiły */
function zapiszKoszt(t, o) {
  const x = T(t.id), i = x.costs.findIndex(c => c.id === o.id);
  for (const p of new Set([...kogo(o), o.by])) {
    const n = nowi.find(y => y.id === p);
    if (n && !S.ppl.some(y => y.id === p)) S.ppl.push(n);
    if (!x.ppl.includes(p)) x.ppl.push(p);
  }
  nowi = [];
  if (i >= 0) x.costs[i] = o;
  else x.costs.push(o);
  if (x.mies) wybrany[x.id] = o.dt.slice(0, 7);
  save();
}

/* lista osób okna, wspólna dla „kto płaci” i „na kogo”; w pobycie ostatnio jeżdżący są pierwsi.
   zawsze = osoby widoczne także przy zwiniętej liście */
function grupa(t, zawsze) {
  const ids = t.mies ? kolejno(t) : [...t.ppl];
  const g = {
    ids, cale: false, pola: [], stala: !!t.mt,
    widac(extra) {
      if (!t.mies || g.cale || ids.length < 10) return ids;
      const top = ids.slice(0, 8);
      return ids.filter(p => top.includes(p) || extra.includes(p) || zawsze.includes(p));
    },
    rysuj() { g.pola.forEach(f => f()); },
    wez(id) { if (!ids.includes(id)) ids.push(id); if (!zawsze.includes(id)) zawsze.push(id); return id; },
    /* imię: ktoś z listy, znajomy z innego wyjazdu albo nowa osoba */
    dodaj(imie) {
      const n = imie.trim().slice(0, 24), m = n.toLowerCase();
      if (!n) return;
      if (m === "ty" || m === _("Ty").toLowerCase()) return "me";
      let p = [...S.ppl.filter(x => ids.includes(x.id)), ...S.ppl, ...nowi].find(x => x.n.toLowerCase() === m);
      if (!p) nowi.push((p = { id: uid(), n }));
      return g.wez(p.id);
    }
  };
  return g;
}
/* id = kafelki; {id}n = pole „+ Osoba” pod nimi */
const poleOsob = (id, lab) => `<div class="kafle" id="${id}" role="group" aria-labelledby="${lab}"></div><button type="button" class="lk" id="${id}w" hidden>${_("Pokaż wszystkich")}</button><div class="nowa" id="${id}n" hidden><div class="ln"><input class="in" id="${id}i" maxlength="24" placeholder="${_("Imię")}" aria-label="${_("Imię nowej osoby")}" enterkeyhint="done" autocapitalize="words"><button type="button" class="btn" id="${id}d">${_("Dodaj")}</button></div><div class="chips" id="${id}s"></div></div>`;
function wybor(id, g, sel, { jeden, bezeMnie, zmiana }) {
  const el = $("#" + id), nowa = $(`#${id}n`), pole = $(`#${id}i`), tak = p => { if (jeden) sel.clear(); sel.add(p); },
    kto = () => g.widac([...sel]).filter(p => !bezeMnie || p !== "me");
  const podp = () => {
    const q = pole.value.trim().toLowerCase();
    $(`#${id}s`).innerHTML = S.ppl.filter(p => !g.ids.includes(p.id) && p.n.toLowerCase().includes(q)).slice(-8).reverse().map(p => `<button type="button" class="chip dod" data-s="${esc(p.id)}" aria-label="${_("Dodaj")}: ${esc(p.n)}">${tarcza(p.id)}<span>${esc(p.n)}</span></button>`).join("");
  };
  const pokazPole = on => { nowa.hidden = !on; el.querySelector("[data-n]").setAttribute("aria-expanded", on); if (on) pole.focus(); };
  const f = () => {
    el.innerHTML = kto().map(p => kafel(p, sel.has(p))).join("") + (g.stala ? "" : `<button type="button" class="kaf dopisz" data-n aria-expanded="${!nowa.hidden}"><span class="tarcza" aria-hidden="true">+</span><span>${_("Osoba")}</span></button>`);
    $(`#${id}w`).hidden = g.widac([...sel]).length === g.ids.length;
    podp();
  };
  const po = p => { if (p) { pole.value = ""; tak(p); g.rysuj(); zmiana(); } },
    dodaj = () => po(g.dodaj(pole.value));
  g.pola.push(f);
  el.onclick = e => {
    const b = e.target.closest("[data-p]");
    if (e.target.closest("[data-n]")) return pokazPole(nowa.hidden);
    if (!b) return;
    const p = b.dataset.p;
    if (!jeden && sel.has(p)) sel.delete(p);
    else tak(p);
    el.querySelectorAll("[data-p]").forEach(x => press(x, sel.has(x.dataset.p)));
    zmiana();
  };
  $(`#${id}w`).onclick = () => { g.cale = true; g.rysuj(); };
  $(`#${id}d`).onclick = () => { dodaj(); pole.focus(); };
  $(`#${id}s`).onclick = e => { const b = e.target.closest("[data-s]"); if (b) po(g.wez(b.dataset.s)); };
  pole.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); dodaj(); } };
  pole.oninput = podp;
  f();
  /* dopisz: imię wpisane, ale niezatwierdzone przed „Dodaj” */
  return { otworz: () => pokazPole(true), dopisz: () => { if (!nowa.hidden) dodaj(); } };
}
/* ostatnie składy pobytu: Ty i co najmniej dwie osoby */
const sklady = t => {
  const m = new Map();
  [...t.costs].sort(nowsze).forEach(c => { const w = kogo(c), k = [...w].sort().join(" "); if (w.length > 2 && w.includes("me") && !m.has(k)) m.set(k, w); });
  return [...m.values()].slice(0, 3);
};
const poleSkladow = l => (l.length ? `<div class="chips sklady" id="cg">${l.map((w, i) => { const o = w.filter(p => p !== "me").map(nm); return `<button type="button" class="chip" data-g="${i}" aria-pressed="false" aria-label="${_("Skład")}: ${esc(o.join(", "))}"><span>${esc(o.slice(0, 4).join(", "))}${o.length > 4 ? " +" + (o.length - 4) : ""}</span></button>`; }).join("")}</div>` : "");
/* zwraca funkcję, która zaznacza pasujący skład */
function skladyKlik(l, g, sel, zmiana) {
  const el = $("#cg"), znacz = () => { if (el) [...el.children].forEach((b, i) => press(b, l[i].length === sel.size && l[i].every(p => sel.has(p)))); };
  if (el) el.onclick = e => { const b = e.target.closest("[data-g]"); if (b) { sel.clear(); l[b.dataset.g].forEach(p => sel.add(p)); g.rysuj(); zmiana(); } };
  znacz();
  return znacz;
}

function costForm(t, c) {
  const last = [...t.costs].sort((a, b) => b.at - a.at)[0],
    cu0 = c ? c.cu : last ? last.cu : t.cur, fu = (c && c.fu) || null, op = ostatniePaliwo(),
    by = new Set([c ? c.by : "me"]), sel = new Set(c ? kogo(c) : t.mies ? ["me"] : t.ppl),
    kw = Object.fromEntries(Object.entries((c && c.sh) || {}).map(([p, v]) => [p, inp(v)])),
    sk = t.mies ? sklady(t) : [];
  nowi = [];
  const g = grupa(t, [...sel, ...by]);
  /* nazwa do zapisu: gotowe kategorie zawsze po polsku, niezależnie od języka */
  const nazwa = () => doZapisu($("#cw").value.trim());
  let am = !!(c && c.sh), fuel = !!fu, rt = !!(fu && fu.r);
  okno({
    title: c ? _("Edytuj wydatek") : _("Nowy wydatek"),
    body: `${ekran(c, cu0)}
    <div class="znaki" id="cs">${KAT.map(k => `<button type="button" class="zn" data-k="${esc(k.n)}" aria-pressed="false"><span class="znak">${znak(k.n)}</span><span>${esc(wn(k.n))}</span></button>`).join("")}</div>
    <div class="f"><label for="cw">${_("Nazwa")}</label><input class="in" id="cw" maxlength="60" value="${esc(wn(c ? c.w : t.mies ? "Zakupy" : "Paliwo"))}"></div>
    <div id="fw"><button type="button" class="lk" id="fb">${_("Policz z trasy")}</button><div class="fuel" id="ff"><div class="trzy"><div><label for="fk">${_("Kilometry")}</label><input class="in" id="fk" inputmode="decimal" value="${fu ? inp(rt ? r2(fu.km / 2) : fu.km) : ""}"></div><div><label for="fl">${_("l/100 km")}</label><input class="in" id="fl" inputmode="decimal" value="${inp(fu ? fu.l : op ? op.fu.l : S.fuel.l)}"></div><div><label for="fp">${_("Cena litra")}</label><input class="in" id="fp" inputmode="decimal" value="${fu ? inp(fu.p) : op && op.cu === cu0 ? inp(op.fu.p) : ""}"></div></div><button type="button" class="przel" id="ft" aria-pressed="${rt}"><span>${_("Tam i z powrotem")}</span><i></i></button><div class="sum" id="fs"></div>${linkCen}</div></div>
    <div class="f"><div class="lb" id="lb1">${_("Kto zapłacił")}</div>${poleOsob("cb", "lb1")}</div>
    <div class="f"><div class="spl"><div class="lb" id="lb2">${_("Na kogo")}</div><button type="button" class="lk" id="cm"></button></div>${poleSkladow(sk)}${poleOsob("cq", "lb2")}
      <div id="cz"></div><button type="button" class="lk" id="cn">+ ${_("Osoba")}</button><div class="sum" id="su"></div></div>
    ${poleDaty(c)}`,
    foot: stopka(c),
    submit: () => {
      pb.dopisz();
      pq.dopisz();
      const o = k.wpis(nazwa() || "Wydatek");
      if (typeof o === "string") return o;
      o.by = [...by][0];
      if (am) {
        const sh = {};
        for (const p of g.ids) {
          if (!(kw[p] || "").trim()) continue;
          const v = r2(num(kw[p]));
          if (Number.isNaN(v)) return _("Popraw kwoty osób");
          if (v > 0) sh[p] = v;
        }
        if (Math.round((Object.values(sh).reduce((x, y) => x + y, 0) - o.a) * 100)) return _("Kwoty osób nie sumują się do całości");
        o.sh = sh;
      } else {
        o.sp = g.ids.filter(p => sel.has(p));
        if (!o.sp.length) return _("Zaznacz, na kogo dzielimy");
      }
      const [km, l, p] = polaTrasy(rt);
      if (fuel && isFuel() && km > 0 && l > 0 && p > 0) { o.fu = { km, l, p, ...(rt ? { r: 1 } : {}), ...(fu && fu.c && o.w === c.w ? { c: fu.c } : {}) }; S.fuel = { l }; }
      zapiszKoszt(t, o);
    }
  });
  const isFuel = () => PAL.test(nazwa()) || !!(fu && nazwa() === c.w), ca = $("#ca");
  const sum = () => {
    const a = num(ca.value), cu = $("#cc").value, n = sel.size;
    let s = "";
    if (am) {
      const x = g.ids.reduce((q, p) => q + (num(kw[p]) || 0), 0), d = Math.round(((a || 0) - x) * 100);
      s = !(a > 0) ? "" : d > 0 ? _("Brakuje {a}", { a: fmt(d, cu) }) : d < 0 ? _("Za dużo o {a}", { a: fmt(-d, cu) }) : _("Zgadza się");
    } else if (a > 0 && n > 1) s = _("po {a}", { a: fmt(Math.round((a / n) * 100), cu) });
    $("#su").textContent = s;
    k.pokaz();
  };
  const ui = () => {
    $("#fw").hidden = !isFuel();
    $("#ff").hidden = !fuel;
    $("#fb").hidden = fuel;
    $("#cq").hidden = am;
    $("#cz").hidden = !am;
    $("#cn").hidden = !am || g.stala;
    if ($("#cg")) $("#cg").hidden = am;
    $("#cm").textContent = am ? _("Po równo") : _("Po kwotach");
    $("#cs").querySelectorAll("button").forEach(b => press(b, b.dataset.k === nazwa()));
    sum();
  };
  /* wpisane kwoty przeżywają dopisanie kolejnej osoby */
  const rzedy = () => ($("#cz").innerHTML = g.widac([...sel, ...Object.keys(kw).filter(p => kw[p])]).map(p => `<div class="am">${tarcza(p)}<span>${esc(nm(p))}</span><input class="in" data-a="${esc(p)}" inputmode="decimal" placeholder="0" aria-label="${_("Kwota")}: ${esc(nm(p))}" value="${esc(kw[p] || "")}"></div>`).join(""));
  const route = () => {
    const [km, l, p] = polaTrasy(rt);
    $("#fs").textContent = opisTrasy(km, l);
    if (km > 0 && l > 0 && p > 0) ca.value = inp(fuelCost(km, l, p));
    sum();
  };
  const zmiana = () => { znacz(); sum(); },
    k = kwoty(t, c, sum),
    pb = wybor("cb", g, by, { jeden: true, zmiana: () => {} }),
    pq = wybor("cq", g, sel, { zmiana }),
    znacz = skladyKlik(sk, g, sel, zmiana);
  g.pola.push(rzedy);
  rzedy();
  ["#fk", "#fl", "#fp"].forEach(x => ($(x).oninput = route));
  $("#fc").onclick = () => mapaPaliw({ uzyj: wpiszCene, dom: (T(t.id) || t).dom || ceny.VADUZ });
  $("#cz").oninput = e => { kw[e.target.dataset.a] = e.target.value; sum(); };
  $("#cw").oninput = ui;
  $("#fb").onclick = () => { fuel = true; ui(); $("#fk").focus(); };
  $("#ft").onclick = e => { rt = !rt; press(e.currentTarget, rt); route(); };
  $("#cm").onclick = () => { am = !am; ui(); };
  $("#cn").onclick = pq.otworz;
  $("#cs").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { $("#cw").value = wn(b.dataset.k); ui(); } };
  if (fu) $("#fs").textContent = opisTrasy(fu.km, fu.l);
  ui();
  if (!c) { k.pobierz(); ca.focus({ preventScroll: true }); }
}

/* podpowiedzi miejsc pod polem; starsza odpowiedź nigdy nie zastępuje nowszej */
function podpowiadaj(pole, box, { blisko, wybrano, blad = () => {}, od = 3, brak = "" }) {
  let nr = 0, tm, l = [];
  const stop = () => { clearTimeout(tm); nr++; l = []; box.innerHTML = ""; };
  const szukaj = async () => {
    const q = pole.value.trim(), my = ++nr;
    if (q.length < od) return stop();
    try {
      const x = await ceny.miejsca(q, blisko?.());
      if (my !== nr || !box.isConnected) return;
      l = x;
      box.innerHTML = l.length ? `<div class="panel">${l.map((m, i) => `<button type="button" class="row" data-j="${i}"><span class="m">${esc(m.n)}<small>${esc([m.region, ceny.KRAJE[m.kraj] || m.kraj].filter(Boolean).join(", "))}</small></span></button>`).join("")}</div>` : brak ? `<p class="pusto">${brak}</p>` : "";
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
const drogowskaz = (dane, n, dop = "", ik = "") => `<button type="button" class="drg" ${dane}>${ik}<span>${esc(n)}</span>${dop ? `<small>${esc(dop)}</small>` : ""}</button>`,
  kmMiedzy = (a, b) => odl([a.lng, a.lat], [b.lng, b.lat]),
  toSamo = (a, b) => a.lat === b.lat && a.lng === b.lng,
  MOJE = "Moje położenie" /* tak trafia do danych, na ekranie wn() */;
/* położenie zaokrąglone do ok. 100 m; blisko gotowego miejsca ma jego nazwę */
function zGps(p) {
  const m = { lat: +p.lat.toFixed(3), lng: +p.lng.toFixed(3) }, x = [...STARTY, ...CELE].map(y => ({ n: y.n, d: kmMiedzy(y, p) })).sort((a, b) => a.d - b.d)[0];
  return { n: x.d < 2 ? x.n : MOJE, ...m };
}
/* skąd się rusza: jeden wiersz „Z: Vaduz”, a pod „Zmień” gotowe miejsca i szukanie */
const poleStartu = (lab, m) => `<div class="zwin skad"><span>${lab}: <b id="dom-n">${m ? esc(wn(m.n)) : _("Tu, gdzie jestem")}</b> <small id="dom-s"></small></span><button type="button" class="lk" id="dom-b" aria-expanded="false" aria-label="${_("Zmień miejsce startu")}">${_("Zmień")}</button></div>
    <div id="dom-w" hidden><div class="cele" id="dom-k" role="group" aria-label="${_("Skąd ruszasz")}"></div><input class="in" id="dom-i" type="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${_("Inne miejsce lub adres")}" aria-label="${_("Szukaj miejsca startu")}"><div id="dom-l"></div></div>
    <div class="err" id="dom-e" role="alert"></div>
    <div id="dom-u" hidden><button type="button" class="lk" id="dom-z">${_("Ustaw jako stały")}</button><div id="dom-f" hidden><label for="dom-x">${_("Nazwa")}</label><div class="ln"><input class="in" id="dom-x" maxlength="60" autocomplete="off" enterkeyhint="done"><button type="button" class="btn" id="dom-o">${_("Zapisz")}</button></div></div></div>`;
/* dom() = stały start, teraz() = wybrany (null, gdy jeszcze szuka położenia); wybrano(m), tutaj() ustawiają go.
   ustaw(nazwa) zapisuje wybrany jako stały; zamiast tego nazwa(n) zmienia nazwę od razu (w „Edytuj”) */
function startem({ dom, teraz, wybrano, tutaj, ustaw, nazwa }) {
  const w = $("#dom-w"), b = $("#dom-b"), i = $("#dom-i"), k = $("#dom-k"), x = $("#dom-x"), f = $("#dom-f"), z = $("#dom-z"), blad = $("#dom-e");
  let gotowe = [], recznie = false;
  const pokaz = () => {
    const m = teraz(), d = dom(), kolej = !!m && !toSamo(m, d), otw = !w.hidden;
    gotowe = [d, ...STARTY.filter(s => kmMiedzy(s, d) > 1.5)];
    k.innerHTML = drogowskaz('data-z="tu"', _("Tu, gdzie jestem"), "", IK.tutaj) + gotowe.map((s, j) => drogowskaz(`data-z="${j}" aria-pressed="${!!m && toSamo(s, m)}"`, wn(s.n))).join("");
    $("#dom-n").textContent = m ? wn(m.n) : _("Tu, gdzie jestem");
    $("#dom-s").textContent = m ? "" : _("szukam…");
    $("#dom-u").hidden = nazwa ? !otw : !(kolej && (otw || recznie));
    z.hidden = !!nazwa || !f.hidden;
    if (nazwa) { f.hidden = false; $("#dom-o").hidden = true; }
    if (document.activeElement !== x) x.value = m ? (m.n === MOJE && !nazwa ? _("Akademik") : wn(m.n)) : "";
    b.setAttribute("aria-expanded", otw);
  };
  const rozwin = on => { w.hidden = !on; pokaz(); },
    wez = (m, tu) => { stop(); i.value = ""; blad.textContent = ""; recznie = true; if (!nazwa) f.hidden = true; w.hidden = true; tu ? tutaj() : wybrano({ n: m.n.slice(0, 60) || "Start", lat: m.lat, lng: m.lng }); pokaz(); b.focus({ preventScroll: true }); },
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
const doCzasu = (p, ms) => new Promise((ok, zle) => { const t = setTimeout(() => zle(new Error("czas")), ms); p.then(ok, zle).finally(() => clearTimeout(t)); });
/* ile euro za franka; bez sieci ostatni znany */
let kursDnia = null;
async function kursCHF() {
  if (kursDnia && kursDnia.d === today()) return kursDnia.v;
  const r = await doCzasu(rate("CHF", "EUR", today()), 2500).catch(() => null);
  if (r && r.v && !r.old) kursDnia = { d: today(), v: r.v };
  return (r && r.v) || S.rates.CHFEUR || null;
}

/* przejazd: cel, pasażerowie, „Dodaj”. Start to miejsce, w którym jesteś (nie jest zapisywany). Kilometry i cena wpisują się same, ale nigdy na to, co wpisano ręcznie.
   Prowadzisz i płacisz Ty, chyba że zmienisz to niżej. */
function rideForm(t, c) {
  const op = ostatniePaliwo(), fu = c ? c.fu : null, cu0 = c ? c.cu : op ? op.cu : t.cur,
    by = new Set([c ? c.by : "me"]), sel = new Set(c ? c.sp : ["me"]), sk = sklady(t), stale = new Map(), odKiedy = () => ceny.pamiec().start[t.id] || 0,
    dom = () => (T(t.id) || t).dom || ceny.VADUZ;
  /* stałe trasy: najczęstsze pierwsze, kilometry z ostatniego razu */
  [...t.costs].sort(nowsze).filter(jazda).forEach(x => { const n = x.w.toLowerCase(), y = stale.get(n); const w1 = x.fu.r ? r2(x.fu.km / 2) : x.fu.km; if (y) { y.n++; y.c ||= x.fu.c; y.zn.push({ km: w1, at: x.at }); } else stale.set(n, { w: x.w, km: x.fu.km, r: !!x.fu.r, c: x.fu.c, zn: [{ km: w1, at: x.at }], n: 1 }); });
  const wlasne = [...stale.values()].sort((a, b) => b.n - a.n).slice(0, 6),
    /* kafelki: własne trasy, potem gotowe cele, których wśród nich nie ma */
    tr = [...wlasne, ...CELE.filter(m => !wlasne.some(x => x.w.toLowerCase() === m.n.toLowerCase() || (x.c && kmMiedzy(x.c, m) < 1.5))).map(m => ({ w: m.n, c: { lat: m.lat, lng: m.lng, k: m.kraj }, nowy: true }))],
    zwykle = by.has("me") && sel.has("me");
  nowi = [];
  const g = grupa(t, [...sel, ...by]);
  const dni = op ? Math.round((Date.parse(today()) - Date.parse(op.dt)) / 864e5) : 0,
    zapas = c ? { typ: "zapis", cena: fu.p, cu: c.cu } : op ? { typ: "ost", cena: op.fu.p, cu: op.cu } : null;
  let rt = c ? !!fu.r : true, skadJ = null /* start; null = jeszcze szuka położenia */, nrS = 0, wiecej = false, rodzaj = ceny.pamiec().rodzaj,
    cel = fu && fu.c ? { n: wn(c.w), lat: fu.c.lat, lng: fu.c.lng, kraj: fu.c.k } : null, cena = zapas,
    /* wpisane ręcznie w tym oknie; wyczyszczenie pola oddaje je z powrotem automatowi */
    reczne = { km: false, l: !!c, p: false, cu: false, a: !!c && Math.abs(c.a - fuelCost(fu.km, fu.l, fu.p)) > 0.005, fr: false },
    szuka = { km: false, p: false }, nr = { km: 0, p: 0, pole: 0 }, zMapy = 0, czeka = false, szczegoly = false;
  okno({
    title: c ? _("Edytuj przejazd") : _("Przejazd"),
    body: `${ekran(c, cu0, `<div class="pod" id="su"></div>`)}
    <div id="dom"${c ? " hidden" : ""}>${poleStartu(_("Z"), c ? dom() : null)}</div>
    <div class="f dokad0"><label for="cw">${_("Dokąd")}</label><div class="zx"><input class="in" id="cw" maxlength="60" placeholder="${_("Wybierz albo wpisz")}" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" enterkeyhint="done" value="${c ? esc(wn(c.w)) : ""}"><button type="button" class="ib" id="cwx" aria-label="${_("Inny cel")}">${IK.zamknij}</button></div><div id="cp"></div>
    <div id="cel"><div class="cele" id="ct" role="group" aria-label="${_("Gotowe cele")}"></div><button type="button" class="lk" id="cwi">${_("Więcej")}</button></div></div>
    <div class="kmy"><div><label for="fk" id="fkl"></label><input class="in" id="fk" inputmode="decimal" value="${fu ? inp(rt ? r2(fu.km / 2) : fu.km) : ""}"></div><div><label for="fl">${_("Spalanie, l/100 km").replace("100 km", "100\u00a0km")}</label><input class="in" id="fl" inputmode="decimal" placeholder="${_("np. {x}", { x: inp(6.5) })}" value="${fu ? inp(fu.l) : ""}"></div></div>
    <div class="spal" id="fls"${c ? " hidden" : ""}></div>
    <div class="kme" id="ke" role="status"></div><button type="button" class="lk" id="kz" hidden></button>
    <button type="button" class="przel" id="ft" aria-pressed="${rt}"><span>${_("Tam i z powrotem")}</span><i></i></button>
    <div class="cenad"><div class="cg" id="cg0"><div id="px"></div><div class="cl"><button type="button" class="lk" id="fb" aria-expanded="false" aria-label="${_("Zmień cenę litra")}">${_("Zmień")}</button><button type="button" class="lk" id="fc">${_("Ceny paliw")}</button></div><div id="ps0" role="status"></div></div>
      <div class="rp" id="rp" role="group" aria-labelledby="rp0"><p id="rp0">${_("Jakie paliwo?")}</p><button type="button" class="btn" data-y="p">${_("Benzyna")}</button><button type="button" class="btn" data-y="d">${_("Diesel")}</button></div></div>
    <div class="por"><span id="po"></span><button type="button" class="lk" id="oc" hidden>${_("Odśwież cenę")}</button></div>
    <div class="f" id="fpw" hidden><label for="fp" id="fpl">${_("Cena litra")}</label><input class="in" id="fp" inputmode="decimal" value="${zapas ? inp(zapas.cena) : ""}"></div>
    <div class="f"><div class="lb" id="lb2">${_("Kto jedzie z Tobą")}</div>${poleSkladow(sk)}${poleOsob("cq", "lb2")}</div>
    <div class="zwin" id="pz"${zwykle ? "" : " hidden"}><span>${_("Płacisz Ty")}</span><button type="button" class="lk" id="pb" aria-label="${_("Zmień, kto płaci")}">${_("Zmień")}</button></div>
    <div id="pw"${zwykle ? " hidden" : ""}><div class="f"><div class="lb" id="lb1">${_("Kto zapłacił")}</div>${poleOsob("cb", "lb1")}</div><button type="button" class="przel" id="pj" aria-pressed="${sel.has("me")}"><span>${_("Koszt dzielę też na siebie")}</span><i></i></button></div>
    ${poleDaty(c)}`,
    foot: stopka(c),
    submit: () => {
      pq.dopisz();
      pb.dopisz();
      /* „Dodaj” w trakcie szukania: zapisz, gdy tylko przyjdą kilometry i cena */
      if (szuka.km || szuka.p) { czekaj(true); return null; }
      const [km, l, p] = polaTrasy(rt), popraw = (el, s) => { sum(); el.focus(); return s; };
      if (!(km > 0)) return popraw(fk, _("Wpisz kilometry"));
      if (!(l > 0)) return popraw(fl, _("Wpisz spalanie"));
      if (!(p > 0)) { szczegoly = true; return popraw(fp, _("Wpisz cenę litra")); }
      const o = k.wpis(doZapisu(cw.value.trim()) || "Przejazd");
      if (typeof o === "string") return o;
      o.by = [...by][0];
      o.sp = g.ids.filter(x => sel.has(x));
      if (!o.sp.length) return _("Zaznacz, kto jedzie");
      o.fu = { km, l, p, ...(rt ? { r: 1 } : {}), ...(cel ? { c: { lat: cel.lat, lng: cel.lng, k: cel.kraj || "" } } : {}) };
      S.fuel = { l };
      zapiszKoszt(t, o);
    }
  });
  /* pola tego okna: po otwarciu następnego są odłączone i spóźniona odpowiedź nic już nie wpisze */
  const [cw, fk, fl, fp, cc, ca] = ["#cw", "#fk", "#fl", "#fp", "#cc", "#ca"].map($), dodaj = dlg.querySelector(".acts .pri"), zyje = () => fk.isConnected && dlg.open;

  const gdzieStart = () => skadJ || (c ? dom() : null);
  const zKiedy = d => (d < 1 ? _("z dzisiaj") : d === 1 ? _("z wczoraj") : _("sprzed {n} dni", { n: d }));
  const skad = () => {
    if (szuka.p) return _("Szukam ceny…");
    if (!(num(fp.value) > 0)) return cel ? _("Nie udało się pobrać ceny, wpisz ją") : _("Wpisze się po wybraniu celu");
    if (reczne.p) return cena && cena.typ === "lista" ? cena.skad : _("wpisana ręcznie");
    if (cena.typ === "zapis") return _("zapisana cena");
    if (cena.typ === "ost") return _("ostatnia cena, {kiedy}", { kiedy: zKiedy(dni) });
    if (cena.typ === "moja") { const d = Math.round((Date.parse(today()) - Date.parse(new Date(cena.at - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))) / 864e5); return cena.skad + ", " + _("Twoja cena {kiedy}", { kiedy: zKiedy(d) }); }
    return cena.typ === "stacja" ? (cena.st.m && cena.st.n.toLowerCase().includes(cena.st.m.toLowerCase()) ? cena.st.n : cena.skad) + ", " + _("dziś") : cena.skad + ", " + _("średnia z tygodnia");
  };
  /* jedno zdanie porównania z Liechtensteinem albo, gdy on wygrał, ze stacją przy celu */
  const porownanie = () => {
    if (szuka.p || reczne.p || !cena || !cena.inne) return "";
    const e = x => lb(x, 2, 2), eur = x => e(x) + "\u00a0€";
    if (cena.kraj === "LI" || cena.kraj === "CH") {
      const s = cena.inne.find(x => x.typ === "stacja") || cena.inne.find(x => x.kraj !== "LI" && x.kraj !== "CH"), o = s && eur(s.eur - cena.eur);
      return [cena.cu === "EUR" ? "" : _("czyli {eur}", { eur: eur(cena.eur) }), !s ? "" : s.typ === "stacja" && s.st.m ? _("taniej niż w {gdzie} o {o}", { gdzie: s.st.m, o }) : _("taniej niż {co} o {o}", { co: s.skad, o })].filter(Boolean).join(", ");
    }
    const x = cena.inne.find(y => y.kraj === "LI") || cena.inne.find(y => y.kraj === "CH"), r = x && x.eur - cena.eur;
    return x ? `${x.skad} ${e(x.cena)}\u00a0${x.cu}${x.cu === "EUR" ? "" : ", " + _("czyli {eur}", { eur: eur(x.eur) })}: ${r < 0.005 ? _("tyle samo") : _("drożej o {o}", { o: eur(r) })}` : "";
  };
  const sum = () => {
    const a = num(ca.value), cu = cc.value, zl = SYM[cu] || cu, [km, l, p] = polaTrasy(rt), wyl = km > 0 && l > 0 && p > 0 ? fuelCost(km, l, p) : 0;
    $("#su").textContent = !(km > 0) ? "\u00a0" : [opisTrasy(km, l), a > 0 && sel.size > 1 ? _("po {a}", { a: fmt(Math.round((a / sel.size) * 100), cu) }) : "", reczne.a && wyl && Math.abs(wyl - a) > 0.005 ? _("z trasy {a}", { a: fmt(Math.round(wyl * 100), cu) }) : ""].filter(Boolean).join(", ");
    $("#px").innerHTML = `${p > 0 ? cenaL(p, _("{cu} za litr", { cu: esc(zl) })).replace("</sup>", `</sup><em>${esc(zl)}</em>`) : `<span class="cena brak" aria-hidden="true">–${J === "en" ? "." : ","}––</span>`}`;
    $("#ps0").textContent = skad();
    $("#cg0").hidden = !rodzaj && !(p > 0);
    $("#fkl").textContent = rt ? _("Km w jedną stronę") : _("Kilometry");
    $("#po").textContent = porownanie();
    $("#oc").hidden = !(cel && rodzaj && !szuka.p && (reczne.p || (cena && !["stacja", "kraj", "moja"].includes(cena.typ))));
    $("#rp").hidden = !!rodzaj;
    $("#fpl").textContent = _("Cena litra") + ", " + zl;
    $("#fpw").hidden = !szczegoly;
    $("#kz").hidden = !(zMapy && reczne.km && num(fk.value) !== zMapy);
    $("#kz").textContent = _("Z mapy {n} km", { n: inp(zMapy) });
    $("#cel").hidden = !!cw.value.trim();
    $("#cwx").hidden = !cw.value;
    k.pokaz();
    /* znany kurs nie zajmuje miejsca, jest w wyświetlaczu */
    if (num($("#cr").value) > 0 && !szczegoly && !reczne.fr) $("#fr").hidden = true;
  };
  /* kwota = kilometry × spalanie × cena, chyba że wpisano ją ręcznie */
  const policz = () => {
    const [km, l, p] = polaTrasy(rt);
    if (!reczne.a) ca.value = km > 0 && l > 0 && p > 0 ? inp(fuelCost(km, l, p)) : "";
    sum();
  };
  const czekaj = on => { czeka = on; dodaj.disabled = on; dodaj.textContent = on ? (!gdzieStart() ? _("Szukam położenia…") : szuka.p ? _("Szukam ceny…") : _("Liczę trasę…")) : c ? _("Zapisz") : _("Dodaj"); };
  const gotowe = () => { if (czeka && !szuka.km && !szuka.p) { czekaj(false); if (zyje()) dlg.firstChild.requestSubmit(); } };

  /* cena do pola; inna waluta wybrana ręcznie: przelicz */
  const naPole = async () => {
    const my = ++nr.pole;
    if (reczne.p) return policz();
    if (!cena) { fp.value = ""; return policz(); }
    if (!reczne.cu) k.waluta(cena.cu);
    const z = cena, cu = cc.value, wpisz = v => { fp.value = v > 0 ? inp(Math.round(z.cena * v * 1000) / 1000) : ""; policz(); };
    if (cu === z.cu) return wpisz(1);
    wpisz(S.rates[z.cu + cu]);
    const r = await rate(z.cu, cu, today());
    if (my === nr.pole && zyje() && !reczne.p) wpisz(r.v);
  };
  const szukajCeny = async () => {
    const my = ++nr.p;
    if (!cel || !rodzaj || reczne.p) return;
    const gdzie = cel, co = rodzaj;
    szuka.p = true;
    fp.value = "";
    policz();
    const st = gdzieStart();
    if (!st) return; /* ruszy, gdy znany będzie start */
    const w = await doCzasu(kursCHF().then(v => ceny.cenaDla(gdzie, co, v, st, moje(co))), 8000).catch(() => null);
    if (my !== nr.p || !zyje()) return;
    szuka.p = false;
    /* bez odpowiedzi o stacjach ostatnia prawdziwa cena jest lepsza niż średnia kraju */
    cena = w && !(w.bezStacji && zapas) ? w : zapas;
    await naPole();
    gotowe();
  };
  /* kilometry z mapy; ze stałego startu do znanego celu zostają te z ostatniego razu (z Twoją poprawką), o ile to ta sama trasa,
     a nie przejazd rozpoczęty gdzie indziej */
  const szukajKm = async () => {
    const my = ++nr.km;
    zMapy = 0;
    $("#ke").textContent = "";
    if (!cel) return;
    if (!reczne.km) { szuka.km = true; fk.value = ""; fk.placeholder = _("Liczę…"); policz(); }
    const st = gdzieStart(), zDomu = st && toSamo(st, dom()), zn = cel.zn || [];
    if (!st) return;
    const v = await doCzasu(ceny.trasa(st, cel), 8000).catch(() => 0);
    if (my !== nr.km || !zyje()) return;
    szuka.km = false;
    fk.placeholder = "";
    zMapy = v;
    const km = (zDomu && (v ? zn.find(x => x.at > odKiedy() && Math.abs(x.km - v) <= v / 4) : zn[0]) || {}).km || v;
    if (km && !reczne.km) fk.value = inp(km);
    if (!km && !reczne.km) $("#ke").textContent = _("Nie udało się policzyć trasy, wpisz kilometry");
    policz();
    gotowe();
  };
  /* spalanie z ostatniego przejazdu do tego samego celu, inaczej ostatnie w ogóle */
  const ustalSpalanie = () => {
    if (reczne.l) return;
    const w = doZapisu(cw.value.trim()).toLowerCase(), x = w && S.trips.flatMap(y => y.costs.filter(jazda)).sort(nowsze).find(y => (cel && y.fu.c ? kmMiedzy(y.fu.c, cel) < 1.5 : y.w.toLowerCase() === w));
    fl.value = inp(x ? x.fu.l : op ? op.fu.l : S.fuel.l);
    $("#fls").textContent = x ? _("Spalanie z ostatniego przejazdu do tego celu") : fl.value ? _("Ostatnie spalanie") : "";
  };
  const przerwijKm = () => { nr.km++; szuka.km = false; fk.placeholder = ""; $("#ke").textContent = ""; },
    przerwijCene = () => { nr.p++; nr.pole++; szuka.p = false; };

  const zmiana = () => { znacz(); press($("#pj"), sel.has("me")); sum(); },
    k = kwoty(t, c, () => sum(), true),
    pq = wybor("cq", g, sel, { bezeMnie: true, zmiana }),
    pb = wybor("cb", g, by, { jeden: true, zmiana: () => sum() }),
    znacz = skladyKlik(sk, g, sel, zmiana);
  ca.oninput = () => { reczne.a = !!ca.value.trim(); sum(); };
  ca.onblur = () => { if (!reczne.a) policz(); };
  fk.oninput = () => { przerwijKm(); reczne.km = !!fk.value.trim(); policz(); gotowe(); };
  fl.oninput = () => { reczne.l = !!fl.value.trim(); $("#fls").textContent = ""; policz(); };
  fl.onblur = () => { if (!reczne.l) { ustalSpalanie(); policz(); } };
  fp.oninput = () => { przerwijCene(); reczne.p = !!fp.value.trim(); if (reczne.p) cena = null; policz(); gotowe(); };
  /* puste pole ceny po wyjściu: wróć do ceny automatycznej */
  fp.onblur = () => { if (!reczne.p && !fp.value.trim() && !szuka.p) { cena = zapas; if (cel && rodzaj && !c) szukajCeny(); else naPole(); } };
  cc.onchange = () => {
    reczne.cu = true;
    k.kursOd();
    if (!reczne.p && !szuka.p && cena && cena.typ !== "zapis") naPole();
    else policz();
  };
  $("#cr").addEventListener("input", () => (reczne.fr = true));
  $("#ft").onclick = e => { rt = !rt; press(e.currentTarget, rt); policz(); };
  $("#kz").onclick = () => { fk.value = inp(zMapy); reczne.km = false; policz(); };
  $("#rp").onclick = e => { const b = e.target.closest("[data-y]"); if (b) { rodzaj = b.dataset.y; ceny.zapamietaj({ rodzaj }); if (cel) szukajCeny(); sum(); if (!(num(fl.value) > 0)) fl.focus(); } };
  $("#fb").onclick = e => { szczegoly = !szczegoly; e.currentTarget.setAttribute("aria-expanded", szczegoly); sum(); if (szczegoly) { fp.focus(); fp.select(); } };
  $("#oc").onclick = () => { reczne.p = reczne.cu = false; szukajCeny(); };
  let znane = "";
  $("#fc").onclick = () => {
    znane = JSON.stringify(moje(rodzaj));
    mapaPaliw({ cel, dom: gdzieStart() || dom(), l100: num(fl.value), uzyj: (p, cu, s, km) => { if (km && !reczne.km) { przerwijKm(); reczne.km = true; fk.value = inp(km); } przerwijCene(); reczne.p = reczne.cu = true; cena = { typ: "lista", skad: s }; k.waluta(cu); fp.value = inp(p); policz(); gotowe(); } });
  };
  /* na mapie albo liście zmieniono paliwo lub dopisano cenę z pylonu */
  const poMapie = e => {
    if (!zyje()) return document.removeEventListener("close", poMapie, true);
    if (e.target === dlg) return;
    const r = ceny.pamiec().rodzaj, inne = r !== rodzaj || (znane && znane !== JSON.stringify(moje(r)));
    rodzaj = r;
    znane = "";
    if (inne && !c) szukajCeny();
    sum();
  };
  document.addEventListener("close", poMapie, true);
  $("#pb").onclick = () => { $("#pz").hidden = true; $("#pw").hidden = false; };
  $("#pj").onclick = () => { if (!sel.delete("me")) sel.add("me"); zmiana(); };
  /* każda zmiana w trakcie czekania odwołuje „Dodaj” */
  dlg.firstChild.addEventListener("input", () => { if (czeka) czekaj(false); }, true);
  dlg.firstChild.addEventListener("click", e => { if (czeka && !dodaj.contains(e.target)) czekaj(false); }, true);

  const naCel = (m, zn) => {
    cw.value = m.n;
    cel = { n: m.n, lat: +m.lat.toFixed(4), lng: +m.lng.toFixed(4), kraj: m.kraj, zn };
    /* przy edycji start pokazuje się dopiero z nowym celem */
    if (c && !skadJ) { skadJ = dom(); $("#dom").hidden = false; start.pokaz(); }
    ustalSpalanie();
    szukajKm();
    szukajCeny();
    sum();
    $("#ft").focus({ preventScroll: true });
  };
  const stopCel = podpowiadaj(cw, $("#cp"), { blisko: () => gdzieStart() || dom(), wybrano: m => naCel(m) });
  $("#cwx").onclick = () => { cw.value = ""; cw.dispatchEvent(new Event("input", { bubbles: true })); $("#ct button")?.focus({ preventScroll: true }); };
  cw.addEventListener("input", () => {
    /* inna nazwa niż wybrany cel: kilometry i cena tamtego celu już nie pasują; przy edycji zapisane wartości zostają */
    const byl = cel;
    if (cel && !cw.value.toLowerCase().includes(cel.n.toLowerCase())) {
      const nowy = !c || cel.lat !== fu.c?.lat || cel.lng !== fu.c?.lng;
      cel = null;
      zMapy = 0;
      if (nowy) {
        przerwijKm();
        przerwijCene();
        if (!reczne.km) fk.value = "";
        if (!reczne.p) { cena = zapas; naPole(); }
      }
    }
    ustalSpalanie();
    byl === cel ? sum() : policz();
  });
  const kafelki = () => {
    const ile = wiecej || tr.length < 10 ? tr.length : 8;
    $("#ct").innerHTML = tr.slice(0, ile).map((x, i) => drogowskaz(`data-r="${i}"`, wn(x.w), x.nowy ? x.c.k : lb(r2(x.km), 2) + " km")).join("");
    $("#cwi").hidden = ile === tr.length;
  };
  kafelki();
  $("#cwi").onclick = () => { wiecej = true; kafelki(); $("#ct").children[8].focus({ preventScroll: true }); };
  $("#ct").onclick = e => {
    const b = e.target.closest("[data-r]"), x = b && tr[b.dataset.r];
    if (!x) return;
    stopCel();
    przerwijKm();
    przerwijCene();
    zMapy = 0;
    if (!x.nowy) { rt = x.r; press($("#ft"), rt); }
    if (!reczne.p) { cena = zapas; naPole(); }
    if (x.c) return naCel({ n: wn(x.w), lat: x.c.lat, lng: x.c.lng, kraj: x.c.k }, x.zn);
    /* stara trasa bez miejsca na mapie: kilometry z ostatniego razu */
    cel = null;
    cw.value = wn(x.w);
    if (!reczne.km) fk.value = inp(x.zn[0].km);
    ustalSpalanie();
    policz();
    $("#ft").focus({ preventScroll: true });
  };
  /* nowy start: policz to, co od niego zależy */
  const naStart = m => { nrS++; skadJ = m; start.pokaz(); if (cel) { szukajKm(); szukajCeny(); } },
    poloz = async jawnie => {
      const my = ++nrS;
      let m, blad = "";
      skadJ = null;
      start?.pokaz();
      if (cel) { szukajKm(); szukajCeny(); }
      try { const p = await doCzasu(ceny.tutaj(), 8000); m = kmMiedzy(p, dom()) < 1.5 ? dom() : zGps(p); } catch (e) { m = dom(); blad = e.message === "czas" ? _("Nie udało się ustalić położenia") : e.message; }
      if (my !== nrS || !zyje()) return;
      naStart(m);
      if (jawnie) start.blad.textContent = blad;
    };
  let start = null;
  start = startem({
    dom, teraz: gdzieStart, wybrano: naStart, tutaj: () => poloz(true),
    ustaw(n) {
      const x = T(t.id);
      if (!x || !skadJ) return;
      skadJ = x.dom = { n, lat: +skadJ.lat.toFixed(4), lng: +skadJ.lng.toFixed(4) };
      ceny.zapamietaj({ start: { ...ceny.pamiec().start, [t.id]: Date.now() } });
      save();
    }
  });
  if (!c) ustalSpalanie();
  sum();
  if (!c) { kursCHF(); k.pobierz(); poloz(); }
}

function payForm(t, x) {
  okno({
    title: `<span class="kto">${tarcza(x.from)}<span>${esc(nm(x.from))}</span>${IK.strzalka}${tarcza(x.to)}<span>${esc(nm(x.to))}</span></span>`,
    body: `${t.m ? `<p class="za">${_("Za {m}", { m: miesM(t.m) })}</p>` : ""}<div class="ekran"><div class="ln"><input id="pa" inputmode="decimal" aria-label="${_("Ile oddane ({cu})", { cu: t.cur })}" value="${inp(x.v / 100)}"><span class="wal" aria-hidden="true">${t.cur}</span></div></div>`,
    foot: `<button class="btn pri">${_("Oddane")}</button>`,
    submit: () => {
      const a = r2(num($("#pa").value));
      if (!(a > 0)) return _("Wpisz kwotę");
      if (Math.round(a * 100) > x.v) return _("To więcej niż {a}", { a: fmt(x.v, t.cur) });
      T(t.id).settle.push({ id: uid(), from: x.from, to: x.to, a, at: Date.now(), ...(t.m ? { m: t.m } : {}) });
      save();
    }
  });
  const i = $("#pa");
  i.oninput = () => dopasuj(i);
  dopasuj(i);
}

function backupForm() {
  /* odrzucony kod można wpisać od nowa */
  const zly = cloud.state === "bad", on = !zly && cloud.code();
  okno({
    title: _("Ustawienia"),
    body: `<h3 class="nagl pierw">${IK.dane}<span>${_("Kopia danych")}</span></h3>${on
      ? `<div class="f"><label for="kd">${_("Kod do bazy")}</label><div class="ln"><input class="in" id="kd" type="password" readonly value="${esc(on)}"><button type="button" class="btn" id="ks">${_("Pokaż")}</button></div></div><span class="st" id="st" role="status"></span><div id="vs"><button type="button" class="lk" id="vb">${_("Starsze wersje")}</button></div>`
      : `<div class="f"><label for="kd">${_("Twój kod do bazy (min. 8 znaków)")}</label><div class="ln"><input class="in" id="kd" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><button type="button" class="btn pri" id="kl">${_("Połącz")}</button></div>${zly ? `<span class="st" id="st" role="status"></span>` : ""}</div>`}<div class="acts plik"><button type="button" class="btn" id="im">${_("Wczytaj plik")}</button><button class="btn">${_("Zapisz plik")}</button></div><input type="file" id="fi" accept=".json,application/json" hidden><section id="mt"></section>
    <section class="dzial"><h3 class="nagl">${IK.jezyk}<span>${_("Język")}</span></h3><div class="segm" id="jz" role="group" aria-label="${_("Język")}">${Object.entries(JEZYKI).map(([k, n]) => `<button type="button" lang="${k}" data-j="${k}" aria-pressed="${k === J}">${n}</button>`).join("")}</div></section>`,
    submit: () => {
      const el = document.activeElement;
      if (el && el.id === "kd" && !on) { $("#kl").click(); return null; }
      zapisz(new Blob([JSON.stringify(data())], { type: "application/json" }), `paliwo-${today()}.json`);
    }
  });
  status();
  czescMt();
  const bring = (d, msg, whole) => {
    const old = JSON.stringify(S);
    d.ppl.forEach(p => { if (!S.ppl.some(x => x.id === p.id)) S.ppl.push(p); });
    mt.zapomnij(); /* braki w starszej kopii to nie skasowania */
    S.trips = whole ? d.trips : [...S.trips.filter(t => !d.trips.some(x => x.id === t.id)), ...d.trips];
    dlg.close();
    save();
    toast(msg, _("Cofnij"), () => { mt.zapomnij(); S = JSON.parse(old); save(); });
  };
  if (on) {
    $("#ks").onclick = () => { const k = $("#kd"), h = k.type === "password"; k.type = h ? "text" : "password"; $("#ks").textContent = h ? _("Ukryj") : _("Pokaż"); };
    $("#vb").onclick = async () => {
      const box = $("#vs");
      try {
        const v = await cloud.versions();
        if (!box.isConnected) return;
        box.innerHTML = `<div class="lb">${_("Starsze wersje")}</div>` + (v.length ? `<div class="panel">` + v.map(x => `<div class="para"><div class="row"><span class="m">${esc(new Date(x.at).toLocaleString(LOC, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}<small>${_("Wyjazdy: {a}, wydatki: {b}", { a: +x.wyjazdy, b: +x.wydatki })}</small></span></div><button type="button" class="btn maly" data-v="${+x.rev}">${_("Przywróć")}</button></div>`).join("") + `</div>` : `<div class="sum">${_("Jeszcze żadnych")}</div>`);
        box.querySelectorAll("[data-v]").forEach(b => (b.onclick = async () => {
          try { bring(await cloud.version(+b.dataset.v), _("Przywrócono"), true); } catch (e) { $("#er").textContent = _(e.message); }
        }));
      } catch (e) { if (box.isConnected) $("#er").textContent = e.message; }
    };
  } else {
    let neu = "";
    const kl = $("#kl"), kd = $("#kd");
    kd.addEventListener("input", () => { neu = ""; kl.textContent = _("Połącz"); });
    kl.onclick = async () => {
      const kod = kd.value.trim();
      if (kod.length < 8) return void ($("#er").textContent = _("Kod musi mieć co najmniej 8 znaków"));
      kl.disabled = true;
      $("#er").textContent = "";
      try {
        await cloud.login(kod, neu === kod);
        dlg.close();
        cloud.sync();
        toast(cloud.state === "ok" ? _("Połączono z bazą") : _("Połączono, zapis czeka"));
      } catch (e) {
        if (!kl.isConnected) return;
        if (e.kod === "zly_kod") { neu = kod; $("#er").textContent = _("Nie ma takiego kodu. Utworzyć nowy?"); kl.textContent = _("Utwórz"); }
        else $("#er").textContent = e.message;
        kl.disabled = false;
      }
    };
  }
  $("#jz").onclick = async e => {
    const b = e.target.closest("[data-j]");
    if (!b || b.dataset.j === J || $("#jz").inert) return;
    /* bez zapisu w telefonie przeładowanie zgubiłoby dane */
    if (!trwale && !utrwal()) return void ($("#er").textContent = _("Nie udało się zapisać danych w telefonie"));
    $("#jz").inert = true;
    [...$("#jz").children].forEach(x => press(x, x === b));
    await doCzasu(Promise.all([cloud.sync(), mt.sync()]), 4000).catch(() => {});
    utrwal();
    history.replaceState(null, "", location.pathname);
    ustawJezyk(b.dataset.j);
  };
  $("#im").onclick = () => $("#fi").click();
  $("#fi").onchange = async e => {
    try { const d = readBackup(await e.target.files[0].text()); bring(d, _("Wczytano wyjazdy: {n}", { n: d.trips.length })); }
    catch { $("#er").textContent = _("To nie jest kopia z tej aplikacji"); }
  };
}

const zamknijOkna = () => [...document.querySelectorAll("dialog[open]")].reverse().forEach(d => d.close());
addEventListener("hashchange", () => { zamknijOkna(); przejdz(); });
/* druga otwarta karta: nie nadpisuj jej zmian */
addEventListener("storage", e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); zamknijOkna(); render(); } });
mt.init(appMt);
/* powrót z Google czyści adres od razu, zanim render() szuka w nim wyjazdu; reszta w tle */
const wrocil = mt.powrot();
render();
wrocil.then(x => x && komunikat(_("Połączono z Mountained")), e => komunikat(e.message));
cloud.init({
  get: data,
  put: d => {
    /* usunięte albo odłączone na innym telefonie nie może tu wrócić z Mountained */
    S.trips.forEach(t => { if (t.mt && !d.trips.some(x => x.mt === t.mt)) mt.ukryj(t.mt); });
    S.ppl = d.ppl;
    S.trips = d.trips;
    utrwal();
    render();
    mt.soon();
  },
  busyUI: () => dlg.open && !dlg.querySelector("#kd"),
  onState: status
});
dlg.addEventListener("close", () => { if (!dlg.open) nowi = []; cloud.soon(); mt.soon(); });
/* nowa wersja przejęła stronę: jedno odświeżenie, ale nie w trakcie pisania i nie zanim zniknie „Cofnij” */
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  let byl = !!sw.controller, czeka = false, raz = false;
  const odswiez = () => { if (czeka && !raz && wolne()) { raz = true; location.reload(); } };
  gdyWolne(odswiez);
  sw.addEventListener("controllerchange", () => { if (byl) { czeka = true; odswiez(); } byl = true; });
  sw.register("sw.js").catch(() => {});
}
