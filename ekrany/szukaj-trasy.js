/* Trasa z mapy: trasaForm() link z Google Maps albo cel z nazwy, wynikiForm() jazdy z auta najbardziej do niej podobne, do zatwierdzenia.
   Zapamiętana trasa podpowiada się przy następnych jazdach (trasy.js), niczego nie dolicza do kosztów. */
import { warianty } from "../droga.js";
import { zbior, zapiszZbior, dzienJazdy, nazwij, zapamietajTrase, ustalLustro } from "../jazdy.js";
import { t as _, ile } from "../jezyk.js";
import { czytajLink, rozwinLink } from "../link.js";
import { biezacyPobyt, dzien } from "../pobyt.js";
import * as ceny from "../stacje.js";
import { odcisk, odbij, szukajJazd } from "../trasa-mapy.js";
import { odwroc } from "../trasy.js";
import { okno, esc, wn, doZapisu, lb, $, dlg, toast, press } from "../ui.js";
import { godz, rysunek } from "./jazdy.js";
import { podpowiadaj, poleStartu, startem, zGps } from "./miejsca.js";
import { render } from "./widok.js";

const km1 = x => lb(x, 1) + "\u00a0km";
/* punkty z linku jako miejsca ze współrzędnymi; „twoja lokalizacja” to wybrany start */
async function zLinku(lk, start) {
  if (lk.url) lk = await rozwinLink(lk.url).catch(() => lk);
  if (lk.blad) throw new Error(lk.blad === "krotki" ? _("Nie udało się otworzyć skróconego linku. Spróbuj ponownie albo wklej długi adres z przeglądarki.") : _("W tym linku nie ma trasy, którą da się odczytać."));
  return Promise.all(lk.punkty.map(async p => {
    if (p.tu) return start;
    const krotka = (p.n || "").split(",")[0].trim().replace(/^(?:[A-Z]{1,2}-)?\d{4,5} (?=\p{L})/u, "").slice(0, 40);
    if (p.lat != null) return { n: krotka || (await ceny.najblizsze(p.lat, p.lng).catch(() => "")), lat: p.lat, lng: p.lng, kraj: "" };
    const w = (await ceny.dokladnie(p.n).catch(() => []))[0] || (await ceny.miejsca(p.n, start))[0];
    if (!w) throw new Error(_("Nie udało się znaleźć: {m}", { m: p.n }));
    return { n: String(w.n).slice(0, 40), lat: +w.lat, lng: +w.lng, kraj: w.kraj || "" };
  }));
}

export function trasaForm(wroc) {
  const dom = biezacyPobyt()?.dom || ceny.VADUZ;
  let start = dom, cel = null, trwa = false;
  okno({
    title: _("Trasa z mapy"),
    body: `<div class="szt"><div class="f"><label for="tq">${_("Dokąd albo link z Google Maps")}</label><input class="in" id="tq" type="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="8000" placeholder="${_("Miejscowość, adres albo sklep")}"><div id="tl"></div></div>
      <div id="dom">${poleStartu(_("Z"), dom)}</div></div><p class="jinfo" id="tst" role="status"></p>`,
    foot: `<button type="button" class="btn" id="twr">${_("Wróć")}</button><button class="btn pri" id="tsz">${_("Szukaj")}</button>`,
    submit: () => { szukaj(); return null; }
  });
  const q = $("#tq"), stan = x => { if ($("#tst")) $("#tst").textContent = x; }, blad = x => { if ($("#er")) $("#er").textContent = x; };
  /* przed podpowiadaj(): linku nie wysyłaj do wyszukiwarki miejsc */
  q.addEventListener("input", e => { cel = null; blad(""); if (czytajLink(q.value)) { e.stopImmediatePropagation(); stop(); } });
  const stop = podpowiadaj(q, $("#tl"), { blisko: () => start || dom, blad, wybrano: m => { cel = m; q.value = m.n; }, brak: _("Nie ma takiego miejsca") });
  const st = startem({
    dom: () => dom, teraz: () => start, wybrano: m => { start = m; }, ustaw: () => {},
    tutaj() { start = null; ceny.tutaj().then(m => { start = zGps(m); }, e => { start = dom; st.blad.textContent = e.message; }).finally(() => { if ($("#dom-n")) st.pokaz(); }); }
  });
  $("#twr").onclick = wroc;
  async function szukaj() {
    const x = q.value.trim(), lk = czytajLink(x), jest = () => q.isConnected && dlg.open;
    if (trwa) return;
    if (!x) return blad(_("Wpisz cel albo wklej link"));
    if (!start) return blad(_("Jeszcze szukam położenia"));
    trwa = true; blad(""); stop(); $("#tsz").disabled = true;
    try {
      stan(_("Wyznaczam drogę…"));
      const p = lk ? await zLinku(lk, start) : [start, cel || (await ceny.miejsca(x, start))[0]];
      if (!p.at(-1)) throw new Error(_("Nie udało się znaleźć: {m}", { m: x.slice(0, 40) }));
      const k = p.at(-1), w = (await warianty(p[0], k, p.slice(1, -1))).map(r => odcisk(r.pts, r.km)).filter(Boolean);
      if (jest()) await wynikiForm({ n: k.n || "", c: { lat: +(+k.lat).toFixed(4), lng: +(+k.lng).toFixed(4), k: k.kraj || "" }, warianty: w }, wroc);
    } catch (e) { if (jest()) blad(e.message); }
    finally { trwa = false; if (jest()) { stan(""); $("#tsz").disabled = false; } }
  }
}

/* trasa: { n, c, warianty, zapisana }; warianty nowej są z mapy (skręt w lewo dodatni), zapisanej już tak, jak liczy auto */
export async function wynikiForm({ n, c, warianty: w, zapisana }, wroc) {
  const gdzie = $("#tst"), jazdy = zbior().j.filter(j => j.z?.length > 8 && w.some(x => Math.min(x.km, j.km) >= 0.45 * Math.max(x.km, j.km))).slice(-800);
  const licz = async wz => {
    const l = [];
    for (let i = 0, t = performance.now(); i < jazdy.length; i++) {
      l.push(...szukajJazd([jazdy[i]], wz, 0.55));
      /* oddaj ekran co chwilę, żeby aplikacja nie zamarła przy długiej historii */
      if (performance.now() - t > 40) { if (gdzie?.isConnected) gdzie.textContent = _("Porównuję z jazdami: {i} z {n}", { i: i + 1, n: jazdy.length }); await new Promise(r => setTimeout(r)); t = performance.now(); }
    }
    return l.sort((a, b) => b.s - a.s || b.j.s - a.j.s);
  };
  const g = zapisana ? 1 : ustalLustro(w);
  let wz = g === -1 ? w.map(odbij) : w, l = await licz(wz);
  /* zwrotu skrętu jeszcze nie znamy: pokaż ten, który pasuje lepiej */
  if (!g) { const wo = w.map(odbij), lo = await licz(wo); if ((lo[0]?.s || 0) > (l[0]?.s || 0)) { wz = wo; l = lo; } }
  if (!dlg.open || (gdzie && !gdzie.isConnected)) return;
  l = l.slice(0, 30);
  const wyb = new Set(l.filter(x => x.cala && x.j.st !== 1).map(x => x.j.s));
  let pokazana = l[0];
  const rys = () => { const x = pokazana; return x ? rysunek(x.j, x.wr ? odwroc(wz[x.nr]) : wz[x.nr], 320, 150) + `<p class="leg"><b></b>${_("ta jazda")}<i></i>${_("trasa")}</p>` : rysunek(wz[0], null, 320, 150); };
  const opis = () => (pokazana ? _("{kiedy}: wspólne {n}% drogi", { kiedy: dzien(dzienJazdy(pokazana.j)) + ", " + godz(pokazana.j.s), n: Math.round(pokazana.s * 100) }) : _("Nie ma jeszcze podobnej jazdy. Zapamiętaj trasę, a podpowiem ją następnym razem."));
  okno({
    title: _("Podobne jazdy"),
    body: `<div class="japlan"><small>${w.length > 1 && !zapisana ? _("{km}, sprawdzone drogi: {n}", { km: km1(w[0].km), n: w.length }) : km1(w[0].km)}</small><h3>${esc(wn(n)) || _("Trasa")}</h3><p id="wop">${esc(opis())}</p><div id="wrys">${rys()}</div></div>
    ${l.length ? `<h3 class="jh">${zapisana ? _("Najbardziej podobne") : _("Zaznacz te, które były tą trasą")}</h3><div class="panel">${l.map(({ j, s, wr, miejsce }) => `<button type="button" class="row jaz" data-w="${j.s}" ${zapisana ? "" : `aria-pressed="${wyb.has(j.s)}"`}>${
      zapisana ? "" : '<i class="pt" aria-hidden="true"></i>'}<span class="m">${esc(dzien(dzienJazdy(j)))}, ${godz(j.s)}<small>${[wr ? _("powrót") : "", km1(j.km), miejsce ? _("to samo miejsce") : "", j.n ? esc(wn(j.n)) : ""].filter(Boolean).join(", ")}</small></span>${
      rysunek(j, null, 64, 34, true)}<span class="v">${Math.round(s * 100)}%</span></button>`).join("")}</div>` : ""}
    ${zapisana ? "" : `<div class="f jnaz"><label for="wn">${_("Nazwa trasy")}</label><input class="in" id="wn" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(wn(n))}"></div>`}`,
    foot: `<button type="button" class="btn" id="wwr">${_("Wróć")}</button>${zapisana ? "" : `<button class="btn pri" id="wza">${_("Zapamiętaj trasę")}</button>`}`,
    submit: () => { if (!zapisana) zapisz(); return null; }
  });
  $("#wwr").onclick = wroc;
  dlg.querySelectorAll("[data-w]").forEach(b => (b.onclick = () => {
    const s = +b.dataset.w;
    pokazana = l.find(x => x.j.s === s);
    if (!zapisana) { if (!wyb.delete(s)) wyb.add(s); press(b, wyb.has(s)); }
    $("#wrys").innerHTML = rys();
    $("#wop").textContent = opis();
  }));
  function zapisz() {
    const nz = doZapisu($("#wn").value.trim().slice(0, 60)), byl = zbior(), zazn = l.filter(x => wyb.has(x.j.s));
    if (!nz) { $("#er").textContent = _("Wpisz nazwę trasy"); return; }
    /* droga, którą już jechałeś, zapamiętuje się z auta, dokładniej niż z mapy */
    const mapy = w.filter((x, i) => !zazn.some(y => y.cala && y.nr === i));
    if (!zazn.some(x => x.cala)) zapamietajTrase(nz, c, mapy);
    /* dodany przejazd ma nazwę ze swojego wpisu */
    zazn.filter(x => x.j.st !== 1).reverse().forEach(x => nazwij(x.j.s, nz, c, x.wr));
    render();
    wroc();
    toast(zazn.length ? _("Zapamiętane: {gdzie}, {ile}", { gdzie: wn(nz), ile: ile(zazn.length, "jazda", "jazdy", "jazd") }) : _("Zapamiętane: {gdzie}", { gdzie: wn(nz) }), _("Cofnij"), () => { zapiszZbior(byl); render(); if (dlg.open) wroc(); });
  }
}
