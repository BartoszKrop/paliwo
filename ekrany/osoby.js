/* Okna rozliczeń: personForm() osoba w wyjeździe, stayPerson() osoba w pobycie, monthsForm() miesiące, payForm() „Oddane”. */
import { shares, miesiace, wMiesiacu, balances, r2, num } from "../calc.js";
import { t as _, ile as liczba } from "../jezyk.js";
import { miesM, zeMna, netto, miesN, lista, koniec, miesPobytu, trasy, naMiesiac } from "../pobyt.js";
import { T, save, S } from "../stan.js";
import { esc, tarcza, nm, fmt, wn, date, okno, cls, $, dlg, sign, uid, toast, inp, dopasuj } from "../ui.js";
import { IK } from "../znaki.js";
import { znakK } from "./wyjazd.js";
import { sendForm } from "./wyslij.js";

export const kafel = (p, on) => `<button type="button" class="kaf" data-p="${esc(p)}" aria-pressed="${!!on}">${tarcza(p)}<span>${esc(nm(p))}</span></button>`;
const strona = (t, x, p, i, sam) => {
    const od = x.from === p, o = od ? x.to : x.from, slowo = o === "me" ? (od ? _("dostajesz") : _("oddajesz")) : od ? _("dostaje") : _("oddaje");
    return `<div class="para"><div class="row strona">${IK.strzalka.replace("<svg", `<svg class="${od ? "od" : "do"}"`)
    }${tarcza(o)}<span class="m"><span>${esc(nm(o))}</span><small>${slowo}</small></span>${
      sam ? "" : `<span class="v">${fmt(x.v, t.cur)}</span>`}</div>${
        sam ? "" : `<button type="button" class="btn maly" data-pay="${i}" aria-label="${_("Oddane")}: ${esc(nm(x.from))}, ${esc(nm(x.to))}">${_("Oddane")}</button>`}</div>`;
  };
/* lista udziałów osoby i podsumowanie */
const udzialy = (t, s, tytul) =>
  `<div class="panel"><h3>${tytul}</h3>${
    s.items.map(({ c, v }) =>
      `<div class="row udzial"><span class="znak">${znakK(c)}</span><span class="m">${esc(wn(c.w))}<small>${esc(date(c.dt))}, ${
        _("całość {a}", { a: fmt(Math.round(c.a * 100), c.cu) })}</small></span><span class="v">${fmt(v, t.cur)}</span></div>`).join("")}
      <dl><div><dt>${_("Udział razem")}</dt><dd>${fmt(s.items.reduce((a, i) => a + i.v, 0),
        t.cur)}</dd></div><div><dt>${_("Zapłacone")}</dt><dd>${fmt(s.paid, t.cur)}</dd></div>${
        s.given ? `<div><dt>${s.given > 0 ? _("Oddane") : _("Otrzymane")}</dt><dd>${fmt(Math.abs(s.given), t.cur)}</dd></div>` : ""}</dl></div>`;
const tytulOs = p => `<span class="kto">${tarcza(p)}<span>${esc(nm(p))}</span></span>`;
/* rozliczenie jednej osoby w wyjeździe (albo Twoje w miesiącu pobytu) */
export function personForm(t, p) {
  const s = shares(t, p), jeden = s.xs.length === 1,
    stan = (s.bal > 0 ? _("Do dostania") : s.bal < 0 ? _("Do oddania") : s.xs.length ? _("Na zero") : _("Rozliczone")) + (t.m ? ", " + miesM(t.m) : "");
  okno({
    title: tytulOs(p),
    body: `<div class="wynik"><p>${stan}</p>${s.bal ? `<b class="${p === "me" ? cls(s.bal) : ""}">${fmt(Math.abs(s.bal), t.cur)}</b>` : ""}</div>
    ${s.xs.length ? `<div class="panel">${s.xs.map((x, i) => strona(t, x, p, i, jeden)).join("")}</div>` : ""}
    ${udzialy(t, s, _("Udział w wydatkach"))}`,
    foot: `<button type="button" class="btn${jeden ? "" : " pri"}" id="os">${_("Wyślij")}</button>${
      jeden ? `<button type="button" class="btn pri" data-pay="0">${_("Oddane")}</button>` : ""}`
  });
  $("#os").onclick = () => sendForm(t, p);
  dlg.querySelectorAll("[data-pay]").forEach(b => (b.onclick = () => payForm(t, s.xs[b.dataset.pay])));
}
/* osoba w krótkim wyjeździe z pobytu: sam udział, bo oddaje się w miesiącu pobytu */
export function udzialOsoby(t, p) {
  const s = shares(t, p);
  okno({ title: tytulOs(p), body: `<div class="wynik"><p>${_("Udział w wydatkach")}</p><b>${fmt(s.items.reduce((a, x) => a + x.v, 0), t.cur)}</b></div>${udzialy(t, s, esc(wn(t.name)))}` });
}
/* osoba w pobycie: ile jest między Wami w każdym miesiącu, niżej szczegóły wybranego */
export function stayPerson(t, p, m) {
  const ms = miesiace(t).map(x => { const w = wMiesiacu(t, x); return { m: x, w, xs: zeMna(w, p) }; }).filter(x => x.w.ppl.includes(p)),
    otw = ms.filter(x => x.xs.length), v = otw.reduce((a, x) => a + netto(x.xs), 0),
    tu = ms.find(x => x.m === m) || otw[0] || ms[0];
  if (!tu) return;
  const s = shares(tu.w, p), inni = s.xs.filter(x => x.from !== "me" && x.to !== "me");
  okno({
    title: tytulOs(p),
    body: `<div class="wynik"><p>${v > 0 ? _("Oddaje Tobie") : v < 0 ? _("Oddajesz") : otw.length ? _("Razem na zero") : _("Rozliczone")
    }</p>${v ? `<b class="${cls(v)}">${fmt(Math.abs(v), t.cur)}</b>` : ""}</div>
    <div class="panel okresy">${
      ms.map((x, i) => {
        const n = netto(x.xs);
        return `<div class="para"><button type="button" class="row" data-w="${x.m}" aria-pressed="${x
          === tu}"><span class="m">${miesN(x.m)}</span><span class="v ${cls(n)}">${
          x.xs.length ? sign(n, t.cur) : `<small>${_("rozliczone")}</small>`}</span></button>${
            x.xs.length ? `<button type="button" class="btn maly" data-pm="${i}" aria-label="${_("Oddane")}: ${miesN(x.m)}">${_("Oddane")}</button>` : ""}</div>`;
      }).join("")}</div>
    ${inni.length ? `<div class="panel"><h3>${miesN(tu.m)}, ${_("z innymi osobami")}</h3>${inni.map((x, i) => strona(tu.w, x, p, i)).join("")}</div>` : ""}
    ${udzialy(tu.w, s, miesN(tu.m) + ", " + _("udział w wydatkach"))}`,
    foot: `<button type="button" class="btn${otw.length ? "" : " pri"}" id="os">${_("Wyślij {m}", { m: miesM(tu.m) })}</button>${
      otw.length ? `<button type="button" class="btn pri" id="ow">${otw.length > 1 ? _("Oddane za wszystko") : _("Oddane")}</button>` : ""}`
  });
  dlg.querySelectorAll("[data-w]").forEach(b =>
    (b.onclick = () => {
      const y = dlg.scrollTop;
      stayPerson(t, p, b.dataset.w);
      dlg.scrollTop = y;
      dlg.querySelector(`[data-w="${b.dataset.w}"]`)?.focus({ preventScroll: true });
    }));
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
export function monthsForm(t) {
  okno({
    title: _("Miesiące"),
    body: `<div class="slupki">${lista(t).map(m => {
      const w = wMiesiacu(t, m), b = balances(w), k = koniec(w), v = b.bal.me;
      return `<button type="button" class="tablica mala${k ? " koniec" : ""}" data-m="${m}"${m === miesPobytu(t) ? ` aria-current="true"`
        : ""}><span class="lewo"><span class="nazwa">${miesN(m)}</span>${
        k ? "" : `<span>${trasy(w) || (w.costs.length ? liczba(w.costs.length, "wydatek", "wydatki", "wydatków") : _("Brak wydatków"))}</span>`
        }</span>${k ? `<span class="stan">${_("Rozliczone")}</span>`
          : v ? `<span class="prawo"><b>${fmt(Math.abs(v), t.cur)}</b><span>${v > 0 ? _("dostajesz") : _("oddajesz")}</span></span>`
          : b.total ? `<span class="prawo"><span>${_("jesteś na zero")}</span></span>` : ""}</button>`;
    }).join("")}</div>`
  });
  dlg.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => naMiesiac(t, b.dataset.m)));
}
export function payForm(t, x) {
  okno({
    title: `<span class="kto">${tarcza(x.from)}<span>${esc(nm(x.from))}</span>${IK.strzalka}${tarcza(x.to)}<span>${esc(nm(x.to))}</span></span>`,
    body: `${t.m ? `<p class="za">${_("Za {m}", { m: miesM(t.m) })}</p>` : ""
    }<div class="ekran"><div class="ln"><input id="pa" inputmode="decimal" aria-label="${_("Ile oddane ({cu})",
      { cu: t.cur })}" value="${inp(x.v / 100)}"><span class="wal" aria-hidden="true">${t.cur}</span></div></div>`,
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
  if (x.to !== "me") przelewDo(t, x.to, i);
}
/* dane do przelewu w banku: numer telefonu odbiorcy (zapamiętany przy osobie), kwota i tytuł, każde do skopiowania */
function przelewDo(t, kto, pa) {
  const os = S.ppl.find(p => p.id === kto);
  if (!os) return;
  const tytul = ["Paliwo", wn(t.name), t.m ? miesM(t.m, true) : ""].filter(Boolean).join(", ");
  dlg.querySelector(".stopka").insertAdjacentHTML("beforebegin", `<div class="f przel-do"><label for="ptel">${_("Telefon do przelewu (opcjonalnie)")}</label><input class="in" id="ptel" type="tel" autocomplete="off" maxlength="24" value="${
    esc(os.tel || "")}"></div><div class="panel kopie">${[["n", _("Numer")], ["k", _("Kwota")], ["t", _("Tytuł")]].map(([k, co]) =>
    `<div class="row"><span class="m">${co}<small id="kp${k}"></small></span><button type="button" class="btn maly" data-kop="${k}" aria-label="${_("Kopiuj")}: ${co}">${_("Kopiuj")}</button></div>`).join("")}</div>`);
  const tel = $("#ptel"), co = { n: () => tel.value.trim(), k: () => pa.value.trim(), t: () => tytul },
    pokaz = () => Object.entries(co).forEach(([k, f]) => { $("#kp" + k).textContent = f() || "–"; dlg.querySelector(`[data-kop="${k}"]`).disabled = !f(); });
  tel.addEventListener("input", pokaz);
  pa.addEventListener("input", pokaz);
  /* Enter w numerze nie oznacza długu jako oddanego */
  tel.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); tel.blur(); } };
  tel.onchange = () => {
    const v = tel.value.trim();
    if (v) os.tel = v;
    else delete os.tel;
    save();
  };
  dlg.querySelectorAll("[data-kop]").forEach(b => (b.onclick = async () => {
    try { await navigator.clipboard.writeText(co[b.dataset.kop]()); toast(_("Skopiowane")); }
    catch { $("#er").textContent = _("Nie udało się skopiować"); }
  }));
  pokaz();
}
