/* Ekrany połączenia z Mountained: linkedForm() wyjazd stamtąd, foreignCost() cudzy wydatek, czescMt() i statusMt() w oknie danych, appMt dla ../mountained.js. */
import { baseCents, shares } from "../calc.js";
import * as cloud from "../cloud.js";
import { t as _, ile as liczba } from "../jezyk.js";
import * as mt from "../mountained.js";
import { kogo, dzien } from "../pobyt.js";
import { T, save, S, utrwal, trwale } from "../stan.js";
import { okno, esc, wn, nm, $, dlg, toast, fmt, date, uid, komunikat } from "../ui.js";
import { IK } from "../znaki.js";
import { usunWyjazd } from "./edycja.js";
import { opisTrasy } from "./pola.js";
import { uwaga } from "./start.js";
import { render } from "./widok.js";
import { znakK } from "./wyjazd.js";

export const znakMt = `<span class="zmt">${IK.gory}<span>Mountained</span></span>`;
/* wyjazd z Mountained: nazwa, osoby i waluta tylko do odczytu */
export function linkedForm(t) {
  const st = _("Usuń tylko stąd, w Mountained zostanie");
  okno({
    title: _("Edytuj wyjazd"),
    body: `<div class="polacz">${znakMt}<p>${_("Nazwę i osoby zmienisz w Mountained")}</p></div>
    <dl class="stale"><div><dt>${_("Nazwa")}</dt><dd>${esc(wn(t.name))}</dd></div><div><dt>${_("Osoby")}</dt><dd>${esc(t.ppl.map(nm)
      .join(", "))}</dd></div><div><dt>${_("Waluta")}</dt><dd>${t.cur}</dd></div></dl>`,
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
export function foreignCost(t, c) {
  const who = kogo(c), v = baseCents(t, c), cz = shares({ ...t, costs: [c], settle: [] }, "me").items[0];
  okno({
    title: `<span class="kto"><span class="znak maly">${znakK(c)}</span><span>${esc(wn(c.w))}</span></span>`,
    body: `<div class="ekran"><div class="ln"><b class="kw">${fmt(Math.round(c.a * 100), c.cu)}</b></div>${
      c.cu !== t.cur ? `<div class="pod">${v == null ? _("brak kursu") : "= " + fmt(v, t.cur)}</div>` : ""}</div>
    <div class="polacz">${znakMt}<p>${_("Dodane przez: {kto}", { kto: esc(nm(c.ad)) })}</p></div>
    <dl class="stale"><div><dt>${_("Kto zapłacił")}</dt><dd>${esc(nm(c.by))}</dd></div><div><dt>${_("Na kogo")}</dt><dd>${
      c.sh ? who.map(p => `${esc(nm(p))} ${fmt(Math.round(c.sh[p] * 100), c.cu)}`).join("<br>") : esc(who.map(nm).join(", "))}</dd></div>${
        cz ? `<div><dt>${_("Twój udział")}</dt><dd>${fmt(cz.v, t.cur)}</dd></div>` : ""}${
          c.fu ? `<div><dt>${_("Trasa")}</dt><dd>${opisTrasy(c.fu.km, c.fu.l)}</dd></div>` : ""}<div><dt>${_("Data")}</dt><dd>${esc(dzien(c.dt))}</dd></div></dl>`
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
  if (el && k) {
    el.textContent = (k.stan === "wait" && mt.blad) || STAN_MT[k.stan];
    el.className = "st " + (k.stan === "wait" && mt.blad ? "bad" : k.stan === "login" ? "bad" : k.stan);
  }
}
/* część okna danych; pola należą do osobnego formularza #mf, żeby Enter logował, a nie zapisywał plik */
export function czescMt() {
  const box = $("#mt"), k = mt.konto(), jest = k && k.stan !== "login", blad = e => { if (box.isConnected) $("#er").textContent = e.message; };
  box.dataset.stan = jest ? "konto" : "login";
  /* stan w nagłówku sekcji; gdy trzeba się zalogować ponownie, sekcja jest otwarta */
  $("#umts").textContent = !k ? _("niepołączone") : jest ? k.nick : _("Zaloguj się ponownie");
  if (k && !jest) $("#umt").open = true;
  $("#mf")?.remove();
  if (!jest) {
    dlg.append(Object.assign(document.createElement("form"), { id: "mf", noValidate: true }));
    box.innerHTML = `${
      k ? `<div class="konto"><b>${esc(k.nick)}</b><span class="st bad" id="ms"></span><button type="button" class="lk" id="mw">${_("Wyloguj")}</button></div>` : ""}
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
    box.innerHTML = `<div class="konto"><b>${esc(k.nick)}</b><span id="ms"></span><button type="button" class="lk" id="mw">${_("Wyloguj")}</button></div>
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
    box.innerHTML = l.length
      ? `<div class="panel">${
      l.map((x, i) => `<div class="para"><div class="row"><span class="m">${esc(wn(x.name))}<small>${
        [/^\d{4}-\d\d-\d\d/.test(x.od) ? esc(date(x.od.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })) : "",
          liczba(x.osoby, "osoba", "osoby", "osób")].filter(Boolean).join(", ")
        }</small></span>${x.polaczony ? `<span class="v plus"><small>${_("połączony")}</small></span>` : ""}</div>${
          x.polaczony ? "" : `<button type="button" class="btn maly" data-l="${i}" aria-label="${_("Połącz")}: ${esc(x.name)}">${_("Połącz")}</button>`
          }</div>`).join("")}</div>`
      : `<p class="pusto">${_("Brak wspólnych wyjazdów")}</p>`;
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
export const appMt = {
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
