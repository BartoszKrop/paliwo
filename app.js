import { CUR, num, r2, balances, baseCents, transfers, fuelCost, withEach, readBackup, shares } from "./calc.js";
import * as cloud from "./cloud.js";
import { KAT, znak, IK } from "./znaki.js";
import { paragon, tekst } from "./paragon.js";
import { $, esc, uid, today, fmt, inp, sign, cls, date, spokoj, press, isOn, osoby, nm, tarcza, tarczaN, toast, wolne, gdyWolne, dlg, okno, zFokusem, kwota, dopasuj, przewin } from "./ui.js";

const app = $("#app"), KEY = "paliwo.v1";

/* ---------- dane (najpierw w tym telefonie) ---------- */
let S = { app: "paliwo", ppl: [], trips: [], fuel: {}, rates: {} };
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); }
catch { try { localStorage.setItem(KEY + ".uszkodzone", localStorage.getItem(KEY)); } catch {} }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast("Nie udało się zapisać danych w telefonie"); }
  render();
  cloud.soon();
}
const data = () => JSON.parse(JSON.stringify({ app: "paliwo", ppl: S.ppl, trips: S.trips }));
osoby(() => S.ppl);
const trip = () => S.trips.find(t => "#" + t.id === location.hash),
  /* bez kursu suma jest niepełna, więc wyjazd nie jest jeszcze rozliczony */
  koniec = b => b.total > 0 && !b.missing && Object.values(b.bal).every(v => !v),
  dzien = d => (d === today() ? "Dziś" : date(d, { day: "numeric", month: "long", ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }) }));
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
    const t = trip(), was = [...app.querySelectorAll("details[open]")].map(d => d.id);
    document.title = t ? t.name + ", Paliwo" : "Paliwo";
    t ? tripView(t) : home();
    was.forEach(i => { const d = i && document.getElementById(i); if (d) d.open = true; });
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

function home() {
  widok = {};
  pasek("#E6EAEB");
  const each = Object.entries(withEach(S.trips)),
    ts = S.trips.map(t => { const b = balances(t); return { t, b, done: koniec(b) }; }).sort((x, y) => x.done - y.done || y.t.at - x.t.at);
  app.className = "start";
  app.innerHTML = `<header class="marka"><h1>Paliwo</h1><button class="ib" id="bk" aria-label="Kopia danych">${IK.dane}</button></header>
  <div class="slupki">${ts.map(({ t, b, done }) => done
    ? `<button class="tablica koniec" data-t="${esc(t.id)}"><span class="nazwa">${esc(t.name)}</span><span class="stan">Rozliczone</span></button>`
    : `<button class="tablica" data-t="${esc(t.id)}"><span class="lewo"><span class="nazwa">${esc(t.name)}</span><span class="tarcze" role="img" aria-label="${esc(t.ppl.filter(p => p !== "me").map(nm).join(", "))}">${t.ppl.filter(p => p !== "me").map(tarcza).join("")}</span></span>${b.total || t.settle.length ? `<span class="prawo">${b.bal.me ? `<b>${fmt(Math.abs(b.bal.me), t.cur)}</b><span>${b.bal.me > 0 ? "dostajesz" : "oddajesz"}</span>` : `<span>jesteś na zero</span>`}</span>` : ""}</button>`).join("")
    || `<button class="tablica dokad" id="nt"><span class="nazwa">Dokąd jedziesz?</span>${IK.strzalka}</button>`}</div>
  ${S.trips.length > 1 && each.length ? `<section class="panel"><h2>Z każdym</h2>${each.map(([p, o]) => `<button class="row" data-o="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}</span><span class="v">${Object.entries(o).map(([cu, v]) => `<span class="${cls(v)}">${sign(v, cu)}</span>`).join("")}</span></button>`).join("")}</section>` : ""}
  <button class="lk st" id="st"></button>
  ${ts.length ? `<div class="bar"><button class="btn pri" id="nt">Nowy wyjazd</button></div>` : ""}`;
  app.querySelectorAll("[data-t]").forEach(b => (b.onclick = () => { inApp = true; location.hash = b.dataset.t; }));
  app.querySelectorAll("[data-o]").forEach(b => (b.onclick = () => everyForm(b.dataset.o)));
  $("#nt").onclick = () => tripForm();
  $("#bk").onclick = $("#st").onclick = backupForm;
  status();
}
function status() {
  const el = $("#st"), s = cloud.state;
  if (!el) return;
  el.textContent = { off: "Włącz zapis w bazie", wait: "Czeka na zapis w bazie", ok: "Zapisane w bazie", bad: "Baza nie przyjmuje kodu" }[s];
  el.className = "lk st " + s;
}

const kto = (t, c) => {
  const who = c.sh ? Object.keys(c.sh) : c.sp;
  return (c.by === "me" ? "Płacisz" : "Płaci " + nm(c.by)) + (c.sh ? ", nierówny podział" : who.length === t.ppl.length ? " za wszystkich" : ", dzielą: " + who.map(nm).join(", "));
};
/* przelew: z Tobą imię, między innymi dwie tarcze */
const przelew = (t, x, i) => {
  const o = x.from === "me" ? x.to : x.from, m = x.to === "me" ? 1 : x.from === "me" ? -1 : 0;
  return `<div class="para"><button class="row" data-o="${esc(o)}">${m ? tarcza(o) + `<span class="m">${esc(nm(o))}</span>` : `<span class="m kier"><span class="sr">${esc(nm(x.from))} oddaje: ${esc(nm(x.to))}</span>${tarcza(x.from)}${IK.strzalka}${tarcza(x.to)}</span>`}<span class="v ${cls(m)}">${fmt(x.v, t.cur)}</span></button><button class="btn maly" data-pay="${i}" aria-label="Oddane: ${esc(nm(x.from))}, ${esc(nm(x.to))}">Oddane</button></div>`;
};

function tripView(t) {
  const b = balances(t), { bal, paid, owe, total, missing } = b,
    xs = transfers(bal), mine = xs.filter(x => x.from === "me" || x.to === "me"), rest = xs.filter(x => !mine.includes(x)),
    my = bal.me, done = koniec(b), ile = my ? fmt(Math.abs(my), t.cur) : "", bylo = widok,
    /* skos rysuje się tylko wtedy, gdy właśnie oddano ostatni dług */
    nowy = done && bylo.id === t.id && !bylo.done && t.settle.length > bylo.settle;
  widok = { id: t.id, kwota: ile, done, settle: t.settle.length };
  pasek(done ? "#FFFFFF" : "#0A4DA6");
  let day = "";
  const costs = [...t.costs].sort((a, b) => (a.dt === b.dt ? b.at - a.at : a.dt < b.dt ? 1 : -1)).map(c => {
    const v = baseCents(t, c), h = c.dt === day ? "" : slupek(c.dt);
    day = c.dt;
    return `${h}<button class="postoj" data-c="${esc(c.id)}"><span class="znak">${znak(c.w)}</span><span class="m"><b>${esc(c.w)}</b><small>${esc(kto(t, c))}</small></span><span class="v">${fmt(Math.round(c.a * 100), c.cu)}${c.cu !== t.cur ? `<small${v == null ? ` class="minus"` : ""}>${v == null ? "brak kursu" : fmt(v, t.cur)}</small>` : ""}</span></button>`;
  }).join("");
  app.className = "wyjazd";
  app.innerHTML = `<header class="szyld${done ? " koniec" : ""}${nowy ? " nowy" : ""}"><div class="pas"><button class="ib" id="bk" aria-label="Wszystkie wyjazdy">${IK.wstecz}</button>${total ? `<button class="ib" id="sd" aria-label="Wyślij rozliczenie">${IK.wyslij}</button>` : ""}<button class="ib" id="ed" aria-label="Edytuj wyjazd">${IK.edytuj}</button></div>
    <h1>${esc(t.name)}</h1>
    <div class="ekipa">${t.ppl.map(p => `<button data-o="${esc(p)}" aria-label="Rozliczenie: ${esc(nm(p))}">${tarcza(p)}</button>`).join("")}</div>
    ${total || t.settle.length ? (my ? `<p>${my > 0 ? "Dostajesz" : "Oddajesz"}</p>${kwota("ile", ile)}` : `<p class="zero">${xs.length || missing ? "Jesteś na zero" : "Wszyscy rozliczeni"}</p>`) : ""}</header>
  ${total || t.settle.length ? `<section class="dlugi">
    ${mine.map(x => przelew(t, x, xs.indexOf(x))).join("")}
    ${rest.length ? `<h3>Między innymi osobami</h3>${rest.map(x => przelew(t, x, xs.indexOf(x))).join("")}` : ""}
    <details id="d1"><summary>Bilans osób</summary>${t.ppl.map(p => `<button class="row" data-o="${esc(p)}">${tarcza(p)}<span class="m">${esc(nm(p))}<small>Zapłacone ${fmt(paid[p], t.cur)}, udział ${fmt(owe[p], t.cur)}</small></span><span class="v ${cls(bal[p])}">${sign(bal[p], t.cur)}</span></button>`).join("")}</details>
    ${t.settle.length ? `<details id="d2"><summary>Oddane (${t.settle.length})</summary>${[...t.settle].reverse().map(s => `<div class="para"><div class="row"><span class="m kier"><span class="sr">${esc(nm(s.from))}, ${esc(nm(s.to))}</span>${tarcza(s.from)}${IK.strzalka}${tarcza(s.to)}<small>${new Date(s.at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}</small></span><span class="v">${fmt(Math.round(s.a * 100), t.cur)}</span></div><button class="btn maly" data-un="${esc(s.id)}">Cofnij</button></div>`).join("")}</details>` : ""}
  </section>` : ""}
  <section class="trasa"><div class="hd"><h2>${t.costs.length ? "Wydatki" : "Brak wydatków"}</h2>${total ? `<b>${fmt(total, t.cur)}</b>` : ""}</div>${missing ? `<p class="uwaga">Bez kursu: ${missing}. Nie wliczone do sumy.</p>` : ""}<div class="droga">${costs || slupek(today())}</div></section>
  <div class="bar"><button class="btn pri" id="ad">Dodaj wydatek</button></div>`;
  if (ile && bylo.id === t.id && bylo.kwota && bylo.kwota !== ile) przewin($("#ile"), bylo.kwota);
  $("#bk").onclick = goHome;
  $("#ed").onclick = () => tripForm(t);
  $("#ad").onclick = () => costForm(t);
  if ($("#sd")) $("#sd").onclick = () => sendForm(t);
  app.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => costForm(t, t.costs.find(c => c.id === b.dataset.c))));
  app.querySelectorAll("[data-o]").forEach(b => (b.onclick = () => personForm(t, b.dataset.o)));
  app.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, xs[b.dataset.pay])));
  app.querySelectorAll("[data-un]").forEach(b => (b.onclick = () => { t.settle = t.settle.filter(s => s.id !== b.dataset.un); save(); }));
}
/* dzień: słupek kilometrowy z zieloną górą */
const slupek = d => `<h3 class="dzien"><span class="slupek" aria-hidden="true"><i>${esc(date(d, { month: "short" }).replace(".", ""))}</i><b>${+d.slice(8)}</b></span><span class="sr">${esc(date(d, { day: "numeric", month: "long" }))}, </span><span>${d === today() ? "dziś" : esc(date(d, { weekday: "long" }))}</span></h3>`;

/* ---------- okna ---------- */
const opts = (list, sel) => list.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${k}</option>`).join(""),
  kafel = (p, on) => `<button type="button" class="kaf" data-p="${esc(p)}" aria-pressed="${!!on}">${tarcza(p)}<span>${esc(nm(p))}</span></button>`,
  used = (t, p) => t.costs.some(c => c.by === p || (c.sh ? p in c.sh : c.sp.includes(p))) || t.settle.some(s => s.from === p || s.to === p);

/* rozliczenie jednej osoby w wyjeździe */
function personForm(t, p, back) {
  const s = shares(t, p), suma = s.items.reduce((a, i) => a + i.v, 0), jeden = s.xs.length === 1,
    stan = s.bal > 0 ? "Do dostania" : s.bal < 0 ? "Do oddania" : "Rozliczone";
  okno({
    back, title: `<span class="kto">${tarcza(p)}<span>${esc(nm(p))}</span></span>`,
    body: `<div class="wynik"><p>${stan}${back ? `, ${esc(t.name)}` : ""}</p>${s.bal ? `<b class="${p === "me" ? cls(s.bal) : ""}">${fmt(Math.abs(s.bal), t.cur)}</b>` : ""}</div>
    ${s.xs.length ? `<div class="panel">${s.xs.map((x, i) => {
      const od = x.from === p, o = od ? x.to : x.from, slowo = (od ? "dostaje" : "oddaje") + (o === "me" ? "sz" : "");
      return `<div class="para"><div class="row strona">${IK.strzalka.replace("<svg", `<svg class="${od ? "od" : "do"}"`)}${tarcza(o)}<span class="m"><span>${esc(nm(o))}</span><small>${slowo}</small></span>${jeden ? "" : `<span class="v">${fmt(x.v, t.cur)}</span>`}</div>${jeden ? "" : `<button type="button" class="btn maly" data-pay="${i}" aria-label="Oddane: ${esc(nm(x.from))}, ${esc(nm(x.to))}">Oddane</button>`}</div>`;
    }).join("")}</div>` : ""}
    <div class="panel"><h3>Udział w wydatkach</h3>${s.items.map(({ c, v }) => `<div class="row udzial"><span class="znak">${znak(c.w)}</span><span class="m">${esc(c.w)}<small>${esc(date(c.dt))}, całość ${fmt(Math.round(c.a * 100), c.cu)}</small></span><span class="v">${fmt(v, t.cur)}</span></div>`).join("")}
      <dl><div><dt>Udział razem</dt><dd>${fmt(suma, t.cur)}</dd></div><div><dt>Zapłacone</dt><dd>${fmt(s.paid, t.cur)}</dd></div>${s.given ? `<div><dt>${s.given > 0 ? "Oddane" : "Otrzymane"}</dt><dd>${fmt(Math.abs(s.given), t.cur)}</dd></div>` : ""}</dl></div>`,
    foot: `<button type="button" class="btn${jeden ? "" : " pri"}" id="os">Wyślij</button>${jeden ? `<button type="button" class="btn pri" data-pay="0">Oddane</button>` : ""}`
  });
  $("#os").onclick = () => sendForm(t, p);
  dlg.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, s.xs[b.dataset.pay])));
}

/* ta sama osoba we wszystkich wyjazdach */
function everyForm(p) {
  const ts = S.trips.filter(t => t.ppl.includes(p)).sort((a, b) => b.at - a.at).map(t => ({ t, o: (withEach([t])[p] || {})[t.cur] || 0 })).filter(x => x.o),
    all = Object.entries(withEach(S.trips)[p] || {});
  okno({
    title: `<span class="kto">${tarcza(p)}<span>${esc(nm(p))}</span></span>`,
    body: `${all.map(([cu, v]) => `<div class="wynik"><p>${v > 0 ? "Oddaje Tobie" : "Oddajesz"}</p><b class="${cls(v)}">${fmt(Math.abs(v), cu)}</b></div>`).join("")}
    <div class="panel">${ts.map(({ t, o }) => `<button type="button" class="row" data-w="${esc(t.id)}"><span class="m">${esc(t.name)}</span><span class="v ${cls(o)}">${sign(o, t.cur)}</span>${IK.strzalka}</button>`).join("")}</div>`
  });
  dlg.querySelectorAll("[data-w]").forEach(b => (b.onclick = () => personForm(S.trips.find(t => t.id === b.dataset.w), p, () => everyForm(p))));
}

/* paragon powstaje od razu, żeby „Wyślij obraz” działało prosto z kliknięcia */
function sendForm(t, kogo = "") {
  const ja = p => (p === "me" ? "ja" : nm(p)), gotowe = {};
  okno({
    title: "Wyślij rozliczenie",
    body: `<div class="kafle" id="so"><button type="button" class="kaf" data-p="" aria-pressed="${!kogo}"><span class="tarcza wszyscy" aria-hidden="true">${t.ppl.length}</span><span>Wszyscy</span></button>${t.ppl.filter(p => p !== "me").map(p => kafel(p, p === kogo)).join("")}</div><div class="podglad" id="pg"></div>`,
    foot: `<button type="button" class="btn" id="wt">Wyślij tekst</button><button type="button" class="btn pri" id="wo" disabled>Wyślij obraz</button>`
  });
  const pg = $("#pg"), wo = $("#wo"),
    osoba = () => kogo || undefined,
    blad = e => { if (e?.name !== "AbortError" && wo.isConnected) $("#er").textContent = "Nie udało się wysłać"; };
  const rysuj = async () => {
    const k = kogo;
    wo.disabled = !gotowe[k];
    try {
      if (!gotowe[k]) {
        const cv = await paragon(t, ja, osoba()),
          bl = await new Promise((ok, zle) => cv.toBlob(x => (x ? ok(x) : zle(new Error())), "image/png"));
        cv.setAttribute("role", "img");
        cv.setAttribute("aria-label", "Paragon: " + (k ? nm(k) : "wszyscy"));
        gotowe[k] = { cv, plik: new File([bl], `${t.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "paliwo"}.png`, { type: "image/png" }) };
      }
      if (k !== kogo || !pg.isConnected) return;
      pg.replaceChildren(gotowe[k].cv);
      wo.disabled = false;
    } catch { if (k === kogo && pg.isConnected) { pg.replaceChildren(); $("#er").textContent = "Nie udało się narysować paragonu"; } }
  };
  $("#so").onclick = e => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    kogo = b.dataset.p;
    [...$("#so").children].forEach(x => press(x, x === b));
    rysuj();
  };
  wo.onclick = () => {
    const f = gotowe[kogo].plik;
    if (navigator.canShare?.({ files: [f] })) return void navigator.share({ files: [f] }).then(() => dlg.close(), blad);
    zapisz(f, f.name);
    dlg.close();
    toast("Obraz zapisany");
  };
  $("#wt").onclick = async () => {
    const text = tekst(t, ja, osoba());
    try {
      if (navigator.share) { await navigator.share({ text }); dlg.close(); }
      else { await navigator.clipboard.writeText(text); dlg.close(); toast("Skopiowane"); }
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
  let ren = null;
  const names = (t ? t.ppl.filter(p => p !== "me") : []).map(p => ({ n: nm(p), id: p, lock: used(t, p) }));
  okno({
    title: t ? "Edytuj wyjazd" : "Nowy wyjazd",
    body: `<div class="f"><label for="tn">Nazwa</label><input class="in" id="tn" maxlength="60" value="${esc(t ? t.name : "")}" placeholder="np. Zillertal"></div>
    <div class="f"><label for="tp">Kto jedzie poza Tobą</label><div class="ln"><input class="in" id="tp" maxlength="24" placeholder="Imię" enterkeyhint="done"><button type="button" class="btn" id="ta">Dodaj</button></div><div class="chips" id="tl"></div><div class="chips" id="ts"></div></div>
    <div class="f"><label for="tc">Waluta rozliczenia</label><select class="in" id="tc" ${t && (t.costs.length || t.settle.length) ? "disabled" : ""}>${opts(CUR, t ? t.cur : "PLN")}</select></div>`,
    foot: `${t ? '<button type="button" class="btn bad" id="dl">Usuń</button>' : ""}<button class="btn pri">${t ? "Zapisz" : "Utwórz"}</button>`,
    submit: () => {
      if ($("#tp").value.trim() && !add()) return "Ta osoba już jest";
      if (!names.length) return "Dodaj chociaż jedną osobę";
      names.forEach(x => { if (x.id) S.ppl.find(p => p.id === x.id).n = x.n; });
      const ppl = ["me", ...names.map(x => x.id || person(x.n))], name = $("#tn").value.trim() || "Wyjazd";
      if (t) Object.assign(t, { name, ppl, cur: $("#tc").value });
      else {
        t = { id: uid(), name, cur: $("#tc").value, at: Date.now(), ppl, costs: [], settle: [] };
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
    $("#tl").innerHTML = names.map((x, i) => `<button type="button" class="chip jest" data-i="${i}" aria-label="${x.lock ? "Zmień imię" : "Usuń"}: ${esc(x.n)}">${tarczaN(x.n, miejsce(x, i))}<span>${esc(x.n)}</span>${x.lock ? IK.edytuj : IK.zamknij}</button>`).join("");
    const sug = S.ppl.filter(p => !names.some(x => x.id === p.id || x.n.toLowerCase() === p.n.toLowerCase())).slice(-8);
    $("#ts").innerHTML = sug.map(p => `<button type="button" class="chip" data-s="${esc(p.id)}" aria-label="Dodaj: ${esc(p.n)}">${tarcza(p.id)}<span>${esc(p.n)}</span></button>`).join("");
    $("#tl").querySelectorAll("[data-i]").forEach(b => (b.onclick = () => {
      const x = names[b.dataset.i];
      if (x.lock) { ren = x; $("#tp").value = x.n; $("#ta").textContent = "Zmień"; $("#tp").focus(); return; }
      if (ren === x) ren = null;
      names.splice(b.dataset.i, 1);
      $("#er").textContent = "";
      draw();
    }));
    $("#ts").querySelectorAll("[data-s]").forEach(b => (b.onclick = () => { names.push({ n: nm(b.dataset.s), id: b.dataset.s }); draw(); }));
  };
  const add = () => {
    const n = $("#tp").value.trim();
    if (!n || n.toLowerCase() === "ty" || names.some(x => x !== ren && x.n.toLowerCase() === n.toLowerCase()) || (ren && S.ppl.some(p => p.id !== ren.id && p.n.toLowerCase() === n.toLowerCase()))) {
      if (n) $("#er").textContent = "Ta osoba już jest";
      return false;
    }
    if (ren) { ren.n = n; ren = null; $("#ta").textContent = "Dodaj"; }
    else names.push({ n });
    $("#tp").value = "";
    $("#er").textContent = "";
    draw();
    return true;
  };
  $("#ta").onclick = () => { add(); $("#tp").focus(); };
  $("#tp").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add(); } };
  draw();
  if (t) $("#dl").onclick = e => {
    const b = e.currentTarget;
    if (!b.classList.contains("arm")) { b.classList.add("arm"); b.textContent = "Na pewno?"; return; }
    dlg.close();
    const i = S.trips.indexOf(t);
    S.trips.splice(i, 1);
    save();
    goHome();
    toast("Wyjazd usunięty", "Cofnij", () => { S.trips.splice(i, 0, t); save(); });
  };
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

function costForm(t, c) {
  const last = [...t.costs].sort((a, b) => b.at - a.at)[0],
    cu0 = c ? c.cu : last ? last.cu : t.cur, fu = (c && c.fu) || null,
    sp0 = c ? (c.sh ? Object.keys(c.sh) : c.sp) : t.ppl;
  let am = !!(c && c.sh), by = c ? c.by : "me", fuel = !!fu, man = !!(c && c.fm), old = false, seq = 0, rt = false;
  okno({
    title: c ? "Edytuj wydatek" : "Nowy wydatek",
    body: `<div class="ekran"><div class="ln"><input id="ca" inputmode="decimal" placeholder="0" aria-label="Kwota" value="${c ? inp(c.a) : ""}"><select id="cc" aria-label="Waluta">${opts(CUR, cu0)}</select></div><div class="pod" id="cv"></div></div>
    <div class="f" id="fr"><label for="cr">Kurs</label><input class="in" id="cr" inputmode="decimal" value="${c && c.fr ? inp(c.fr) : ""}"></div>
    <div class="znaki" id="cs">${KAT.map(k => `<button type="button" class="zn" data-k="${esc(k.n)}" aria-pressed="false"><span class="znak">${znak(k.n)}</span><span>${esc(k.n)}</span></button>`).join("")}</div>
    <div class="f"><label for="cw">Nazwa</label><input class="in" id="cw" maxlength="60" value="${c ? esc(c.w) : "Paliwo"}"></div>
    <div id="fw"><button type="button" class="lk" id="fb">Policz z trasy</button><div class="fuel" id="ff"><div class="trzy"><div><label for="fk">Kilometry</label><input class="in" id="fk" inputmode="decimal" value="${fu ? inp(fu.km) : ""}"></div><div><label for="fl">l/100 km</label><input class="in" id="fl" inputmode="decimal" value="${inp(fu ? fu.l : S.fuel.l)}"></div><div><label for="fp">Cena litra</label><input class="in" id="fp" inputmode="decimal" value="${fu ? inp(fu.p) : ""}"></div></div><button type="button" class="przel" id="ft" aria-pressed="false"><span>Tam i z powrotem</span><i></i></button><div class="sum" id="fs"></div></div></div>
    <div class="f"><div class="lb" id="lb1">Kto zapłacił</div><div class="kafle" id="cb" role="group" aria-labelledby="lb1">${t.ppl.map(p => kafel(p, p === by)).join("")}</div></div>
    <div class="f"><div class="spl"><div class="lb" id="lb2">Na kogo</div><button type="button" class="lk" id="cm"></button></div><div class="kafle wiele" id="cq" role="group" aria-labelledby="lb2">${t.ppl.map(p => kafel(p, sp0.includes(p))).join("")}</div>
      <div id="cz">${t.ppl.map(p => `<div class="am">${tarcza(p)}<span>${esc(nm(p))}</span><input class="in" data-a="${esc(p)}" inputmode="decimal" placeholder="0" aria-label="Kwota: ${esc(nm(p))}" value="${c && c.sh && c.sh[p] ? inp(c.sh[p]) : ""}"></div>`).join("")}</div><div class="sum" id="su"></div></div>
    <div class="f data"><label for="cd" class="lb">Data</label><button type="button" class="btn" id="db">${esc(dzien(c ? c.dt : today()))}</button><input class="in" type="date" id="cd" max="${today()}" value="${c ? c.dt : today()}" hidden></div>`,
    foot: `${c ? '<button type="button" class="btn bad" id="dl">Usuń</button>' : ""}<button class="btn pri">${c ? "Zapisz" : "Dodaj"}</button>`,
    submit: () => {
      const a = r2(num($("#ca").value)), cu = $("#cc").value, fr = num($("#cr").value), dt = $("#cd").value;
      if (!(a > 0)) return "Wpisz kwotę";
      if (cu !== t.cur && !(fr > 0)) return `Wpisz kurs: ile ${t.cur} za 1 ${cu}`;
      if (!dt) return "Wybierz datę";
      const o = { id: c ? c.id : uid(), w: $("#cw").value.trim() || "Wydatek", a, cu, dt, by, at: c ? c.at : Date.now() };
      if (cu !== t.cur) { o.fr = fr; if (man) o.fm = 1; }
      if (am) {
        const sh = {};
        for (const i of dlg.querySelectorAll("[data-a]")) {
          if (!i.value.trim()) continue;
          const v = r2(num(i.value));
          if (Number.isNaN(v)) return "Popraw kwoty osób";
          if (v > 0) sh[i.dataset.a] = v;
        }
        if (Math.round((Object.values(sh).reduce((x, y) => x + y, 0) - a) * 100)) return "Kwoty osób nie sumują się do całości";
        o.sh = sh;
      } else {
        o.sp = picked();
        if (!o.sp.length) return "Zaznacz, na kogo dzielimy";
      }
    const [km, l, p] = trasa();
    if (fuel && isFuel() && km > 0 && l > 0 && p > 0) { o.fu = { km, l, p }; S.fuel = { l }; }
    if (c) t.costs[t.costs.indexOf(c)] = o;
    else t.costs.push(o);
    save();
  }});
  const picked = () => [...$("#cq").children].filter(isOn).map(b => b.dataset.p),
    isFuel = () => /paliw|tankow|benzyn|diesel/i.test($("#cw").value),
    ca = $("#ca"),
    /* „tam i z powrotem” podwaja kilometry; zapisują się już podwojone */
    trasa = () => { const [km, l, p] = ["#fk", "#fl", "#fp"].map(x => num($(x).value)); return [km * (rt ? 2 : 1), l, p]; };
  const sum = () => {
    const a = num(ca.value), cu = $("#cc").value, n = picked().length;
    let s = "";
    if (am) {
      const x = [...dlg.querySelectorAll("[data-a]")].reduce((q, i) => q + (num(i.value) || 0), 0), d = Math.round(((a || 0) - x) * 100);
      s = !(a > 0) ? "" : d > 0 ? "Brakuje " + fmt(d, cu) : d < 0 ? "Za dużo o " + fmt(-d, cu) : "Zgadza się";
    } else if (a > 0 && n > 1) s = "po " + fmt(Math.round((a / n) * 100), cu);
    $("#su").textContent = s;
    const fr = num($("#cr").value);
    $("#cv").textContent = cu !== t.cur && a > 0 && fr > 0 ? "= " + fmt(Math.round(a * fr * 100), t.cur) + (old ? ", ostatni znany kurs" : "") : "";
    dopasuj(ca);
  };
  const ui = () => {
    $("#fr").hidden = $("#cc").value === t.cur;
    $("#fr label").textContent = `Kurs: 1 ${$("#cc").value} w ${t.cur}`;
    $("#fw").hidden = !isFuel();
    $("#ff").hidden = !fuel;
    $("#fb").hidden = fuel;
    $("#cq").hidden = am;
    $("#cz").hidden = !am;
    $("#cm").textContent = am ? "Po równo" : "Po kwotach";
    $("#cs").querySelectorAll("button").forEach(b => press(b, b.dataset.k === $("#cw").value.trim()));
    sum();
  };
  const getRate = async () => {
    const cu = $("#cc").value, my = ++seq, el = $("#cr");
    if (cu === t.cur || man) return;
    el.value = "";
    old = false;
    el.placeholder = "Pobieram…";
    const r = await rate(cu, t.cur, $("#cd").value || today());
    if (my !== seq || !el.isConnected || man) return;
    el.placeholder = "Wpisz kurs";
    if (r.v) el.value = inp(r.v);
    old = !!(r.v && r.old);
    sum();
  };
  const route = () => {
    const [km, l, p] = trasa();
    $("#fs").textContent = km > 0 ? km.toLocaleString("pl-PL") + " km" + (l > 0 ? ", " + ((km * l) / 100).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) + " l" : "") : "";
    if (km > 0 && l > 0 && p > 0) ca.value = inp(fuelCost(km, l, p));
    sum();
  };
  ["#fk", "#fl", "#fp"].forEach(x => ($(x).oninput = route));
  ca.oninput = sum;
  $("#cr").oninput = () => { man = true; old = false; sum(); };
  $("#cz").oninput = sum;
  $("#cw").oninput = ui;
  $("#cc").onchange = () => { man = false; ui(); getRate(); };
  $("#cd").onchange = getRate;
  $("#fb").onclick = () => { fuel = true; ui(); $("#fk").focus(); };
  $("#ft").onclick = e => { rt = !rt; press(e.currentTarget, rt); route(); };
  $("#db").onclick = () => { const d = $("#cd"); $("#db").hidden = true; d.hidden = false; d.focus(); try { d.showPicker(); } catch {} };
  $("#cm").onclick = () => { am = !am; ui(); };
  $("#cs").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { $("#cw").value = b.dataset.k; ui(); } };
  $("#cb").onclick = e => { const b = e.target.closest("[data-p]"); if (b) { by = b.dataset.p; [...$("#cb").children].forEach(x => press(x, x === b)); } };
  $("#cq").onclick = e => { const b = e.target.closest("[data-p]"); if (b) { press(b, !isOn(b)); sum(); } };
  if (c) $("#dl").onclick = () => {
    const i = t.costs.indexOf(c);
    t.costs.splice(i, 1);
    dlg.close();
    save();
    toast("Wydatek usunięty", "Cofnij", () => { (S.trips.find(x => x.id === t.id) || t).costs.splice(i, 0, c); save(); });
  };
  ui();
  if (!c) { getRate(); ca.focus({ preventScroll: true }); }
}

function payForm(t, x) {
  okno({
    title: `<span class="kto">${tarcza(x.from)}<span>${esc(nm(x.from))}</span>${IK.strzalka}${tarcza(x.to)}<span>${esc(nm(x.to))}</span></span>`,
    body: `<div class="ekran"><div class="ln"><input id="pa" inputmode="decimal" aria-label="Ile oddane (${t.cur})" value="${inp(x.v / 100)}"><span class="wal" aria-hidden="true">${t.cur}</span></div></div>`,
    foot: `<button class="btn pri">Oddane</button>`,
    submit: () => {
      const a = r2(num($("#pa").value));
      if (!(a > 0)) return "Wpisz kwotę";
      if (Math.round(a * 100) > x.v) return "To więcej niż " + fmt(x.v, t.cur);
      t.settle.push({ id: uid(), from: x.from, to: x.to, a, at: Date.now() });
      save();
    }
  });
  const i = $("#pa");
  i.oninput = () => dopasuj(i);
  dopasuj(i);
}

function backupForm() {
  const on = cloud.code();
  okno({
    title: "Kopia danych",
    body: `${on
      ? `<div class="f"><label for="kd">Kod do bazy</label><div class="ln"><input class="in" id="kd" type="password" readonly value="${esc(on)}"><button type="button" class="btn" id="ks">Pokaż</button></div></div><div id="vs"><button type="button" class="lk" id="vb">Starsze wersje</button></div>`
      : `<div class="f"><label for="kd">Twój kod do bazy (min. 8 znaków)</label><div class="ln"><input class="in" id="kd" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><button type="button" class="btn pri" id="kl">Połącz</button></div></div>`}<input type="file" id="fi" accept=".json,application/json" hidden>`,
    foot: `<button type="button" class="btn" id="im">Wczytaj plik</button><button class="btn">Zapisz plik</button>`,
    submit: () => {
      const el = document.activeElement;
      if (el && el.id === "kd" && !on) { $("#kl").click(); return null; }
      zapisz(new Blob([JSON.stringify(data())], { type: "application/json" }), `paliwo-${today()}.json`);
    }
  });
  const bring = (d, msg, whole) => {
    const old = JSON.stringify(S);
    d.ppl.forEach(p => { if (!S.ppl.some(x => x.id === p.id)) S.ppl.push(p); });
    S.trips = whole ? d.trips : [...S.trips.filter(t => !d.trips.some(x => x.id === t.id)), ...d.trips];
    dlg.close();
    save();
    toast(msg, "Cofnij", () => { S = JSON.parse(old); save(); });
  };
  if (on) {
    $("#ks").onclick = () => { const k = $("#kd"), h = k.type === "password"; k.type = h ? "text" : "password"; $("#ks").textContent = h ? "Ukryj" : "Pokaż"; };
    $("#vb").onclick = async () => {
      const box = $("#vs");
      try {
        const v = await cloud.versions();
        if (!box.isConnected) return;
        box.innerHTML = `<div class="lb">Starsze wersje</div>` + (v.length ? `<div class="panel">` + v.map(x => `<div class="para"><div class="row"><span class="m">${esc(new Date(x.at).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}<small>Wyjazdy: ${+x.wyjazdy}, wydatki: ${+x.wydatki}</small></span></div><button type="button" class="btn maly" data-v="${+x.rev}">Przywróć</button></div>`).join("") + `</div>` : `<div class="sum">Jeszcze żadnych</div>`);
        box.querySelectorAll("[data-v]").forEach(b => (b.onclick = async () => {
          try { bring(await cloud.version(+b.dataset.v), "Przywrócono", true); } catch (e) { $("#er").textContent = e.message; }
        }));
      } catch (e) { if (box.isConnected) $("#er").textContent = e.message; }
    };
  } else {
    let neu = "";
    const kl = $("#kl"), kd = $("#kd");
    kd.addEventListener("input", () => { neu = ""; kl.textContent = "Połącz"; });
    kl.onclick = async () => {
      const kod = kd.value.trim();
      if (kod.length < 8) return void ($("#er").textContent = "Kod musi mieć co najmniej 8 znaków");
      kl.disabled = true;
      $("#er").textContent = "";
      try {
        await cloud.login(kod, neu === kod);
        dlg.close();
        cloud.sync();
        toast(cloud.state === "ok" ? "Połączono z bazą" : "Połączono, zapis czeka");
      } catch (e) {
        if (!kl.isConnected) return;
        if (e.kod === "zly_kod") { neu = kod; $("#er").textContent = "Nie ma takiego kodu. Utworzyć nowy?"; kl.textContent = "Utwórz"; }
        else $("#er").textContent = e.message;
        kl.disabled = false;
      }
    };
  }
  $("#im").onclick = () => $("#fi").click();
  $("#fi").onchange = async e => {
    try { const d = readBackup(await e.target.files[0].text()); bring(d, "Wczytano: " + d.trips.length); }
    catch (er) { $("#er").textContent = er.message; }
  };
}

addEventListener("hashchange", () => { if (dlg.open) dlg.close(); przejdz(); });
/* druga otwarta karta: nie nadpisuj jej zmian */
addEventListener("storage", e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); if (dlg.open) dlg.close(); render(); } });
render();
cloud.init({
  get: data,
  put: d => { S.ppl = d.ppl; S.trips = d.trips; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} render(); },
  busyUI: () => dlg.open && !dlg.querySelector("#kd"),
  onState: status
});
dlg.addEventListener("close", () => cloud.soon());
/* nowa wersja przejęła stronę: jedno odświeżenie, ale nie w trakcie pisania i nie zanim zniknie „Cofnij” */
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  let byl = !!sw.controller, czeka = false, raz = false;
  const odswiez = () => { if (czeka && !raz && wolne()) { raz = true; location.reload(); } };
  gdyWolne(odswiez);
  sw.addEventListener("controllerchange", () => { if (byl) { czeka = true; odswiez(); } byl = true; });
  sw.register("sw.js").catch(() => {});
}
