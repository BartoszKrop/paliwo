/* Okno wydatku: costForm(t, c, w), c = edytowany wydatek, w = krótki wyjazd w pobycie, do którego trafi nowy. */
import { profil } from "../auto.js";
import { r2, num, fuelCost } from "../calc.js";
import { t as _ } from "../jezyk.js";
import { ostatniePaliwo, kogo, PAL } from "../pobyt.js";
import * as ceny from "../stacje.js";
import { ustawNowych, S, T } from "../stan.js";
import { inp, doZapisu, $, okno, esc, wn, fmt, press, tarcza, nm, dlg } from "../ui.js";
import { KAT, znak } from "../znaki.js";
import { linkCen, mapaPaliw, wpiszCene } from "./ceny.js";
import {
  sklady, grupa, ekran, poleOsob, poleSkladow, poleDaty, poleWyjazdu, stopka, polaTrasy, zapiszKoszt, opisTrasy, kwoty, wybor,
  skladyKlik, poOsobie
} from "./pola.js";

export function costForm(t, c, w) {
  const last = [...t.costs].sort((a, b) => b.at - a.at)[0],
    cu0 = c ? c.cu : last ? last.cu : t.cur, fu = (c && c.fu) || null, op = ostatniePaliwo(),
    by = new Set([c ? c.by : "me"]), sel = new Set(c ? kogo(c) : w ? w.ppl : t.mies ? ["me"] : t.ppl),
    kw = Object.fromEntries(Object.entries((c && c.sh) || {}).map(([p, v]) => [p, inp(v)])),
    sk = t.mies ? sklady(t) : [];
  ustawNowych([]);
  const g = grupa(t, [...sel, ...by]);
  /* nazwa do zapisu: gotowe kategorie zawsze po polsku, niezależnie od języka */
  const nazwa = () => doZapisu($("#cw").value.trim());
  let am = !!(c && c.sh), fuel = !!fu, rt = !!(fu && fu.r);
  /* nowy wydatek zaczyna się od wyboru znaku; dopiero potem kwota (i klawiatura) */
  const kafelekK = (k, a, n = k.n) => `<button type="button" class="zn" ${a}="${esc(k.n)}" aria-pressed="false"><span class="znak">${znak(k.n)}</span><span>${esc(n)}</span></button>`;
  okno({
    title: c ? _("Edytuj wydatek") : _("Nowy wydatek"),
    body: `${c ? "" : `<div class="znaki duze" id="kat">${KAT.map(k => kafelekK(k, "data-k0", wn(k.n))).join("")}${
      kafelekK({ n: "" }, "data-k0", _("Inne"))}</div>`}<div id="dalej"${c ? "" : " hidden"}>${ekran(c, cu0)}
    <div class="znaki rzad" id="cs">${KAT.map(k => kafelekK(k, "data-k", wn(k.n))).join("")}</div>
    <div class="f"><label for="cw">${_("Nazwa")}</label><input class="in" id="cw" maxlength="60" value="${esc(wn(c ? c.w : t.mies ? "Zakupy" : "Paliwo"))}"></div>
    <div id="fw"><button type="button" class="lk" id="fb">${_("Policz z trasy")}</button><div class="fuel" id="ff"><div class="trzy"><div><label for="fk">${_("Kilometry")}</label><input class="in" id="fk" inputmode="decimal" value="${fu
      ? inp(rt ? r2(fu.km / 2) : fu.km)
      : ""}"></div><div><label for="fl">${_("l/100 km")}</label><input class="in" id="fl" inputmode="decimal" value="${inp(fu ? fu.l
      : profil()?.l100)}" placeholder="${_("np. {x}", { x: inp(6.5) })}"></div><div><label for="fp">${_("Cena litra")}</label><input class="in" id="fp" inputmode="decimal" value="${
      fu ? inp(fu.p) : op && op.cu === cu0 ? inp(op.fu.p) : ""
      }"></div></div><button type="button" class="przel" id="ft" aria-pressed="${rt}"><span>${_("Tam i z powrotem")}</span><i></i></button><div class="sum" id="fs"></div>${linkCen}</div></div>
    <div class="f"><div class="lb" id="lb1">${_("Kto zapłacił")}</div>${poleOsob("cb", "lb1")}</div>
    <div class="f"><div class="spl"><div class="lb" id="lb2">${_("Na kogo")}</div><button type="button" class="lk" id="cm"></button></div>${poleSkladow(sk)}${poleOsob("cq", "lb2")}
      <div id="cz"></div><button type="button" class="lk" id="cn">+ ${_("Osoba")}</button><div class="sum" id="su"></div></div>
    ${poleWyjazdu}${poleDaty(c)}</div>`,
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
      if (fuel && isFuel() && km > 0 && l > 0 && p > 0) {
        o.fu = { km, l, p, ...(rt ? { r: 1 } : {}), ...(fu && fu.c && o.w === c.w ? { c: fu.c } : {}) };
        S.fuel = { l };
      }
      return zapiszKoszt(t, o);
    }
  });
  const isFuel = () => PAL.test(nazwa()) || !!(fu && nazwa() === c.w), ca = $("#ca");
  const sum = () => {
    const a = num(ca.value), cu = $("#cc").value, n = sel.size;
    let s = "";
    if (am) {
      const x = g.ids.reduce((q, p) => q + (num(kw[p]) || 0), 0), d = Math.round(((a || 0) - x) * 100);
      s = !(a > 0) ? "" : d > 0 ? _("Brakuje {a}", { a: fmt(d, cu) }) : d < 0 ? _("Za dużo o {a}", { a: fmt(-d, cu) }) : _("Zgadza się");
    } else if (a > 0 && n > 1) s = poOsobie(a, n, cu);
    $("#su").textContent = s;
    k.pokaz();
  };
  /* wybrany znak na środku przewijanego rzędu */
  const pokazZnak = () => {
    const r = $("#cs"), b = r.querySelector("[aria-pressed=true]");
    if (b) r.scrollLeft = b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2;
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
    pokazZnak();
    sum();
  };
  /* wpisane kwoty przeżywają dopisanie kolejnej osoby */
  const rzedy = () => ($("#cz")
    .innerHTML = g.widac([...sel, ...Object.keys(kw).filter(p => kw[p])]).map(p =>
    `<div class="am">${tarcza(p)}<span>${esc(nm(p))}</span><input class="in" data-a="${esc(p)}" inputmode="decimal" placeholder="0" aria-label="${_("Kwota")}: ${esc(nm(p))}" value="${esc(kw[p]
      || "")}"></div>`).join(""));
  const route = () => {
    const [km, l, p] = polaTrasy(rt);
    $("#fs").textContent = opisTrasy(km, l);
    if (km > 0 && l > 0 && p > 0) ca.value = inp(fuelCost(km, l, p));
    sum();
  };
  const zmiana = () => { znacz(); sum(); },
    k = kwoty(t, c, sum, false, w),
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
  if (c) return;
  dlg.querySelector(".stopka").hidden = true;
  k.pobierz();
  $("#kat").onclick = e => {
    const b = e.target.closest("[data-k0]");
    if (!b) return;
    const n = b.dataset.k0, ost = [...t.costs].filter(x => x.w === n && !x.ad && (!w || x.tr === w.id)).sort((a, b) => b.at - a.at)[0];
    $("#cw").value = n ? wn(n) : "";
    /* na kogo: jak ostatnio w tym znaku; płacisz Ty, dopóki nie zmienisz */
    const osoby = ost ? kogo(ost).filter(p => g.ids.includes(p)) : [];
    if (osoby.length) { sel.clear(); osoby.forEach(p => sel.add(p)); g.rysuj(); znacz(); }
    $("#kat").hidden = true;
    $("#dalej").hidden = dlg.querySelector(".stopka").hidden = false;
    ui();
    ca.focus({ preventScroll: true });
  };
}
