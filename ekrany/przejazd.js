/* Okno przejazdu w pobycie: rideForm(t, c); trasa, cena litra i pasażerowie wpisują się same. */
import { profil, przypisz, oddaj } from "../auto.js";
import { doucz } from "../jazdy.js";
import { r2, fuelCost, num, SYM } from "../calc.js";
import { moje } from "../droga.js";
import { t as _, J } from "../jezyk.js";
import { CELE } from "../miejsca.js";
import { ostatniePaliwo, nowsze, jazda } from "../pobyt.js";
import * as ceny from "../stacje.js";
import { T, ustawNowych, nowi, S, save } from "../stan.js";
import { today, wn, okno, esc, inp, doZapisu, $, dlg, lb, fmt, cenaL, press, uid, toast } from "../ui.js";
import { IK } from "../znaki.js";
import { mapaPaliw } from "./ceny.js";
import { powtorz } from "./powtorz.js";
import { zapiszSzkic, usunSzkic, skasujSzkic } from "./szkice.js";
import { render } from "./widok.js";
import { rachunek } from "./rachunek.js";
import { kmMiedzy, poleStartu, doCzasu, kursCHF, toSamo, podpowiadaj, drogowskaz, zGps, startem } from "./miejsca.js";
import {
  sklady, grupa, ekran, poleSkladow, poleOsob, poleDaty, poleWyjazdu, stopka, polaTrasy, zapiszKoszt, zapytajOLicznik, opisTrasy, rate, kwoty,
  wybor, skladyKlik, poOsobie
} from "./pola.js";

/* przejazd: cel, pasażerowie, „Dodaj”. Start to miejsce, w którym jesteś (nie jest zapisywany). Kilometry i cena wpisują się same, ale nigdy na to, co wpisano ręcznie.
   Prowadzisz i płacisz Ty, chyba że zmienisz to niżej. zAuta = { km, dt, po }: kilometry i dzień z licznika, po(km, id) po zapisie;
   z listy jazd także { cel, nazwa, osoby, l, lMoze: { l, co }, pas }: rozpoznany cel, ostatni skład, spalanie, czy ktoś siedział obok. w = krótki wyjazd w pobycie,
   s = szkic z „Do dokończenia”. */
export function rideForm(t, c, zAuta, w, s) {
  const op = ostatniePaliwo(), fu = c ? c.fu : null, cu0 = c ? c.cu : op ? op.cu : t.cur,
    znani = l => l.filter(p => p === "me" || S.ppl.some(x => x.id === p)),
    by = new Set([c ? c.by : (s && znani([s.by])[0]) || "me"]), sel = new Set(c ? c.sp : s ? znani(s.sp) : zAuta?.osoby?.length ? znani(zAuta.osoby) : w ? w.ppl : t.mies ? ["me"] : t.ppl), sk = sklady(t), stale = new Map(), odKiedy = () => ceny.pamiec().start[t.id] || 0,
    dom = () => (T(t.id) || t).dom || ceny.VADUZ;
  /* stałe trasy: najczęstsze pierwsze, kilometry z ostatniego razu */
  [...t.costs].sort(nowsze).filter(jazda)
    .forEach(x => {
      const n = x.w.toLowerCase(), y = stale.get(n);
      const w1 = x.fu.r ? r2(x.fu.km / 2) : x.fu.km;
      if (y) { y.n++; y.c ||= x.fu.c; y.zn.push({ km: w1, at: x.at }); }
        else stale.set(n, { w: x.w, km: x.fu.km, r: !!x.fu.r, c: x.fu.c, zn: [{ km: w1, at: x.at }], n: 1 });
    });
  const wlasne = [...stale.values()].sort((a, b) => b.n - a.n).slice(0, 6),
    /* kafelki: własne trasy, potem gotowe cele, których wśród nich nie ma */
    tr = [...wlasne, ...CELE.filter(m => !wlasne.some(x => x.w.toLowerCase() === m.n.toLowerCase() || (x.c && kmMiedzy(x.c, m) < 1.5)))
      .map(m => ({ w: m.n, c: { lat: m.lat, lng: m.lng, k: m.kraj }, nowy: true }))],
    zwykle = by.has("me") && sel.has("me");
  ustawNowych([]);
  const g = grupa(t, [...sel, ...by]);
  const dni = op ? Math.round((Date.parse(today()) - Date.parse(op.dt)) / 864e5) : 0,
    zapas = c ? { typ: "zapis", cena: fu.p, cu: c.cu } : op ? { typ: "ost", cena: op.fu.p, cu: op.cu } : null;
  let rt = c ? !!fu.r : true, skadJ = null /* start; null = jeszcze szuka położenia */, nrS = 0, rodzaj = ceny.pamiec().rodzaj,
    cel = fu && fu.c ? { n: wn(c.w), lat: fu.c.lat, lng: fu.c.lng, kraj: fu.c.k } : null, cena = zapas,
    /* wpisane ręcznie w tym oknie; wyczyszczenie pola oddaje je z powrotem automatowi */
    reczne = { km: false, l: !!c, p: false, cu: false, a: !!c && Math.abs(c.a - fuelCost(fu.km, fu.l, fu.p)) > 0.005, fr: false },
    szuka = { km: false, p: false }, nr = { km: 0, p: 0, pole: 0 }, zMapy = 0, czeka = false, szczegoly = false;
  okno({
    title: c ? _("Edytuj przejazd") : _("Przejazd"),
    body: `${c || zAuta || s ? "" : `<div class="pow" id="powt"></div>`}${ekran(c, cu0, `<div class="pod" id="su"></div>`)}
    <div class="rach" id="rach"></div>
    ${poleWyjazdu}<div id="dom"${c ? " hidden" : ""}>${poleStartu(_("Z"), c ? dom() : null)}</div>
    <div class="f dokad0"><label for="cw">${_("Dokąd")}</label><div class="zx"><input class="in" id="cw" maxlength="60" placeholder="${_("Wybierz albo wpisz")}" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" enterkeyhint="done" value="${c
      ? esc(wn(c.w)) : ""}"><button type="button" class="ib" id="cwx" aria-label="${_("Inny cel")}">${IK.zamknij}</button></div><div id="cp"></div>
    <div id="cel"><div class="cele rzad" id="ct" role="group" aria-label="${_("Gotowe cele")}"></div></div></div>
    <div class="kmy"><div><label for="fk" id="fkl"></label><input class="in" id="fk" inputmode="decimal" value="${fu
      ? inp(rt ? r2(fu.km / 2) : fu.km) : zAuta ? inp(zAuta.km) : ""}"></div><div><label for="fl">${
      _("Spalanie, l/100 km").replace("100 km", "100\u00a0km")
      }</label><input class="in" id="fl" inputmode="decimal" placeholder="${_("np. {x}", { x: inp(6.5) })}" value="${fu ? inp(fu.l) : ""}"></div></div>
    <div class="spal" id="fls"${c ? " hidden" : ""}></div>
    <div class="kme" id="ke" role="status"></div><button type="button" class="lk" id="kz" hidden></button>
    <button type="button" class="przel" id="ft" aria-pressed="${rt}"${zAuta ? " hidden" : ""}><span>${_("Tam i z powrotem")}</span><i></i></button>
    <div class="cenad"><div class="cg" id="cg0"><div id="px"></div><div class="cl"><button type="button" class="lk" id="fb" aria-expanded="false" aria-label="${_("Zmień cenę litra")}">${_("Zmień")}</button><button type="button" class="lk" id="fc">${_("Ceny paliw")}</button></div><div id="ps0" role="status"></div></div>
      <div class="rp" id="rp" role="group" aria-labelledby="rp0"><p id="rp0">${_("Jakie paliwo?")}</p><button type="button" class="btn" data-y="p">${_("Benzyna")}</button><button type="button" class="btn" data-y="d">${_("Diesel")}</button></div></div>
    <div class="por"><span id="po"></span><button type="button" class="lk" id="oc" hidden>${_("Odśwież cenę")}</button></div>
    <div class="f" id="fpw" hidden><label for="fp" id="fpl">${_("Cena litra")}</label><input class="in" id="fp" inputmode="decimal" value="${zapas
      ? inp(zapas.cena) : ""}"></div>
    <div class="f"><div class="lb" id="lb2">${_("Kto jedzie z Tobą")}</div>${zAuta && typeof zAuta.pas === "boolean" ? `<p class="zauta">${
      zAuta.pas ? _("Auto: ktoś siedział obok Ciebie") : _("Auto: nikt nie siedział obok Ciebie")}</p>` : ""}${poleSkladow(sk)}${poleOsob("cq", "lb2")}</div>
    <div class="zwin" id="pz"${zwykle ? ""
      : " hidden"}><span>${_("Płacisz Ty")}</span><button type="button" class="lk" id="pb" aria-label="${_("Zmień, kto płaci")}">${_("Zmień")}</button></div>
    <div id="pw"${zwykle ? " hidden"
      : ""}><div class="f"><div class="lb" id="lb1">${_("Kto zapłacił")}</div>${poleOsob("cb",
      "lb1")}</div><button type="button" class="przel" id="pj" aria-pressed="${sel.has("me")}"><span>${_("Koszt dzielę też na siebie")}</span><i></i></button></div>
    ${poleDaty(c, s?.dt || zAuta?.dt)}`,
    foot: s ? `<button type="button" class="btn bad" id="us">${_("Usuń")}</button>${stopka()}` : stopka(c),
    submit: () => {
      pq.dopisz();
      pb.dopisz();
      /* „Dodaj” w trakcie szukania: zapisz, gdy tylko przyjdą kilometry i cena */
      if (szuka.km || szuka.p) { czekaj(true); return null; }
      const [km, l, p] = polaTrasy(rt), popraw = (el, tx) => { sum(); el.focus(); naPozniej(); return tx; };
      if (!(km > 0)) return popraw(fk, _("Wpisz kilometry"));
      if (!(l > 0)) return popraw(fl, _("Wpisz, ile paliło auto"));
      if (!(p > 0)) { szczegoly = true; return popraw(fp, _("Wpisz cenę litra")); }
      const o = k.wpis(doZapisu(cw.value.trim()) || "Przejazd");
      if (typeof o === "string") return o;
      o.by = [...by][0];
      o.sp = g.ids.filter(x => sel.has(x));
      if (!o.sp.length) { naPozniej(); return _("Zaznacz, kto jedzie"); }
      if (s) o.id = s.id;
      o.fu = { km, l, p, ...(rt ? { r: 1 } : {}), ...(cel ? { c: { lat: cel.lat, lng: cel.lng, k: cel.kraj || "" } } : {}) };
      S.fuel = { l };
      if (c) return zapiszKoszt(t, o);
      const zLicznika = zAuta && (id => zAuta.po(km, id)), mial = s && profil()?.wpisy?.[s.id],
        koniecSzkicu = () => { usunSzkic(s.id); render(); };
      if (s) return zapiszKoszt(t, o, () => { koniecSzkicu(); if (mial) doucz(s.id, o.w, l, t.id); else zapytajOLicznik(t, o); }, id => { if (mial) przypisz(oddaj(s.id), id); koniecSzkicu(); });
      return zapiszKoszt(t, o, zLicznika || (() => zapytajOLicznik(t, o)), zLicznika);
    }
  });
  /* pola tego okna: po otwarciu następnego są odłączone i spóźniona odpowiedź nic już nie wpisze */
  const [cw, fk, fl, fp, cc, ca] = ["#cw", "#fk", "#fl", "#fp", "#cc", "#ca"].map($), dodaj = dlg.querySelector(".acts .pri"), zyje = () => fk.isConnected && dlg.open;

  /* czegoś brakuje i nie wiadomo ile: zostaw szkic zamiast wpisywać na oko. Kilometry z licznika od razu do niego należą */
  const naPozniej = () => {
    if (c || $("#pozniej")) return;
    dlg.querySelector(".acts").insertAdjacentHTML("beforebegin", `<button type="button" class="btn" id="pozniej">${_("Dokończę później")}</button>`);
    $("#pozniej").onclick = () => {
      pq.dopisz();
      pb.dopisz();
      const [km, l, p] = polaTrasy(rt), st = gdzieStart(), osoby = g.ids.filter(x => sel.has(x)), liczba = x => (x > 0 ? x : 0),
        x = {
          id: s?.id || uid(), t: t.id, tr: k.tr, dt: $("#cd").value || today(), w: doZapisu(cw.value.trim()), km: liczba(km), r: rt ? 1 : 0, l: liczba(l), p: liczba(p), cu: cc.value,
          by: [...by][0], sp: osoby, ...(cel ? { c: { lat: cel.lat, lng: cel.lng, k: cel.kraj || "" } } : {}), ...(st ? { skad: { n: st.n, lat: st.lat, lng: st.lng } } : {})
        };
      nowi.forEach(n => { if ((x.sp.includes(n.id) || x.by === n.id) && !S.ppl.some(y => y.id === n.id)) S.ppl.push(n); });
      if (!zapiszSzkic(x)) return;
      dlg.close();
      if (zAuta && km > 0) zAuta.po(km, x.id);
      save();
      toast(_("Czeka w „Do dokończenia”"));
    };
  };
  const gdzieStart = () => skadJ || (c ? dom() : null);
  const zKiedy = d => (d < 1 ? _("z dzisiaj") : d === 1 ? _("z wczoraj") : _("sprzed {n} dni", { n: d }));
  const skad = () => {
    if (szuka.p) return _("Szukam ceny…");
    if (!(num(fp.value) > 0)) return cel ? _("Nie udało się pobrać ceny, wpisz ją") : _("Wpisze się po wybraniu celu");
    if (reczne.p) return cena && cena.typ === "lista" ? cena.skad : _("wpisana ręcznie");
    if (cena.typ === "zapis") return _("zapisana cena");
    if (cena.typ === "ost") return _("ostatnia cena, {kiedy}", { kiedy: zKiedy(dni) });
    if (cena.typ === "moja") {
      const d = Math.round((Date.parse(today()) - Date.parse(new Date(cena.at - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))) / 864e5);
      return cena.skad + ", " + _("Twoja cena {kiedy}", { kiedy: zKiedy(d) });
    }
    return cena.typ === "stacja"
      ? (cena.st.m && cena.st.n.toLowerCase().includes(cena.st.m.toLowerCase()) ? cena.st.n : cena.skad) + ", " + _("dziś") : cena.skad + ", " + _("średnia z tygodnia");
  };
  /* jedno zdanie porównania z Liechtensteinem albo, gdy on wygrał, ze stacją przy celu */
  const porownanie = () => {
    if (szuka.p || reczne.p || !cena || !cena.inne) return "";
    const e = x => lb(x, 2, 2), eur = x => e(x) + "\u00a0€";
    if (cena.kraj === "LI" || cena.kraj === "CH") {
      const s = cena.inne.find(x => x.typ === "stacja") || cena.inne.find(x => x.kraj !== "LI" && x.kraj !== "CH"), o = s && eur(s.eur - cena.eur);
      return [cena.cu === "EUR" ? "" : _("czyli {eur}", { eur: eur(cena.eur) }),
        !s ? "" : s.typ === "stacja" && s.st.m ? _("taniej niż w {gdzie} o {o}", { gdzie: s.st.m, o })
          : _("taniej niż {co} o {o}", { co: s.skad, o })].filter(Boolean).join(", ");
    }
    const x = cena.inne.find(y => y.kraj === "LI") || cena.inne.find(y => y.kraj === "CH"), r = x && x.eur - cena.eur;
    return x ? `${x.skad} ${e(x.cena)}\u00a0${x.cu}${x.cu === "EUR" ? "" : ", " + _("czyli {eur}", { eur: eur(x.eur) })}: ${
      r < 0.005 ? _("tyle samo") : _("drożej o {o}", { o: eur(r) })}` : "";
  };
  const sum = () => {
    const a = num(ca.value), cu = cc.value, zl = SYM[cu] || cu, [km, l, p] = polaTrasy(rt), wyl = km > 0 && l > 0 && p > 0 ? fuelCost(km, l, p) : 0;
    $("#su").textContent = !(km > 0) ? "\u00a0"
      : [opisTrasy(km, l), a > 0 && sel.size > 1 ? poOsobie(a, sel.size, cu) : "",
      reczne.a && wyl && Math.abs(wyl - a) > 0.005 ? _("z trasy {a}", { a: fmt(Math.round(wyl * 100), cu) }) : ""].filter(Boolean).join(", ");
    $("#px").innerHTML = `${
      p > 0 ? cenaL(p, _("{cu} za litr", { cu: esc(zl) })).replace("</sup>", `</sup><em>${esc(zl)}</em>`)
        : `<span class="cena brak" aria-hidden="true">–${J === "en" ? "." : ","}––</span>`}`;
    $("#ps0").textContent = skad();
    rachunek($("#rach"), { km, l, p, a, cu, n: sel.size, skad: skad() });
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
  /* dotknięcie wiersza rachunku: popraw tę liczbę */
  $("#rach").onclick = e => {
    const id = e.target.closest("[data-r0]")?.dataset.r0;
    if (!id) return;
    if (id === "fp") { szczegoly = true; sum(); }
    const el = id === "cq" ? $("#cq button") : $("#" + id);
    el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
    el.select?.();
  };
  /* kwota = kilometry × spalanie × cena, chyba że wpisano ją ręcznie */
  const policz = () => {
    const [km, l, p] = polaTrasy(rt);
    if (!reczne.a) ca.value = km > 0 && l > 0 && p > 0 ? inp(fuelCost(km, l, p)) : "";
    sum();
  };
  const czekaj = on => {
    czeka = on;
    dodaj.disabled = on;
    dodaj.textContent = on ? (!gdzieStart() ? _("Szukam położenia…") : szuka.p ? _("Szukam ceny…") : _("Liczę trasę…")) : c ? _("Zapisz") : _("Dodaj");
  };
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
  /* spalania nie zgadujemy: samo wpisuje się tylko to z „Moje auto”; bez niego okno pyta, a poprzednie są do dotknięcia */
  let pytanie = "";
  const ustalSpalanie = () => {
    if (reczne.l) return;
    const w = doZapisu(cw.value.trim()).toLowerCase(), swoje = profil()?.l100,
      x = w && S.trips.flatMap(y => y.costs.filter(jazda)).sort(nowsze).find(y => (cel && y.fu.c ? kmMiedzy(y.fu.c, cel) < 1.5 : y.w.toLowerCase() === w)),
      ost = zAuta?.lMoze ? 0 : op ? op.fu.l : S.fuel?.l, przycisk = (l, co) => `<button type="button" class="btn" data-l="${l}"><b>${inp(l)}</b> ${co}</button>`;
    fl.value = swoje && !zAuta?.lMoze ? inp(swoje) : "";
    const html = swoje && !zAuta?.lMoze ? `<p>${_("Spalanie Twojego auta")}</p>` : `<p id="flq">${_("Ile paliło auto?")}</p>${x || ost || zAuta?.lMoze ? `<div role="group" aria-labelledby="flq">${zAuta?.lMoze ? przycisk(zAuta.lMoze.l, zAuta.lMoze.co) : ""}${
      x && x.fu.l !== zAuta?.lMoze?.l ? przycisk(x.fu.l, _("ostatnio do tego celu")) : ""}${ost && ost !== x?.fu?.l ? przycisk(ost, _("ostatnio")) : ""}</div>` : ""}`;
    /* bez zmiany nie rysuj: wyjście z pola nie może zabrać przycisku spod palca */
    if (html !== pytanie) $("#fls").innerHTML = pytanie = html;
  };
  const bezPytania = () => { $("#fls").textContent = pytanie = ""; };
  $("#fls").onclick = e => {
    const l = e.target.closest("[data-l]")?.dataset.l;
    if (!l) return;
    fl.value = inp(+l);
    reczne.l = true;
    bezPytania();
    policz();
    $("#ft").focus({ preventScroll: true });
  };
  const przerwijKm = () => { nr.km++; szuka.km = false; fk.placeholder = ""; $("#ke").textContent = ""; },
    przerwijCene = () => { nr.p++; nr.pole++; szuka.p = false; };

  const zmiana = () => { znacz(); press($("#pj"), sel.has("me")); sum(); },
    k = kwoty(t, c, () => sum(), true, w),
    pq = wybor("cq", g, sel, { bezeMnie: true, zmiana }),
    pb = wybor("cb", g, by, { jeden: true, zmiana: () => sum() }),
    znacz = skladyKlik(sk, g, sel, zmiana);
  ca.oninput = () => { reczne.a = !!ca.value.trim(); sum(); };
  ca.onblur = () => { if (!reczne.a) policz(); };
  fk.oninput = () => { przerwijKm(); reczne.km = !!fk.value.trim(); policz(); gotowe(); };
  fl.oninput = () => { reczne.l = !!fl.value.trim(); if (reczne.l) bezPytania(); policz(); };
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
  $("#rp").onclick = e => {
    const b = e.target.closest("[data-y]");
    if (b) { rodzaj = b.dataset.y; ceny.zapamietaj({ rodzaj }); if (cel) szukajCeny(); sum(); if (!(num(fl.value) > 0)) fl.focus(); }
  };
  $("#fb").onclick = e => { szczegoly = !szczegoly; e.currentTarget.setAttribute("aria-expanded", szczegoly); sum(); if (szczegoly) { fp.focus(); fp.select(); } };
  $("#oc").onclick = () => { reczne.p = reczne.cu = false; szukajCeny(); };
  let znane = "";
  $("#fc").onclick = () => {
    znane = JSON.stringify(moje(rodzaj));
    mapaPaliw({ cel, dom: gdzieStart() || dom(), l100: num(fl.value),
      uzyj: (p, cu, s, km) => {
        if (km && !reczne.km) { przerwijKm(); reczne.km = true; fk.value = inp(km); }
        przerwijCene();
        reczne.p = reczne.cu = true;
        cena = { typ: "lista", skad: s };
        k.waluta(cu);
        fp.value = inp(p);
        policz();
        gotowe();
      } });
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
  $("#ct").innerHTML = tr.map((x, i) => drogowskaz(`data-r="${i}"`, wn(x.w), x.nowy ? x.c.k : lb(r2(x.km), 2) + " km")).join("");
  $("#ct").onclick = e => {
    const b = e.target.closest("[data-r]"), x = b && tr[b.dataset.r];
    if (!x) return;
    stopCel();
    przerwijKm();
    przerwijCene();
    zMapy = 0;
    if (!x.nowy && !zAuta) { rt = x.r; press($("#ft"), rt); }
    if (!reczne.p) { cena = zapas; naPole(); }
    if (x.c) return naCel({ n: wn(x.w), lat: x.c.lat, lng: x.c.lng, kraj: x.c.k }, x.zn);
    /* stara trasa bez miejsca na mapie: kilometry z ostatniego razu */
    cel = null;
    cw.value = wn(x.w);
    if (!reczne.km) fk.value = inp(x.zn[0].km);
    /* kafelek bez miejsca: kilometry z licznika zostają */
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
      try {
        const p = await doCzasu(ceny.tutaj(), 8000);
        m = kmMiedzy(p, dom()) < 1.5 ? dom() : zGps(p);
      } catch (e) { m = dom(); blad = e.message === "czas" ? _("Nie udało się ustalić położenia") : e.message; }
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
  if (zAuta) {
    rt = false;
    reczne.km = true;
    if (zAuta.l > 0) { fl.value = inp(zAuta.l); reczne.l = true; }
  }
  if (!c) ustalSpalanie();
  if (zAuta?.l > 0) $("#fls").innerHTML = `<p>${_("Zwykle na tej trasie, popraw, jeśli było inaczej")}</p>`;
  if (zAuta?.nazwa) cw.value = wn(zAuta.nazwa);
  if (zAuta?.cel) naCel(zAuta.cel);
  /* kilometry, spalanie i ostatnia cena już są: kwota od razu */
  if (zAuta) policz();
  if (s) {
    $("#us").onclick = () => { dlg.close(); skasujSzkic(s); };
    rt = !!s.r;
    press($("#ft"), rt);
    if (by.has("me") === false) $("#pb").click();
    k.waluta(s.cu);
    if (s.km > 0) { fk.value = inp(rt ? r2(s.km / 2) : s.km); reczne.km = true; }
    if (s.l > 0) { fl.value = inp(s.l); reczne.l = true; bezPytania(); }
    if (s.p > 0) { cena = null; fp.value = inp(s.p); reczne.p = reczne.cu = true; }
    naStart(s.skad || dom());
    cw.value = wn(s.w);
    if (s.c) naCel({ n: wn(s.w), lat: s.c.lat, lng: s.c.lng, kraj: s.c.k });
    policz();
  }
  if (!c && !zAuta && !s) powtorz(t, $("#powt"), {
    start: dom(), rodzaj, tr: () => k.tr,
    /* bez dzisiejszej ceny wypełnia formularz tym przejazdem; resztę widać i można wpisać */
    nieUda: x => {
      sel.clear();
      x.sp.forEach(p => sel.add(g.wez(p)));
      by.clear();
      by.add(g.wez(x.by));
      if (x.by !== "me") $("#pb").click();
      g.rysuj();
      zmiana();
      rt = !!x.fu.r;
      press($("#ft"), rt);
      fk.value = inp(rt ? r2(x.fu.km / 2) : x.fu.km);
      reczne.km = true;
      naCel({ n: wn(x.w), lat: x.fu.c.lat, lng: x.fu.c.lng, kraj: x.fu.c.k });
      fl.value = inp(x.fu.l);
      reczne.l = true;
      bezPytania();
      policz();
      $("#er").textContent = _("Nie udało się pobrać ceny, wpisz ją");
    }
  });
  sum();
  if (!c) { kursCHF(); k.pobierz(); if (!s) poloz(); }
}
