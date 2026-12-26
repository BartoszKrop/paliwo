/* Lista cen paliw (pricesForm) i wejście do mapy (mapaPaliw, która doczytuje mapa/mapa.js dopiero przy otwarciu). */
import { stacjeDE, klucz as kluczDE } from "../de.js";
import { stacjeNK, klucz as kluczNK, NK } from "../nk.js";
import { granice, krajPunktu } from "../droga.js";
import { t as _ } from "../jezyk.js";
import { kiedy } from "../mapa/format.js";
import * as ceny from "../stacje.js";
import { esc, okno2, $, dlg2, dlg, lb, cenaL, date, press, inp } from "../ui.js";
import { IK } from "../znaki.js";
import { podpowiadaj, kursCHF } from "./miejsca.js";

const NAKLEJKA = { AT: "A", DE: "D", IT: "I", SI: "SLO", HU: "H", FR: "F", BE: "B", LU: "L", SE: "S", ES: "E", LI: "FL" };
const naklejka = k => `<span class="naklejka" aria-hidden="true">${esc(NAKLEJKA[k] || k)}</span>`;
const zew = (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`;
/* stacje z listy zostają w telefonie na tydzień, żeby były bez zasięgu; danych Tankerkönig nie wolno zapisywać, te żyją tylko w karcie */
const LISTA = "paliwo.lista", swiezeStacje = new Map();
const zapisane = () => { try { return JSON.parse(localStorage.getItem(LISTA)) || []; } catch { return []; } };
const zachowaj = x => {
  const l = [x, ...zapisane().filter(y => y.k !== x.k && Date.now() - y.kiedy < 7 * 864e5)].slice(0, 8);
  try { localStorage.setItem(LISTA, JSON.stringify(l)); } catch {}
};
/* ostatnie zapamiętane dla tego miejsca; „Blisko mnie” rzadko trafia w ten sam punkt, więc liczy się też punkt do ok. 2 km */
const pamietane = (m, rodzaj, k) => swiezeStacje.get(k) || zapisane().find(x => x.k === k)
  || zapisane().find(x => { const [lat, lng, r] = x.k.split(","); return r === rodzaj && Math.hypot(lat - m.lat, (lng - m.lng) * 0.68) < 0.018; });
/* czyje ceny dla tego miejsca: Niemcy z Tankerkönig, dalej nakordoni, a bez klucza i w pozostałych krajach Austria */
const zrodloDla = async m => {
  const austria = { pytaj: ceny.stacje, obce: false };
  if (!kluczDE() && !kluczNK()) return austria;
  const k = krajPunktu(await granice().catch(() => ({})), [m.lng, m.lat]);
  if (k === "DE" && kluczDE()) return { pytaj: stacjeDE, obce: true, nietrwale: true };
  return NK[k] && kluczNK() ? { pytaj: (lat, lng, r) => stacjeNK(lat, lng, r, k), obce: true } : austria;
};
/* uzyj(cena, waluta, skąd): tylko gdy okno otwarto z wpisu; cel = miejsce wybrane w przejeździe */
function pricesForm(uzyj, cel) {
  let { rodzaj, miejsce } = ceny.pamiec(), kraje = null, kurs = null, seq = 0;
  if (cel) miejsce = { n: cel.n, lat: cel.lat, lng: cel.lng };
  okno2(_("Ceny paliw"),
    `<div class="rodzaj paliwa" id="pr" role="group" aria-label="${_("Paliwo")}"><button type="button" data-y="p" aria-pressed="false"><b>${_("Benzyna")}</b></button><button type="button" data-y="d" aria-pressed="false"><b>${_("Diesel")}</b></button></div>
    <div id="pc"><h3>${kluczDE() || kluczNK() ? _("Stacje w pobliżu") : _("Stacje w Austrii")}</h3>
    <div class="ln szukaj"><input class="in" id="pm" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${_("Miejscowość")}" aria-label="${_("Miejscowość")}" value="${esc(miejsce && !miejsce.tu
      ? miejsce.n : "")}"><button type="button" class="btn" id="pt" aria-pressed="${!!(miejsce && miejsce.tu)}">${IK.tutaj}<span>${_("Blisko mnie")}</span></button></div>
    <div id="ps"></div><div class="err" id="pe" role="alert"></div><div id="pl" aria-live="polite"></div>
    <h3>${_("Średnie w krajach")}</h3><div id="pk"></div>
    <a class="row obce" href="https://benzin.tcs.ch" target="_blank" rel="noopener noreferrer">${naklejka("CH")}<span class="m">${_("Stacje w Szwajcarii")}</span>${IK.strzalka}</a></div>
    <p class="zrodla">${_("Źródła")}: E-Control, ${zew("https://creativecommons.tankerkoenig.de/", "Tankerkönig")} (CC BY 4.0), ${zew("https://nakordoni.eu", "Data by nakordoni.eu")}, ${_("Komisja Europejska")}, ${zew("https://openvan.camp/", "OpenVan.camp")} (CC BY 4.0), Open-Meteo, ${
      zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")}</p>`);
  const ps = $("#ps"), pe = $("#pe"), pl = $("#pl"), pk = $("#pk"), pm = $("#pm"),
    wez = d => { uzyj(+d.u, d.cu, d.n); dlg2.close(); document.querySelectorAll("dialog[open]").forEach(x => x !== dlg && x.close()); };
  const pylon = (l, obce, stare) => {
    const z = l.filter(s => s.cena), bez = l.length - z.length, blisko = Math.min(...l.map(s => s.km ?? 0)), naj = z.find(s => s.otwarte !== false) || z[0];
    if (!l.length || blisko > 40) return `<p class="pusto">${obce ? _("W pobliżu nie ma stacji") : _("W pobliżu nie ma austriackich stacji")}</p>`;
    if (!z.length) return `<p class="pusto">${_("Żadna stacja w pobliżu nie podała ceny")}</p>`;
    return `<div class="pylon">${
      z.map((s, i) => `<div class="stacja${s === naj ? " naj" : ""}"><button type="button" data-i="${i}" aria-expanded="false"><span class="m"><b>${esc(s.n)}</b><small>${
        [esc(s.m), s.km == null ? "" : lb(s.km, 1) + "\u00a0km", s.otwarte == null ? "" : s.otwarte ? _("otwarte") : _("zamknięte"), esc(s.cu || "")].filter(Boolean).join(", ")
        }</small></span>${cenaL(s.cena, s.cu && _("{cu} za litr", { cu: s.cu }))}</button>
      <div class="akcje" hidden><p>${esc([s.adres, s.m].filter(Boolean)
        .join(", "))}</p><div class="acts"><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=${+s.lat},${+s.lng}" target="_blank" rel="noopener noreferrer">${_("Nawiguj")}</a>${
        uzyj ? `<button type="button" class="btn pri" data-u="${+s.cena}" data-cu="${s.cu || "EUR"}" data-n="${
          esc(s.n + (s.m && !s.n.toLowerCase().includes(s.m.toLowerCase()) ? ", " + s.m : "") + ", " + (stare || _("dziś")))}">${_("Użyj ceny")}</button>` : ""
        }</div></div></div>`).join("")
      }</div>${bez ? `<p class="bez">${_("+{n} bez ceny", { n: bez })}</p>` : ""}`;
  };
  const wczytaj = async () => {
    if (!miejsce || !rodzaj) return void (pl.innerHTML = "");
    const my = ++seq, k = [miejsce.lat, miejsce.lng, rodzaj].join();
    let x = swiezeStacje.get(k), blad = "";
    if (!x || Date.now() - x.kiedy > 6e5) {
      pl.innerHTML = `<p class="pusto">${_("Szukam stacji…")}</p>`;
      try {
        const z = await zrodloDla(miejsce);
        x = { kiedy: Date.now(), ...(await z.pytaj(miejsce.lat, miejsce.lng, rodzaj)), k, obce: z.obce };
        swiezeStacje.set(k, x);
        if (!z.nietrwale) zachowaj(x);
      }
      catch (e) {
        if (my !== seq || !pl.isConnected) return;
        x = pamietane(miejsce, rodzaj, k);
        blad = e.message;
        if (!x) {
          pl.innerHTML = `<div class="pusto"><p>${esc(e.message)}</p><button type="button" class="btn maly" id="pj2">${_("Spróbuj ponownie")}</button></div>`;
          $("#pj2").onclick = wczytaj;
          return;
        }
      }
    }
    if (my !== seq || !pl.isConnected) return;
    /* stara cena nie udaje dzisiejszej: nad listą i we wpisie widać, z kiedy jest */
    const stare = blad || !navigator.onLine ? kiedy(x.kiedy) : "";
    pl.innerHTML = (stare ? `<p class="od" id="pw">${blad ? esc(blad) + ". " : ""}${_("Zapamiętane ceny, {kiedy}", { kiedy: esc(stare) })}</p>` : "") +
      (blad ? `<button type="button" class="btn maly" id="pj2">${_("Spróbuj ponownie")}</button>` : "") + pylon(x.l, x.obce, stare);
    if (blad) $("#pj2").onclick = wczytaj;
  };
  const srednie = () => {
    if (!kraje || !rodzaj) return;
    const w = k => {
      const x = kraje[k][rodzaj], cu = kraje[k].cu || "EUR", n = ceny.KRAJE[k] || k;
      return `<div class="row kraj">${naklejka(k)}<span class="m">${esc(n)}${
        cu === "EUR" ? "" : `<small>${kurs ? _("w {cu}, czyli {eur}", { cu: esc(cu), eur: lb(x * kurs, 2, 2) + " €" }) : _("w {cu}", { cu: esc(cu) })}</small>`
        }</span>${cenaL(x, _("{cu} za litr", { cu: cu === "EUR" ? "€" : esc(cu) }))}${
          uzyj ? `<button type="button" class="btn maly" data-u="${+x}" data-cu="${esc(cu)}" data-n="${esc(n)}, ${_("średnia z tygodnia")}" aria-label="${_("Użyj ceny")}: ${esc(n)}">${_("Użyj")}</button>` : ""}</div>`;
    },
      mam = Object.keys(kraje).filter(k => /^[A-Z]{2}$/.test(k) && kraje[k] && kraje[k][rodzaj] > 0 && [undefined, "EUR", "CHF"].includes(kraje[k].cu)),
        gl = ["AT", "LI", "CH", "DE", "CZ", "PL"].filter(k => mam.includes(k)), inne = mam.filter(k => !gl.includes(k)),
      od = mam.filter(k => !kraje[k].cu).map(k => kraje[k].od).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort().pop();
    pk.innerHTML = `${od ? `<p class="od">${_("€ za litr, tydzień od {d}", { d: esc(date(od, { day: "numeric", month: "long" })) })}</p>` : ""
    }<div class="panel">${gl.map(w).join("")}${inne.length ? `<details><summary>${_("Inne kraje")}</summary>${inne.map(w).join("")}</details>` : ""}</div>`;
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
  const stop = podpowiadaj(pm, ps,
    { od: 2, brak: _("Nie ma takiej miejscowości"), blad: x => (pe.textContent = x), wybrano: m => wybierz({ n: m.n, lat: m.lat, lng: m.lng }) });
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
  ceny.kraje().then(k => { kraje = k; if (pk.isConnected) srednie(); },
    () => { if (pk.isConnected) pk.innerHTML = `<p class="pusto">${_("Nie udało się pobrać cen")}</p>`; });
}
/* mapa ładuje się dopiero tutaj; bez zasięgu i bez pamięci zostaje sama lista.
   uzyj jak w pricesForm; dom = skąd się rusza */
let otwieram = false;
export async function mapaPaliw({ uzyj, cel = null, dom, l100 }) {
  const lista = () => pricesForm(uzyj, cel), zOkna = dlg.open && dlg.firstChild;
  if (otwieram) return;
  otwieram = true;
  try {
    const { mapa } = await import("../mapa/mapa.js");
    if (zOkna && !(dlg.open && zOkna.isConnected)) return;
    const m = mapa({ rodzaj: ceny.pamiec().rodzaj, dom, cel, zPrzejazdu: !!uzyj, uzyj, lista, l100 });
    otwieram = false; /* otwarta mapa sama pilnuje, żeby nie było drugiej */
    await m;
  } catch { if (!zOkna || (dlg.open && zOkna.isConnected)) lista(); }
  finally { otwieram = false; }
}
/* cena z listy do otwartego wpisu; zdarzenia uruchamiają zwykłe przeliczenie i znacznik niezapisanych zmian */
export const wpiszCene = (x, cu) => {
  const cc = $("#cc"), fp = $("#fp");
  if (cc.value !== cu) { cc.value = cu; cc.dispatchEvent(new Event("change", { bubbles: true })); }
  fp.value = inp(x);
  fp.dispatchEvent(new Event("input", { bubbles: true }));
};
export const linkCen = `<button type="button" class="lk cenyl" id="fc">${IK.dystrybutor}<span>${_("Ceny paliw")}</span></button>`;
