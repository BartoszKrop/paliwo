/* Jazdy z auta: kartaJazd() na starcie, oknoJazd() rozpoznane trasy do zatwierdzenia i lista reszty, rokForm() podsumowanie roku.
   Nic nie zapisuje się samo: podpowiedź wypełnia okno przejazdu, a zapisuje je dopiero „Dodaj”. */
import { profil, przypisz, zapiszProfil } from "../auto.js";
import { zbior, zapiszZbior, czekaja, suma, dodane, pominiete, przywroc, nieTa, zywe, rok, lata, dzienJazdy, pusty } from "../jazdy.js";
import { t as _, ile, LOC } from "../jezyk.js";
import { dzien, pobyty, koniec, jazda, biezacyPobyt } from "../pobyt.js";
import { S, T } from "../stan.js";
import { dopasuj, ileSpalil, ksztalt, obrot, odwroc, podobienstwo, powrot } from "../trasy.js";
import { okno, esc, wn, lb, $, dlg, toast, press } from "../ui.js";
import { kiedyAuto, zapytajAuto } from "./dane-auta.js";
import { rideForm } from "./przejazd.js";
import { render } from "./widok.js";

const godz = ms => new Date(ms).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }), minut = ms => Math.max(1, Math.round(ms / 6e4)),
  km1 = x => lb(x, 1) + "\u00a0km", razem = l => l.reduce((a, j) => a + j.ms, 0);
/* zapisane przejazdy po id: z nich trasy biorą nazwę, spalanie i skład */
function wpisy() {
  const m = new Map();
  S.trips.forEach(t => t.costs.filter(jazda).forEach(c => m.set(c.id, { w: c.w, l: c.fu.l, sp: c.sp, c: c.fu.c, t: t.id })));
  return id => m.get(id);
}
const cele = () => [...pobyty(), ...S.trips.filter(t => !t.mies && !t.mt && !koniec(t)).sort((a, b) => b.at - a.at).slice(0, 3)];

/* co pokazać: wyjazdy z datami (wszystkie ich jazdy naraz), rozpoznane trasy, zwykle pomijane i reszta */
let znany = {};
export function podzial() {
  /* porównywanie tras trwa, a ekran rysuje się często: licz od nowa tylko po zmianie jazd albo przejazdów */
  const klucz = localStorage.getItem("paliwo.jazdy") + JSON.stringify(S.trips.map(t => [t.id, t.wyc, t.costs.filter(jazda).map(c => [c.id, c.w, c.fu.l, c.sp])]));
  if (znany.klucz !== klucz) znany = { klucz, w: policzPodzial() };
  return znany.w;
}
function policzPodzial() {
  const wolne = czekaja(), wyjazdy = [], zajete = new Set();
  S.trips.forEach(t => (t.wyc || []).forEach(w => {
    const l = wolne.filter(j => !zajete.has(j.s) && dzienJazdy(j) >= w.od && dzienJazdy(j) <= w.do && !j.nie?.includes(w.id));
    if (l.length > 1) { l.forEach(j => zajete.add(j.s)); wyjazdy.push({ jazdy: l, t, w }); }
  }));
  const trasy = zywe(zbior().tr, wpisy()), l = dopasuj(wolne.filter(j => !zajete.has(j.s)), trasy);
  l.forEach(x => {
    x.jazdy.forEach(j => zajete.add(j.s));
    /* inne drogi do tego samego celu też mówią, ile pali tam auto */
    if (!x.trasa.pr) x.spal = ileSpalil(x.jazdy, trasy.filter(t => !t.pr && t.n === x.trasa.n).flatMap(t => t.prz));
  });
  return { wyjazdy, znane: l.filter(x => !x.trasa.pr), prywatne: l.filter(x => x.trasa.pr && x.poziom > 1), reszta: wolne.filter(j => !zajete.has(j.s) || l.some(x => x.trasa.pr && x.poziom < 2 && x.jazdy.includes(j))) };
}
export function kartaJazd(auto) {
  const { wyjazdy, znane } = podzial(), l = czekaja(), x = znane[0], w = wyjazdy[0];
  return `<button type="button" class="tablica biala auto" id="au0"><span class="nazwa">${w ? _("{gdzie}: jazdy z auta", { gdzie: esc(wn(w.w.n)) }) : x ? _("{gdzie}?", { gdzie: esc(wn(x.trasa.n)) })
    : _("Jazdy do sprawdzenia: {n}", { n: l.length })}</span><small>${[x || w ? _("Jazdy do sprawdzenia: {n}", { n: l.length }) : "", km1(suma(l)), esc(auto)].filter(Boolean).join(", ")}</small></button>`;
}

/* kształt drogi z samych zakrętów: żółta ta jazda, szara znana trasa pod spodem. Obrócony tak, żeby zmieścił się wszerz */
function rysunek(j, znana, w, h, maly) {
  if (!(j.z?.length > 3)) return "";
  let a = ksztalt(j), b = znana?.z?.length > 3 ? ksztalt(znana, obrot(j, znana)) : [];
  const [kx, ky] = a.reduce((m, p) => (Math.hypot(...p) > Math.hypot(...m) ? p : m), [1, 0]), al = -Math.atan2(ky, kx), c = Math.cos(al), s = Math.sin(al),
    obr = l => l.map(([x, y]) => [x * c - y * s, -(x * s + y * c)]), mar = maly ? 3 : 14;
  a = obr(a); b = obr(b);
  const X = [...a, ...b].map(p => p[0]), Y = [...a, ...b].map(p => p[1]), x0 = Math.min(...X), y0 = Math.min(...Y), sx = Math.max(...X) - x0 || 1, sy = Math.max(...Y) - y0 || 0.01,
    sk = Math.min((w - 2 * mar) / sx, (h - 2 * mar) / sy), dx = (w - sx * sk) / 2, dy = (h - sy * sk) / 2, co = Math.max(1, Math.floor(a.length / (maly ? 40 : 160))),
    na = p => [(p[0] - x0) * sk + dx, (p[1] - y0) * sk + dy].map(v => v.toFixed(1)), linia = l => "M" + l.filter((p, i) => i % co === 0 || i === l.length - 1).map(p => na(p).join(" ")).join("L");
  if (maly) return `<svg class="jmini" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${linia(a)}"/></svg>`;
  const [ex, ey] = na(a.at(-1)), [px, py] = na(a[0]);
  return `<svg class="jrys" viewBox="0 0 ${w} ${h}" aria-hidden="true">${b.length ? `<path class="stara" d="${linia(b)}"/>` : ""}<path class="ta" d="${linia(a)}"/><circle cx="${px}" cy="${py}" r="5"/><g transform="translate(${ex} ${
    ey})"><rect x="-9" y="-9" width="18" height="18" rx="3"/><path class="p" d="M-2.6 6V-5H1a3 3 0 0 1 0 6H-2.6"/></g></svg>`;
}
const obok = l => (l.some(j => j.pas === true) ? (l.some(j => j.tyl) ? _("ktoś jechał, otwierano też tylne drzwi") : _("ktoś jechał")) : l.every(j => j.pas === false) ? _("nikt") : "");
const kiedy = l => `${dzien(dzienJazdy(l[0]))}, ${l.map(j => godz(j.s)).slice(0, 3).join(", ")}`;
const wiersze = l => `<div class="panel"><dl class="audl">${l.filter(([, w]) => w).map(([k, w]) => `<div><dt>${k}</dt><dd>${w}</dd></div>`).join("")}</dl></div>`;

function kartaTrasy(x) {
  const inna = x.nogi.some(n => !n.droga), sp = x.spal, min = minut(razem(x.jazdy)), swoje = profil()?.l100, znana = !inna && x.trasa.nogi.find(n => podobienstwo(x.jazdy[0], n).s >= 0.7),
    znak = inna ? null : znana || (x.trasa.nogi[0] && odwroc(x.trasa.nogi[0]));
  return `<section class="jkarta"><div class="japlan"><small>${esc(kiedy(x.jazdy))}, ${km1(suma(x.jazdy))}</small><h3>${_("{gdzie}?", { gdzie: esc(wn(x.trasa.n)) })}</h3><p>${
    x.poziom === 3 ? _("Pewne: ta sama droga i to samo miejsce") : inna ? _("To samo miejsce, ale inna droga niż zwykle") : x.poziom === 2 ? _("Bardzo podobna droga") : _("Podobna droga, sprawdź")}</p>${
    rysunek(x.jazdy[0], znak, 320, 120)}${znak ? `<p class="leg"><b></b>${_("ta jazda")}<i></i>${_("zwykła droga")}</p>` : ""}</div>${wiersze([
    [_("Zakręty"), inna ? _("inne niż zwykle") : _("zgodne w {n}%", { n: Math.round(x.zgodnosc * 100) })],
    [_("Miejsce parkowania"), x.nogi.some(n => n.miejsce) ? _("to samo") : _("nieznane")],
    [_("Czas"), _("{n} min", { n: min }) + (sp && sp.min ? ", " + _("zwykle {n}", { n: sp.min }) : "")],
    [_("Spalanie"), sp?.l ? (sp.pewne ? _("{l} l, jak zwykle", { l: lb(sp.l, 1) }) : _("może {l} l, sprawdź", { l: lb(sp.l, 1) })) + (sp.obroty ? ", " + _("wyższe obroty niż zwykle") : "")
      : swoje ? _("{l} l z ustawień auta", { l: lb(swoje, 1) }) : ""],
    [_("Obok Ciebie"), obok(x.jazdy)]])}
  <div class="acts jacts"><button type="button" class="btn" id="jnie">${_("To coś innego")}</button><button type="button" class="btn pri" id="jtak">${_("Tak, dodaj")}</button></div></section>`;
}
const kartaWyjazdu = x => `<section class="jkarta"><div class="japlan"><small>${esc(dzien(dzienJazdy(x.jazdy[0])))} – ${esc(dzien(dzienJazdy(x.jazdy.at(-1))))}</small><h3>${esc(wn(x.w.n))}</h3><p>${
  ile(x.jazdy.length, "jazda", "jazdy", "jazd")}, ${km1(suma(x.jazdy))}</p></div>
  <div class="acts jacts"><button type="button" class="btn" id="jnie">${_("Osobno")}</button><button type="button" class="btn pri" id="jtak">${_("Dodaj jako jeden przejazd")}</button></div></section>`;
const wiersz = (j, wyb, dalej) => {
  const p = dalej && powrot(j, dalej) ? dalej : null;
  return `<button type="button" class="row jaz" data-j="${j.s}" aria-pressed="${wyb.has(j.s)}"><i class="pt" aria-hidden="true"></i><span class="m">${godz(j.s)}, ${_("{n} min", { n: minut(j.ms) })}${
    j.pas === true ? `<small>${_("ktoś jechał obok")}</small>` : ""}</span>${rysunek(j, null, 64, 34, true)}<span class="v">${km1(j.km)}</span></button>${
    p && wyb.has(j.s) && !wyb.has(p.s) ? `<button type="button" class="lk jpow" data-pj="${p.s}">${_("Zaznacz też powrót o {g}", { g: godz(p.s) })}</button>` : ""}`;
};

/* wyb = zaznaczone jazdy, ktora = która podpowiedź jest rozwinięta */
export function oknoJazd(wyb = new Set(), ktora = 0) {
  const { wyjazdy, znane, prywatne, reszta } = podzial(), podp = [...wyjazdy, ...znane], x = podp[ktora] || podp[0], dni = new Map(), wszystkie = czekaja(),
    zal = zbior().j.filter(j => j.st === 1 || j.st === 2).slice(-8).reverse();
  [...reszta].reverse().forEach(j => dni.set(dzienJazdy(j), [...(dni.get(dzienJazdy(j)) || []), j]));
  const nast = j => reszta[reszta.indexOf(j) + 1];
  okno({
    title: _("Jazdy"),
    body: `${kiedyAuto()}${x ? (x.w ? kartaWyjazdu(x) : kartaTrasy(x)) : ""}
    ${podp.length > 1 ? `<h3 class="jh">${_("Inne rozpoznane")}</h3><div class="panel">${podp.map((y, i) => (y === x ? "" : `<button type="button" class="row" data-kt="${i}"><span class="m">${
      y.w ? esc(wn(y.w.n)) : _("{gdzie}?", { gdzie: esc(wn(y.trasa.n)) })}<small>${esc(kiedy(y.jazdy))}</small></span><span class="v">${km1(suma(y.jazdy))}</span></button>`)).join("")}</div>` : ""}
    ${prywatne.length ? `<h3 class="jh">${_("Te trasy zwykle pomijasz")}</h3><div class="panel"><div class="para"><div class="row"><span class="m">${ile(prywatne.length, "jazda", "jazdy", "jazd")}, ${
      km1(suma(prywatne.flatMap(y => y.jazdy)))}<small>${esc(prywatne.map(y => kiedy(y.jazdy)).slice(0, 2).join("; "))}</small></span></div><button type="button" class="btn maly" id="jpry">${_("Pomiń")}</button></div></div>` : ""}
    ${reszta.length ? `<h3 class="jh">${podp.length || prywatne.length ? _("Pozostałe") : _("Zaznacz jazdy, które chcesz dodać")}</h3>${[...dni].map(([d, l]) => `<div class="jdzien">${esc(dzien(d))}</div><div class="panel">${
      l.map(j => wiersz(j, wyb, nast(j))).join("")}</div>`).join("")}` : wszystkie.length ? "" : `<p class="pusto">${_("Nie ma jazd do sprawdzenia")}</p>`}
    ${zal.length ? `<details class="ausurowe" id="jzal"><summary>${_("Ostatnio załatwione")}</summary><div class="panel">${zal.map(j => `<div class="para"><div class="row"><span class="m">${
      j.st === 1 ? esc(wn(j.n || "Przejazd")) : _("Pominięta")}<small>${esc(kiedy([j]))}, ${km1(j.km)}</small></span></div>${j.st === 2 ? `<button type="button" class="btn maly" data-pr="${j.s}">${_("Przywróć")}</button>` : ""}</div>`).join("")}</div></details>` : ""}
    <button type="button" class="btn jrokb" id="jrok">${_("Wszystkie jazdy i podsumowanie")}</button>`,
    foot: reszta.length ? `<button type="button" class="btn" id="jpom">${_("Pomiń")}</button><button type="button" class="btn${x ? "" : " pri"}" id="jdod"></button>` : ""
  });
  const wybrane = () => reszta.filter(j => wyb.has(j.s)), stopka = dlg.querySelector(".stopka .acts"),
    znow = (k = ktora) => { const y = dlg.scrollTop, otw = $("#jzal")?.open; oknoJazd(wyb, k); if (otw && $("#jzal")) $("#jzal").open = true; dlg.scrollTop = y; };
  const licz = () => { if (stopka) { stopka.hidden = !wybrane().length; $("#jdod").textContent = _("Dodaj {km}", { km: km1(suma(wybrane())) }); } };
  licz();
  dlg.querySelectorAll("[data-j]").forEach(b => (b.onclick = () => {
    const s = +b.dataset.j;
    if (!wyb.delete(s)) wyb.add(s);
    press(b, wyb.has(s));
    if (b.nextElementSibling?.matches(".jpow")) b.nextElementSibling.remove();
    const j = reszta.find(y => y.s === s), p = nast(j);
    if (wyb.has(s) && p && !wyb.has(p.s) && powrot(j, p)) {
      b.insertAdjacentHTML("afterend", `<button type="button" class="lk jpow" data-pj="${p.s}">${_("Zaznacz też powrót o {g}", { g: godz(p.s) })}</button>`);
      podepnijPowroty();
    }
    licz();
  }));
  const podepnijPowroty = () => dlg.querySelectorAll("[data-pj]").forEach(b => (b.onclick = () => { wyb.add(+b.dataset.pj); znow(); }));
  podepnijPowroty();
  dlg.querySelectorAll("[data-kt]").forEach(b => (b.onclick = () => { oknoJazd(wyb, +b.dataset.kt); }));
  dlg.querySelectorAll("[data-pr]").forEach(b => (b.onclick = () => { const j = zal.find(y => y.s === +b.dataset.pr); przywroc(j.s); oddajKm(j.km); render(); znow(); }));
  if (x) {
    $("#jtak").onclick = () => (x.w ? dodajWyjazd(x) : dodajTrase(x));
    $("#jnie").onclick = () => { nieTa(x.jazdy, x.w ? x.w.id : x.trasa.id); if (!x.w) x.jazdy.forEach(j => wyb.add(j.s)); render(); oknoJazd(wyb); };
  }
  if ($("#jpry")) $("#jpry").onclick = () => pomin(prywatne.flatMap(y => y.jazdy), wyb);
  if (stopka) {
    $("#jpom").onclick = () => pomin(wybrane(), new Set());
    $("#jdod").onclick = () => doPrzejazdu(wybrane(), {});
  }
  $("#jrok").onclick = () => rokForm();
  zapytajAuto(otwarte => { render(); if (otwarte && $("#jrok")) znow(); });
}
/* pominięte kilometry wracają do puli „do przypisania” */
const oddajKm = km => { const a = profil(); if (a?.roz >= 0) zapiszProfil({ roz: Math.max(0, a.roz - km) }); };
function pomin(l, wyb) {
  const byl = zbior(), roz = profil()?.roz;
  pominiete(l);
  przypisz(suma(l));
  render();
  oknoJazd(wyb);
  toast(_("Pominięte: {co}", { co: `${ile(l.length, "jazda", "jazdy", "jazd")}, ${km1(suma(l))}` }), _("Cofnij"), () => { zapiszZbior(byl); zapiszProfil({ roz }); render(); if (dlg.open && $("#jrok")) oknoJazd(); });
}

/* okno przejazdu wypełnione tym, co wiadomo z jazd; x: { cel, nazwa, osoby, l, lMoze, w, bezNauki } */
function doPrzejazdu(l, x, idCelu) {
  const c = cele(), t = c.find(y => y.id === idCelu) || c.find(y => y.id === biezacyPobyt()?.id) || c[0];
  if (!t) { $("#er").textContent = _("Utwórz wyjazd, żeby dodać przejazd"); return; }
  const pas = l.some(j => j.pas === true) ? true : l.every(j => j.pas === false) ? false : undefined, podp = x.l || x.lMoze?.l;
  dlg.close();
  rideForm(t, null, {
    ...x, km: suma(l), dt: dzienJazdy(l.at(-1)), pas, osoby: pas === false ? ["me"] : x.osoby,
    po(km, id) {
      przypisz(km, id);
      /* pobyt mógł się w oknie zmienić, a przejazd bez ceny czeka jako szkic i celu nauczy się później */
      const d = S.trips.find(y => y.costs.some(z => z.id === id)), k = d?.costs.find(z => z.id === id);
      dodane(l, { id, t: d?.id, w: x.bezNauki ? "" : k?.w, l: k?.fu?.l, pot: k?.fu?.l === podp });
      render();
    }
  }, x.w);
  if (c.length > 1 && !x.w) {
    dlg.querySelector(".gora").insertAdjacentHTML("afterend", `<div class="gdzie"><label for="gd">${_("Dodajesz do")}</label><select id="gd">${
      c.map(y => `<option value="${esc(y.id)}"${y.id === t.id ? " selected" : ""}>${esc(wn(y.name))}</option>`).join("")}</select></div>`);
    $("#gd").onchange = e => doPrzejazdu(l, x, e.target.value);
  }
}
function dodajTrase({ jazdy, trasa, spal }) {
  const c = trasa.c;
  doPrzejazdu(jazdy, {
    nazwa: trasa.n, osoby: trasa.sp, ...(c ? { cel: { n: wn(trasa.n), lat: c.lat, lng: c.lng, kraj: c.k } } : {}),
    ...(spal?.l ? (spal.pewne ? { l: spal.l } : { lMoze: { l: spal.l, co: spal.tempo > 0 ? _("na tej trasie, dziś wolniej niż zwykle") : _("na tej trasie") } }) : {})
  }, trasa.t);
}
const dodajWyjazd = ({ jazdy, t, w }) => doPrzejazdu(jazdy, { nazwa: w.n, w, bezNauki: true, osoby: w.ppl }, t.id);

export function rokForm(r) {
  const l = zbior().j, lat = lata(l), rr = r || lat[0], x = rr && rok(l, rr), naj = x && Math.max(...x.mies, 1), nazwaM = i => new Date(2026, i, 15).toLocaleDateString(LOC, { month: "short" });
  okno({
    title: _("Jazdy, {rok}", { rok: rr || new Date().getFullYear() }),
    body: x ? `${lat.length > 1 ? `<div class="chips">${lat.map(y => `<button type="button" class="chip" data-rok="${y}" aria-pressed="${y === rr}"><span>${y}</span></button>`).join("")}</div>` : ""}
    <div class="auwidok jrokw"><div class="auliczby"><div><b>${lb(x.km, 0)} km</b><span>${ile(x.ile, "jazda", "jazdy", "jazd")}</span></div><div><b>${lb(x.ms / 36e5, 0)} h</b><span>${_("za kierownicą")}</span></div>${
      x.wiadomo ? `<div><b>${Math.round((100 * x.zKims) / x.wiadomo)}%</b><span>${_("jazd z kimś obok")}</span></div>` : ""}</div>
      <div class="jmies" role="img" aria-label="${_("Kilometry w miesiącach")}: ${x.mies.map((v, i) => `${nazwaM(i)} ${lb(v, 0)}`).join(", ")}">${x.mies.map((v, i) =>
        `<div><em>${v >= 1 ? lb(v, 0) : ""}</em><i style="height:${v ? Math.max(3, (v / naj) * 100).toFixed(0) : 0}%"></i><span>${nazwaM(i)}</span></div>`).join("")}</div></div>
    ${x.cele.length ? `<h3 class="jh">${_("Najczęstsze cele")}</h3><div class="panel">${x.cele.map(c => `<div class="row"><span class="m">${esc(wn(c.n))}<small>${ile(c.ile, "przejazd", "przejazdy", "przejazdów")}</small></span><span class="v">${km1(c.km)}</span></div>`).join("")}</div>` : ""}
    <p class="jinfo">${_("Historia jazd i miejsca parkowania są tylko w tym telefonie. Adres, pod którym stoi auto, podaje serwis Photon (OpenStreetMap).")}</p>
    <button type="button" class="btn bad jrokb" id="jkas">${_("Usuń historię jazd")}</button>` : `<p class="pusto">${_("Auto nie przysłało jeszcze żadnych jazd")}</p>`
  });
  dlg.querySelectorAll("[data-rok]").forEach(b => (b.onclick = () => rokForm(b.dataset.rok)));
  if (x) $("#jkas").onclick = () => {
    const byl = zbior(), ost = byl.j.at(-1);
    /* ostatnia jazda zostaje bez śladu trasy: bez niej auto przysłałoby cały tydzień od nowa */
    zapiszZbior({ ...pusty(), j: ost ? [{ s: ost.s, ms: 0, od: ost.do, do: ost.do, km: 0, kr: 0.1, z: [], st: 3 }] : [] });
    dlg.close();
    render();
    toast(_("Historia jazd usunięta"), _("Cofnij"), () => { zapiszZbior(byl); render(); });
  };
}
