import { CUR, SYM, num, r2, balances, baseCents, transfers, fuelCost, withEach, readBackup } from "./calc.js";
import * as cloud from "./cloud.js";

const $ = s => document.querySelector(s),
  app = $("#app"), dlg = $("#dlg"),
  KEY = "paliwo.v1",
  esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); },
  fmt = (cents, cu) => (cents / 100).toLocaleString("pl-PL", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0" + (SYM[cu] || cu),
  inp = x => (x == null ? "" : String(x).replace(".", ",")),
  COL = ["#7ab8ff", "#ffc65c", "#7ee0b0", "#ff9d8f", "#c9b3ff", "#f5a3d0", "#8adbe6", "#d7c27a"];
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,
  IC = { back: svg("M15 5l-7 7 7 7"), edit: svg("M4 20h4L19 9l-4-4L4 16zM13 7l4 4"), send: svg("M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"), x: svg("M6 6l12 12M18 6L6 18"), copy: svg("M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6") };

/* ---------- dane (tylko w tym telefonie) ---------- */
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
const nm = p => (p === "me" ? "Ty" : (S.ppl.find(x => x.id === p) || {}).n || "?"),
  col = p => (p === "me" ? "#fff" : COL[S.ppl.findIndex(x => x.id === p) % COL.length]),
  av = p => `<span class="av" style="--c:${col(p)}${p === "me" ? ";border:2px solid #1a73cf" : ""}" aria-hidden="true">${esc([...nm(p)][0].toUpperCase())}</span>`,
  trip = () => S.trips.find(t => "#" + t.id === location.hash);
/* ta sama osoba w kolejnym wyjeździe to ten sam wpis */
function person(name) {
  const n = name.trim().slice(0, 24);
  let p = S.ppl.find(x => x.n.toLowerCase() === n.toLowerCase());
  if (!p) S.ppl.push((p = { id: uid(), n }));
  return p.id;
}

let tm;
function toast(msg, act, fn) {
  const el = $("#toast");
  clearTimeout(tm);
  el.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ""}`;
  if (act) el.lastChild.onclick = () => { el.className = ""; fn(); };
  el.className = "on";
  tm = setTimeout(() => (el.className = ""), act ? 6000 : 3000);
}

/* ---------- ekrany ---------- */
function render() {
  const t = trip(), was = [...app.querySelectorAll("details[open]")].map(d => d.id);
  document.title = t ? t.name + " · Paliwo" : "Paliwo";
  t ? tripView(t) : home();
  was.forEach(i => { const d = i && document.getElementById(i); if (d) d.open = true; });
}
/* strzałka „wstecz” cofa historię, żeby systemowe „wstecz” nie wracało potem do wyjazdu */
let inApp = false;
function goHome() {
  if (inApp) { inApp = false; history.back(); }
  else { history.replaceState(null, "", location.pathname); render(); scrollTo(0, 0); }
}
const cls = v => (v > 0 ? "pos" : v < 0 ? "neg" : ""),
  sign = (v, cu) => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), cu),
  date = (d, o = { day: "numeric", month: "short" }) => new Date(d + "T12:00:00").toLocaleDateString("pl-PL", o);

function home() {
  const each = Object.entries(withEach(S.trips)),
    ts = [...S.trips].sort((a, b) => b.at - a.at);
  app.innerHTML = `<header><h1>Paliwo</h1><button class="ib last" id="bk" aria-label="Kopia danych">${IC.copy}</button></header>
  ${ts.length ? "" : `<div class="empty"><img src="icon.svg" width="112" height="112" alt="" style="border-radius:26px"></div>`}
  ${S.trips.length > 1 && each.length ? `<section><div class="hd"><h2>Razem z każdym</h2></div>${each.map(([p, o], i) => `<div class="row${i ? "" : " first"}">${av(p)}<span class="m"><b>${esc(nm(p))}</b></span><span class="v">${Object.entries(o).map(([cu, v]) => `<div class="${cls(v)}">${sign(v, cu)}</div>`).join("")}</span></div>`).join("")}</section>` : ""}
  ${ts.length ? `<section>${ts.map((t, i) => {
    const b = balances(t), done = b.total && Object.values(b.bal).every(v => !v);
    return `<button class="row${i ? "" : " first"}" data-t="${esc(t.id)}"><span class="m"><b>${esc(t.name)}</b><small>${esc(t.ppl.filter(p => p !== "me").map(nm).join(", "))}</small></span><span class="v ${cls(b.bal.me)}">${done ? "<small>rozliczony</small>" : b.total ? sign(b.bal.me, t.cur) : ""}</span></button>`;
  }).join("")}</section>` : ""}
  <button class="lk st" id="st"></button>
  <div class="bar"><button class="btn pri" id="nt">Nowy wyjazd</button></div>`;
  app.querySelectorAll("[data-t]").forEach(b => (b.onclick = () => { inApp = true; location.hash = b.dataset.t; }));
  $("#nt").onclick = () => tripForm();
  $("#bk").onclick = $("#st").onclick = backupForm;
  status();
}
function status() {
  const el = $("#st"), s = cloud.state;
  if (!el) return;
  el.textContent = { off: "Włącz zapis w bazie", wait: "Czeka na zapis w bazie", ok: "Zapisane w bazie ✓", bad: "Baza nie przyjmuje kodu" }[s];
  el.className = "lk st " + (s === "ok" ? "pos" : s === "bad" ? "neg" : "");
}

function tripView(t) {
  const { bal, paid, owe, total, missing } = balances(t),
    xs = transfers(bal), mine = xs.filter(x => x.from === "me" || x.to === "me"), rest = xs.filter(x => !mine.includes(x)),
    my = bal.me;
  const xrow = x => {
    const o = x.from === "me" ? x.to : x.from, m = x.to === "me" ? 1 : x.from === "me" ? -1 : 0;
    return `<div class="row">${av(o)}<span class="m"><b>${m ? esc(nm(o)) : esc(nm(x.from)) + " → " + esc(nm(x.to))}</b></span><span class="v ${cls(m)}">${fmt(x.v, t.cur)}</span><button class="lk" data-pay="${xs.indexOf(x)}">Oddane</button></div>`;
  };
  let day = "";
  const costs = [...t.costs].sort((a, b) => (a.dt === b.dt ? b.at - a.at : a.dt < b.dt ? 1 : -1)).map(c => {
    const who = c.sh ? Object.keys(c.sh) : c.sp, v = baseCents(t, c),
      h = c.dt === day ? "" : `<div class="day">${c.dt === today() ? "Dziś" : esc(date(c.dt, { weekday: "short", day: "numeric", month: "short" }))}</div>`;
    const top = c.dt !== day;
    day = c.dt;
    const f = c.sh ? "po kwotach" : who.length === t.ppl.length ? "wszyscy" : "dla: " + who.map(nm).join(", ");
    return `${h}<button class="row${top ? " first" : ""}" data-c="${esc(c.id)}">${av(c.by)}<span class="m"><b>${esc(c.w)}</b><small>${esc(nm(c.by))} · ${esc(f)}</small></span><span class="v">${fmt(Math.round(c.a * 100), c.cu)}${c.cu !== t.cur ? `<small>${v == null ? "brak kursu" : fmt(v, t.cur)}</small>` : ""}</span></button>`;
  }).join("");
  app.innerHTML = `<header><button class="ib back" id="bk" aria-label="Wszystkie wyjazdy">${IC.back}</button><h1>${esc(t.name)}</h1>${total ? `<button class="ib" id="sd" aria-label="Wyślij rozliczenie">${IC.send}</button>` : ""}<button class="ib last" id="ed" aria-label="Edytuj wyjazd">${IC.edit}</button></header>
  <button class="road" id="pp" aria-label="Osoby: ${esc(t.ppl.map(nm).join(", "))}">${t.ppl.slice(0, 7).map(av).join("")}${t.ppl.length > 7 ? `<span class="av" style="--c:#fff">+${t.ppl.length - 7}</span>` : ""}</button>
  ${total || t.settle.length ? `<section><div class="hd"><h2>${my > 0 ? "Dostajesz" : my < 0 ? "Oddajesz" : xs.length ? "Jesteś na zero" : "Wszyscy rozliczeni"}</h2>${my ? `<b class="${cls(my)}">${fmt(Math.abs(my), t.cur)}</b>` : ""}</div>
    ${mine.map(xrow).join("")}
    ${rest.length ? `<div class="day">Między innymi osobami</div>${rest.map(xrow).join("")}` : ""}
    <details id="d1"><summary>Bilans osób</summary>${t.ppl.map(p => `<div class="row">${av(p)}<span class="m"><b>${esc(nm(p))}</b><small>zapłacone ${fmt(paid[p], t.cur)} · udział ${fmt(owe[p], t.cur)}</small></span><span class="v ${cls(bal[p])}">${sign(bal[p], t.cur)}</span></div>`).join("")}</details>
    ${t.settle.length ? `<details id="d2"><summary>Oddane (${t.settle.length})</summary>${[...t.settle].reverse().map(s => `<div class="row"><span class="m"><b>${esc(nm(s.from))} → ${esc(nm(s.to))}</b><small>${new Date(s.at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}</small></span><span class="v">${fmt(Math.round(s.a * 100), t.cur)}</span><button class="lk" data-un="${esc(s.id)}">Cofnij</button></div>`).join("")}</details>` : ""}
  </section>` : ""}
  ${t.costs.length ? `<section><div class="hd"><h2>Wydatki</h2><span>razem ${fmt(total, t.cur)}</span></div>${missing ? `<div class="warn">Bez kursu: ${missing}. Nie wliczone do sumy.</div>` : ""}${costs}</section>` : `<div class="empty">Brak wydatków</div>`}
  <div class="bar"><button class="btn pri" id="ad">Dodaj wydatek</button></div>`;
  $("#bk").onclick = goHome;
  $("#ed").onclick = $("#pp").onclick = () => tripForm(t);
  $("#ad").onclick = () => costForm(t);
  if ($("#sd")) $("#sd").onclick = () => send(t, xs);
  app.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => costForm(t, t.costs.find(c => c.id === b.dataset.c))));
  app.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, xs[b.dataset.pay])));
  app.querySelectorAll("[data-un]").forEach(b => (b.onclick = () => { t.settle = t.settle.filter(s => s.id !== b.dataset.un); save(); }));
}

async function send(t, xs) {
  const me = p => (p === "me" ? "ja" : nm(p)),
    text = [t.name, ...[...t.costs].sort((a, b) => (a.dt < b.dt ? -1 : 1)).map(c => `• ${date(c.dt)} ${c.w}: ${fmt(Math.round(c.a * 100), c.cu)} (płaci: ${me(c.by)})`), "", ...(xs.length ? ["Do oddania:", ...xs.map(x => `${me(x.from)} → ${me(x.to)}: ${fmt(x.v, t.cur)}`)] : ["Wszyscy rozliczeni"])].join("\n");
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast("Skopiowane"); }
  } catch (e) { if (e.name !== "AbortError") toast("Nie udało się wysłać"); }
}

/* ---------- okna ---------- */
let dirty = false;
function open(title, body, onsubmit) {
  dlg.innerHTML = `<form novalidate autocomplete="off"><h2><span>${title}</span><button type="button" class="ib last" id="cx" aria-label="Zamknij">${IC.x}</button></h2>${body}</form>`;
  $("#cx").onclick = () => dlg.close();
  const f = dlg.firstChild;
  f.onsubmit = e => {
    e.preventDefault();
    const er = onsubmit();
    if (er) $("#er").textContent = er;
    else if (er !== null) dlg.close();
  };
  dirty = false;
  f.oninput = () => { dirty = true; $("#er").textContent = ""; };
  f.addEventListener("click", e => { if (e.target.closest(".chip")) { dirty = true; $("#er").textContent = ""; } });
  dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.addEventListener("click", e => { if (e.target === dlg && !dirty) dlg.close(); });
const opts = (list, sel) => list.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${k}</option>`).join(""),
  chip = (p, on) => `<button type="button" class="chip" data-p="${esc(p)}" aria-pressed="${!!on}">${esc(nm(p))}</button>`,
  press = (b, on) => b.setAttribute("aria-pressed", on),
  isOn = b => b.getAttribute("aria-pressed") === "true",
  used = (t, p) => t.costs.some(c => c.by === p || (c.sh ? p in c.sh : c.sp.includes(p))) || t.settle.some(s => s.from === p || s.to === p);

function tripForm(t) {
  let ren = null;
  const names = (t ? t.ppl.filter(p => p !== "me") : []).map(p => ({ n: nm(p), id: p, lock: used(t, p) }));
  open(t ? "Edytuj wyjazd" : "Nowy wyjazd", `
    <div class="f"><label for="tn">Nazwa</label><input class="in" id="tn" maxlength="60" value="${esc(t ? t.name : "")}" placeholder="np. Zillertal"></div>
    <div class="f"><label for="tp">Kto jedzie poza Tobą</label><div class="ln"><input class="in" id="tp" maxlength="24" placeholder="Imię" enterkeyhint="done"><button type="button" class="btn" id="ta" style="flex:none">Dodaj</button></div><div class="chips" id="tl"></div><div class="chips" id="ts"></div></div>
    <div class="f"><label for="tc">Waluta rozliczenia</label><select class="in" id="tc" ${t && (t.costs.length || t.settle.length) ? "disabled" : ""}>${opts(CUR, t ? t.cur : "PLN")}</select></div>
    <div class="err" id="er" role="alert"></div>
    <div class="acts">${t ? '<button type="button" class="btn bad" id="dl">Usuń</button>' : ""}<button class="btn pri">${t ? "Zapisz" : "Utwórz"}</button></div>`,
  () => {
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
  });
  const draw = () => {
    $("#tl").innerHTML = names.map((x, i) => `<button type="button" class="chip" aria-pressed="true" data-i="${i}" aria-label="${x.lock ? "Zmień imię" : "Usuń"}: ${esc(x.n)}">${esc(x.n)}${x.lock ? " ✎" : " ✕"}</button>`).join("");
    const sug = S.ppl.filter(p => !names.some(x => x.id === p.id || x.n.toLowerCase() === p.n.toLowerCase())).slice(-8);
    $("#ts").innerHTML = sug.map(p => `<button type="button" class="chip" data-s="${esc(p.id)}">+ ${esc(p.n)}</button>`).join("");
    $("#tl").querySelectorAll("[data-i]").forEach(b => (b.onclick = () => {
      const x = names[b.dataset.i];
      if (x.lock) { ren = x; $("#tp").value = x.n; $("#ta").textContent = "Zmień"; $("#tp").focus(); return; }
      if (ren === x) ren = null;
      names.splice(b.dataset.i, 1);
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
  let am = !!(c && c.sh), by = c ? c.by : "me", fuel = !!fu, man = !!(c && c.fm), old = false, seq = 0;
  open(c ? "Edytuj wydatek" : "Nowy wydatek", `
    <div class="f"><label for="ca">Kwota</label><div class="ln"><input class="in big" id="ca" inputmode="decimal" placeholder="0" value="${c ? inp(c.a) : ""}"><select class="in cu" id="cc" aria-label="Waluta">${opts(CUR, cu0)}</select></div></div>
    <div class="f" id="fr"><label for="cr">Kurs</label><input class="in" id="cr" inputmode="decimal" value="${c && c.fr ? inp(c.fr) : ""}"><div class="sum" id="cv"></div></div>
    <div class="f"><label for="cw">Co</label><input class="in" id="cw" maxlength="60" value="${c ? esc(c.w) : "Paliwo"}"><div class="chips" id="cs">${["Paliwo", "Winieta", "Autostrada", "Parking", "Jedzenie", "Nocleg", "Karnet", "Zakupy"].map(x => `<button type="button" class="chip">${x}</button>`).join("")}</div></div>
    <div id="fw"><button type="button" class="lk" id="fb">Policz z trasy</button><div class="f fuel" id="ff"><div><label class="lb" for="fk">Kilometry</label><input class="in" id="fk" inputmode="decimal" value="${fu ? inp(fu.km) : ""}"></div><div><label class="lb" for="fl">l / 100 km</label><input class="in" id="fl" inputmode="decimal" value="${inp(fu ? fu.l : S.fuel.l)}"></div><div><label class="lb" for="fp">Cena litra</label><input class="in" id="fp" inputmode="decimal" value="${fu ? inp(fu.p) : ""}"></div></div></div>
    <div class="f"><div class="lb">Kto zapłacił</div><div class="chips" id="cb">${t.ppl.map(p => chip(p, p === by)).join("")}</div></div>
    <div class="f"><div class="spl"><div class="lb">Na kogo</div><button type="button" class="lk" id="cm"></button></div><div class="chips" id="cq">${t.ppl.map(p => chip(p, sp0.includes(p))).join("")}</div>
      <div id="cz">${t.ppl.map(p => `<div class="am">${av(p)}<span>${esc(nm(p))}</span><input class="in" data-a="${esc(p)}" inputmode="decimal" placeholder="0" aria-label="Kwota: ${esc(nm(p))}" value="${c && c.sh && c.sh[p] ? inp(c.sh[p]) : ""}"></div>`).join("")}</div><div class="sum" id="su"></div></div>
    <div class="f"><label for="cd">Data</label><input class="in" type="date" id="cd" max="${today()}" value="${c ? c.dt : today()}"></div>
    <div class="err" id="er" role="alert"></div>
    <div class="acts">${c ? '<button type="button" class="btn bad" id="dl">Usuń</button>' : ""}<button class="btn pri">${c ? "Zapisz" : "Dodaj"}</button></div>`,
  () => {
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
    const [km, l, p] = ["#fk", "#fl", "#fp"].map(x => num($(x).value));
    if (fuel && isFuel() && km > 0 && l > 0 && p > 0) { o.fu = { km, l, p }; S.fuel = { l }; }
    if (c) t.costs[t.costs.indexOf(c)] = o;
    else t.costs.push(o);
    save();
  });
  const picked = () => [...$("#cq").children].filter(isOn).map(b => b.dataset.p),
    isFuel = () => /paliw|tankow|benzyn|diesel/i.test($("#cw").value),
    ca = $("#ca");
  const sum = () => {
    const a = num(ca.value), cu = $("#cc").value, n = picked().length;
    let s = "";
    if (am) {
      const x = [...dlg.querySelectorAll("[data-a]")].reduce((q, i) => q + (num(i.value) || 0), 0), d = Math.round(((a || 0) - x) * 100);
      s = !(a > 0) ? "" : d > 0 ? "Brakuje " + fmt(d, cu) : d < 0 ? "Za dużo o " + fmt(-d, cu) : "Zgadza się ✓";
    } else if (a > 0 && n > 1) s = "po " + fmt(Math.round((a / n) * 100), cu);
    $("#su").textContent = s;
    const fr = num($("#cr").value);
    $("#cv").textContent = a > 0 && fr > 0 ? "≈ " + fmt(Math.round(a * fr * 100), t.cur) + (old ? " · bez sieci, ostatni znany kurs" : "") : "";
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
    $("#cs").querySelectorAll("button").forEach(b => press(b, b.textContent === $("#cw").value.trim()));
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
    const [km, l, p] = ["#fk", "#fl", "#fp"].map(x => num($(x).value));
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
  $("#cm").onclick = () => { am = !am; ui(); };
  $("#cs").onclick = e => { if (e.target.matches("button")) { $("#cw").value = e.target.textContent; ui(); } };
  $("#cb").onclick = e => { if (e.target.dataset.p) { by = e.target.dataset.p; [...$("#cb").children].forEach(b => press(b, b === e.target)); } };
  $("#cq").onclick = e => { if (e.target.dataset.p) { press(e.target, !isOn(e.target)); sum(); } };
  if (c) $("#dl").onclick = () => {
    const i = t.costs.indexOf(c);
    t.costs.splice(i, 1);
    dlg.close();
    save();
    toast("Wydatek usunięty", "Cofnij", () => { (S.trips.find(x => x.id === t.id) || t).costs.splice(i, 0, c); save(); });
  };
  ui();
  if (!c) { getRate(); ca.focus(); }
}

function payForm(t, x) {
  open(`${esc(nm(x.from))} → ${esc(nm(x.to))}`, `<div class="f"><label for="pa">Ile oddane (${t.cur})</label><input class="in big" id="pa" inputmode="decimal" value="${inp(x.v / 100)}"></div><div class="err" id="er" role="alert"></div><div class="acts"><button class="btn pri">Oddane</button></div>`, () => {
    const a = r2(num($("#pa").value));
    if (!(a > 0)) return "Wpisz kwotę";
    if (Math.round(a * 100) > x.v) return "To więcej niż " + fmt(x.v, t.cur);
    t.settle.push({ id: uid(), from: x.from, to: x.to, a, at: Date.now() });
    save();
  });
}

function backupForm() {
  const on = cloud.code();
  open("Kopia danych", `${on
    ? `<div class="f"><div class="lb">Kod do bazy</div><div class="ln"><input class="in" id="kd" type="password" readonly value="${esc(on)}"><button type="button" class="btn" id="ks" style="flex:none">Pokaż</button></div></div><div id="vs"><button type="button" class="lk" id="vb">Starsze wersje</button></div>`
    : `<div class="f"><label for="kd">Twój kod do bazy (min. 8 znaków)</label><div class="ln"><input class="in" id="kd" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><button type="button" class="btn pri" id="kl" style="flex:none">Połącz</button></div></div>`}
    <div class="err" id="er" role="alert"></div>
    <div class="acts"><button type="button" class="btn" id="im">Wczytaj plik</button><button class="btn">Zapisz plik</button></div><input type="file" id="fi" accept=".json,application/json" hidden>`, () => {
    const el = document.activeElement;
    if (el && el.id === "kd" && !on) { $("#kl").click(); return null; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data())], { type: "application/json" }));
    a.download = `paliwo-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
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
        box.innerHTML = `<div class="lb">Starsze wersje</div>` + (v.length ? v.map(x => `<div class="row"><span class="m"><b>${esc(new Date(x.at).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</b><small>wyjazdy: ${+x.wyjazdy}, wydatki: ${+x.wydatki}</small></span><button type="button" class="lk" data-v="${+x.rev}">Przywróć</button></div>`).join("") : `<div class="sum">Jeszcze żadnych</div>`);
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

addEventListener("hashchange", () => { if (dlg.open) dlg.close(); render(); scrollTo(0, 0); });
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
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
