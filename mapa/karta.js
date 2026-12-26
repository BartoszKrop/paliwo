/* Karta jednej stacji i wpis własnej ceny: stacjaH(M). */
import { t } from "../jezyk.js";
import { ONO } from "../marki.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { li, kraj, cenaE, kiedy, kiedyS, dni, euro } from "./format.js";
import { naglowek, ZRODLO, objazdT, krajW } from "./kawalki.js";
import { doGoogle, pominG } from "./plan.js";
import { tankujH } from "./tankowanie.js";
import { LITRY } from "./trasa.js";
import { przyTrasie, zObj } from "./zbior.js";

const NA = "maps/dir/?api=1&amp;destination=";
export const WAL = { LI: "CHF", CH: "CHF", CZ: "CZK", PL: "PLN", HU: "HUF", DK: "DKK", SE: "SEK" };
export const ZAKRES = { EUR: [0.5, 5], CHF: [0.5, 5], CZK: [15, 90], PLN: [2, 20], HUF: [200, 1500], DKK: [5, 30], SEK: [8, 40] };
export function stacjaH(M) {
  const s = M.wybrana, x = s.cena > 0, wsp = `${+s.lat},${+s.lng}`, cu = s.cu || WAL[s.kraj] || "EUR",
    rank = M.tryb === "trasa" && M.T && (M.T.rank || []).find(y => y.key === s.key),
      g = M.tryb === "trasa" && M.T && M.T.l ? doGoogle(M, [{ n: s.n, lat: s.lat, lng: s.lng, km: przyTrasie(M, s).naKm }], przyTrasie(M, s).naKm) : null,
        wl = [...new Set([cu, "EUR", ...(["AT", "LI", "CH"].includes(s.kraj) ? ["CHF"] : [])])];
  const form = `<form id="m-form" novalidate${M.wpis ? "" : " hidden"}><label for="m-cena">${
    x ? t("Nowa cena z pylonu") : t("Wpisz cenę z pylonu")
    }</label><div class="m-wpis"><input id="m-cena" inputmode="decimal" autocomplete="off" maxlength="7" placeholder="${li("0.000")}" value="${s.moja
      ? li(s.cena) : ""}" aria-describedby="m-cb"><select id="m-cu" aria-label="${t("Waluta")}">${
      wl.map(c => `<option${c === cu ? " selected" : ""}>${c}</option>`).join("")
      }</select></div><div class="err" id="m-cb" role="alert"></div><button type="submit" class="btn pri">${t("Zapisz cenę")}</button></form>`;
  /* bez ceny: ocena słowem i dlaczego */
  const oc = !x && s.poz != null
    ? [[t("Zwykle tanio"), t("Przeciętnie"), t("Zwykle drogo")][s.poz + 1],
    ONO(s) ? t("Sieć znana z jednych z najniższych cen w Czechach.")
      : s.poz < 0 ? t("Ta marka ma zwykle niskie ceny.")
      : s.poz && s.mop ? t("Stacja przy autostradzie, tam zwykle jest najdrożej.")
      : s.poz ? t("Ta marka ma zwykle wyższe ceny.") : t("Marka i położenie nie wskazują, że jest tania albo droga.")] : null,
    tr = !x && M.tryb === "trasa" && M.T && M.T.l ? zObj(M, s) : null;
  return {
    nag: naglowek(esc(s.n), [esc([s.adres, s.m].filter(Boolean).join(", ")), esc(kraj(s.kraj))].filter(Boolean).join(", "), true),
    tresc: `${x ? `<div class="m-cena${s.moja ? " moja" : ""}"><div>${s.eur ? cenaE(s.eur) : `<span class="cena">${li(s.cena)}</span>`
    }<i aria-hidden="true">${s.eur ? "€" : esc(s.cu)}</i></div><p>${
      s.moja ? `${IK.edytuj}<span>${t("Twoja cena z pylonu")}, ${kiedy(s.at)}${s.cu !== "EUR" ? `, ${li(s.cena.toFixed(3))}\u00a0${esc(s.cu)}` : ""}</span>`
        : `<span>${s.dz ? `${ZRODLO[s.kraj] || t("Dane publiczne")}, ${t("cena z {d}", { d: kiedyS(s) })}` : `${s.kraj === "DE" ? "Tankerkönig" : s.kraj === "PL" ? "nakordoni.eu" : "E-Control"}, ${kiedy(s.at)}`}${
        dni(s.at) || s.otwarte == null ? "" : ", " + (s.otwarte ? t("otwarte") : t("teraz zamknięte"))}</span>`}</p></div>` : ""}
      ${oc ? `<div class="m-ocena${s.poz < 0 ? " tanio" : ""}"><b>${oc[0]}</b><p>${oc[1]}</p></div>`
        : x ? "" : `<p class="m-fakt">${t("Nie ma aktualnej ceny tej stacji.")}</p>`
      }${tr ? `<p class="m-fakt">${tr.naKm < 1 ? t("Przy starcie") : t("Kilometr {n} trasy", { n: Math.round(tr.naKm) })}, ${
        tr.objazd < 0.3 && !tr.szac ? t("bez objazdu") : objazdT(tr)}</p>` : ""
      }${!x && M.sr && M.sr[s.kraj] ? `<div class="panel">${krajW(M, s.kraj, "", true)}</div>` : ""}
      ${rank ? `<p class="m-fakt">${rank.naKm < 1 ? t("Przy starcie") : t("Kilometr {n} trasy", { n: Math.round(rank.naKm) })}, ${
        rank.objazd < 0.3 ? t("bez objazdu") : objazdT(rank)}. ${t("{n} l z dojazdem: {c}", { n: LITRY, c: `<b>${euro(rank.razem * LITRY)}</b>` })}</p>` : ""}
      <div class="acts">${tankujH(M, s, M.zPrzejazdu && x)}<a class="btn${g ? " m-przezst" : ""}" href="${g ? esc(g.url) : `https://www.google.com/${NA}${wsp}`
      }" target="_blank" rel="noopener noreferrer">${g ? t("Nawiguj przez tę stację do celu") : t("Nawiguj")}</a>${
        M.zPrzejazdu && x ? `<button type="button" class="btn pri" id="m-uzyj">${t("Użyj ceny")}</button>` : ""
        }</div>${g ? pominG(g) : ""}${
          !x && s.poz != null ? `<a class="lk m-sprawdz" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${s.n} ${wsp}`)}" target="_blank" rel="noopener noreferrer">${t("Sprawdź cenę w Google Maps")}</a>` : ""}
      ${s.moja ? `<div class="m-zmien"><button type="button" class="lk" id="m-zm">${t("Zmień cenę")}</button><button type="button" class="lk" id="m-us">${t("Usuń cenę")}</button></div>${form}`
        : x ? "" : `<div class="m-zmien"${M.wpis ? " hidden" : ""}><button type="button" class="lk" id="m-zm">${t("Wpisz cenę")}</button></div>${form}`}`,
    stan: ""
  };
}
