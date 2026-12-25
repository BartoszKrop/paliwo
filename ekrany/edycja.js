/* Okno nowego i edytowanego wyjazdu: tripForm(), usunWyjazd() z „Cofnij”. */
import { CUR } from "../calc.js";
import { t as _ } from "../jezyk.js";
import * as mt from "../mountained.js";
import * as ceny from "../stacje.js";
import { S, person, T, save } from "../stan.js";
import { nm, okno, esc, wn, $, doZapisu, uid, tarczaN, tarcza, press, dlg, toast } from "../ui.js";
import { IK } from "../znaki.js";
import { poleStartu, startem, zGps, doCzasu } from "./miejsca.js";
import { opts } from "./pola.js";
import { zPrzodu, goHome } from "./widok.js";

const used = (t, p) => t.costs.some(c => c.by === p || (c.sh ? p in c.sh : c.sp.includes(p))) || t.settle.some(s => s.from === p || s.to === p);
export function tripForm(t) {
  let ren = null, mies = !!(t && t.mies), dom = null;
  const names = (t ? t.ppl.filter(p => p !== "me") : []).map(p => ({ n: nm(p), id: p, lock: used(t, p) }));
  okno({
    title: t ? _("Edytuj wyjazd") : _("Nowy wyjazd"),
    body: `<div class="rodzaj" id="tk" role="group" aria-label="${_("Rodzaj")}">${
      [[_("Krótki wyjazd"), _("rozliczany na końcu")], [_("Pobyt"), _("rozliczany co miesiąc")]].map(([n, o], i) =>
        `<button type="button" data-y="${i}" aria-pressed="${mies === !!i}"><b>${n}</b><span>${o}</span></button>`).join("")}</div>
    <div class="f"><label for="tn">${_("Nazwa")}</label><input class="in" id="tn" maxlength="60" value="${esc(t ? wn(t.name) : "")}" placeholder="${_("np. {x}",
      { x: "Zillertal" })}"></div>
    <div class="f"><label for="tp" id="tq"></label><div class="ln"><input class="in" id="tp" maxlength="24" placeholder="${_("Imię")}" enterkeyhint="done"><button type="button" class="btn" id="ta">${_("Dodaj")}</button></div><div class="chips" id="tl"></div><div class="chips" id="ts"></div></div>
    <div class="f"><label for="tc">${_("Waluta rozliczenia")}</label><select class="in" id="tc" ${
      t && (t.costs.length || t.settle.length) ? "disabled" : ""}>${opts(CUR, t ? t.cur : "PLN")}</select></div>${
        t ? `<div id="dom">${poleStartu(_("Stały start"), t.dom || ceny.VADUZ)}</div>` : ""}`,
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
        zPrzodu();
      }
    save();
  }});
  /* kolor tarczy taki, jaki osoba dostanie po zapisaniu */
  const miejsce = (x, i) => {
    const k = S.ppl.findIndex(p => p.id === x.id || p.n.toLowerCase() === x.n.toLowerCase());
    return k >= 0 ? k : S.ppl.length + names.slice(0, i).filter(y => !y.id && !S.ppl.some(p => p.n.toLowerCase() === y.n.toLowerCase())).length;
  };
  const draw = () => {
    $("#tl").innerHTML = names.map((x, i) =>
      `<button type="button" class="chip jest" data-i="${i}" aria-label="${x.lock ? _("Zmień imię")
        : _("Usuń")}: ${esc(x.n)}">${tarczaN(x.n, miejsce(x, i))}<span>${esc(x.n)}</span>${x.lock ? IK.edytuj : IK.zamknij}</button>`).join("");
    const sug = S.ppl.filter(p => !names.some(x => x.id === p.id || x.n.toLowerCase() === p.n.toLowerCase())).slice(-8);
    $("#ts").innerHTML = sug.map(p =>
      `<button type="button" class="chip" data-s="${esc(p.id)}" aria-label="${_("Dodaj")}: ${esc(p.n)}">${tarcza(p.id)}<span>${esc(p.n)}</span></button>`).join("");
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
    if (!n || ["ty", _("Ty").toLowerCase()].includes(n.toLowerCase()) || names.some(x => x !== ren && x.n.toLowerCase() === n.toLowerCase())
      || (ren && S.ppl.some(p => p.id !== ren.id && p.n.toLowerCase() === n.toLowerCase()))) {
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
        async tutaj() {
          try {
            const m = zGps(await doCzasu(ceny.tutaj(), 8000));
            if ($("#dom-e") === st.blad) wez(m);
          } catch (e) { st.blad.textContent = e.message === "czas" ? _("Nie udało się ustalić położenia") : e.message; }
        }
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
export function usunWyjazd(t) {
  dlg.close();
  const i = S.trips.findIndex(x => x.id === t.id);
  t = S.trips.splice(i, 1)[0];
  if (t.mt) mt.ukryj(t.mt);
  save();
  goHome();
  toast(t.mt ? _("Usunięty stąd, w Mountained został") : _("Wyjazd usunięty"), _("Cofnij"), () => { if (!T(t.id)) { S.trips.splice(i, 0, t); save(); } });
}
