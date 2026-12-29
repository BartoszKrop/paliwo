/* Wspólne kawałki HTML arkusza: wiersze stacji, średnie krajów, grupy bez cen, źródła, komunikaty o kłopotach, nagłówek. */
import { t } from "../jezyk.js";
import { linkG, pytanaG } from "../goog.js";
import { ONO, bardzoDrogo } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { cenaE, li, kiedy, stara, kiedyS, dzien, naklejka, kraj, zew, kmT } from "./format.js";
import { kursTeraz } from "./pamiec.js";

export const ZRODLO = { FR: "prix-carburants.gouv.fr", IT: "MIMIT", SI: "goriva.si", HR: "mzoe-gor.hr" };
export const wierszS = (s, naj, opis, zl) =>
  `<div class="stacja${naj ? " naj"
    : ""}"><button type="button" data-s="${esc(s.key)}"><span class="m"><b>${esc(s.n)}</b><small>${opis.filter(Boolean).join(", ")}</small>${zl
    ? `<small>${zl}</small>` : ""}</span>${
    s.eur ? cenaE(s.eur) : `<span class="cena">${esc(li(s.cena))} ${esc(s.cu)}</span>`}</button></div>`;
export const zrodlo = s =>
  [s.goog ? "Google\u00a0Maps" : "", s.moja ? `<em>${t("Twoja cena")}, ${kiedy(s.at)}</em>`
    : stara(s) || (s.at && !navigator.onLine) ? `<em>${s.dz ? t("cena z {d}", { d: kiedyS(s) }) : t("cena {k}", { k: kiedy(s.at) })}</em>` : s.otwarte === false ? t("zamknięte") : "",
    s.cu && s.cu !== "EUR" && s.eur ? `${li(s.cena.toFixed(2))}\u00a0${esc(s.cu)}` : ""];
export const sredniaE = (M, k) => { const x = M.sr && M.sr[k]; return x && x[M.rodzaj] ? x[M.rodzaj] * kursTeraz(x.cu) : 99; };
export const krajW = (M, k, pod, sam) => {
  const x = M.sr && M.sr[k], c = x && x[M.rodzaj], chf = x && x.cu === "CHF", eur = c && (chf ? c * kursTeraz("CHF") : c),
    od = x && /^\d{4}-\d\d-\d\d$/.test(x.od) ? dzien(x.od) : "";
  if (!c && !pod) return "";
  return `<div class="row kraj">${naklejka(k)}<span class="m">${esc(kraj(k))}<small>${
    [pod, chf ? (eur ? `${li(c.toFixed(2))}\u00a0CHF` : t("w CHF")) : "",
      c ? (sam ? t("średnia") + ", " : "") + t("tydzień od {d}", { d: od }) : t("brak średniej")].filter(Boolean).join(", ")
    }</small></span>${c ? cenaE(eur || c, eur ? "€" : "CHF") : ""}${
      M.zPrzejazdu && c ? `<button type="button" class="btn maly" data-uk="${esc(k)}" aria-label="${t("Użyj średniej: {k}",
        { k: esc(kraj(k)) })}">${t("Użyj")}</button>` : ""}</div>`;
};
export const panelKrajow = (M, l) => {
  const w = l.map(([k, p]) => krajW(M, k, p)).join("");
  return w ? `<h3>${t("Średnie w krajach")}</h3><div class="panel">${w}</div>` : "";
};
/* stacje bez cen na żywo: grupy z nagłówkami; g = [[klucz grupy, nagłówek, stacje, ile na początek]] */
/* stacja bez ceny: prosto do niej w Google Maps; po pytaniu do Google wiadomo, że ceny tam nie udostępnia */
export const mapyUrl = s => linkG(s.key) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.n} ${+s.lat},${+s.lng}`)}`;
export const mapyH = s => `<a class="lk m-gl" href="${esc(mapyUrl(s))}" target="_blank" rel="noopener noreferrer">${
  pytanaG(s.key) ? t("Brak ceny. Sprawdź w Google Maps") : t("Sprawdź cenę w Google Maps")}</a>`;
export const poziomT = s => (bardzoDrogo(s) ? t("autostrada, bardzo drogo") : s.mop && s.poz > 0 ? t("autostrada, zwykle drogo") : s.poz > 0 ? t("zwykle drogo") : "");
export const wierszB = (s, opis) =>
  `<button type="button" class="row" data-s="${esc(s.key)}"><span class="m">${ONO(s) ? `<span class="m-ono">${esc(s.n)}</span>` : esc(s.n)
  }<small>${opis.filter(Boolean).join(", ")}</small></span>${IK.strzalka}</button>`;
export const ocenaOd = () => `<p class="od">${t("Ocena po marce i położeniu, nie aktualna cena.")}</p>`;
export const ILE = [4, 12, 36, 108, 1e4];
export const grupa = (k, tyt, l, widoczne, wiersz) =>
  l.length ? `<h4 id="m-g${k}">${tyt}</h4>${
    widoczne.length ? `<div class="panel" data-g4="${k}">${widoczne.map(wiersz).join("")}</div>` : ""}${
      widoczne.length < l.length ? `<button type="button" class="btn m-wiecej" data-wg="${k}" aria-describedby="m-g${k}">${t("Pokaż więcej")}</button>` : ""}` : "";
export const zrodla = od =>
  `<p class="zrodla">${od ? t("Odległości w linii prostej od: {m}.", { m: esc(od) }) + " " : ""
  }${t("Źródła")}: E-Control, ${zew("https://creativecommons.tankerkoenig.de/", "Tankerkönig")} (CC BY 4.0), ${zew("https://nakordoni.eu", "Data by nakordoni.eu")}, prix-carburants.gouv.fr, MIMIT, goriva.si, mzoe-gor.hr, Google\u00a0Maps, ${t("Komisja Europejska")}, ${zew("https://openvan.camp/",
    "OpenVan.camp")} (CC BY 4.0), ${
    zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")}, OSRM, Frankfurter, Open-Meteo. ${zew("https://benzin.tcs.ch", t("Ceny w Szwajcarii (TCS)"))}</p>`;
export const objazdT = s => t(s.szac ? "objazd ok. {k}" : "objazd {k}", { k: kmT(s.objazd) }).replaceAll(" ", "\u00a0");
export const klopot = (tekst, co) =>
  `<div class="m-klopot"><p>${esc(tekst)}</p>${co ? `<button type="button" class="btn maly" data-znow="${co}">${t("Spróbuj ponownie")}</button>` : ""}</div>`;
export const klopoty = (M) => [
  M.bezMapy ? klopot(t("Mapa się nie wczytała, lista działa bez niej."))
    : M.tloBlad && navigator.onLine !== false ? klopot(t("Tło mapy się nie wczytało, ceny i lista działają.")) : "",
  M.bladTu ? klopot(M.bladTu) : ""
].join("");
export const offline = () => navigator.onLine === false ? klopot(t("Brak internetu. Widać to, co zostało w telefonie.")) : "";
export const naglowek = (tyt, pod = "", wstecz) =>
  `${wstecz ? `<button type="button" class="ib" data-wstecz aria-label="${t("Wstecz do listy")}">${IK.wstecz}</button>` : ""
  }<div class="m-ty"><h2 id="m-h" tabindex="-1">${tyt}</h2>${pod ? `<p>${pod}</p>` : ""}</div>${
    wstecz ? "" : `<button type="button" class="lk" id="m-lista">${t("Lista")}</button>`}`;
