/* Zapis kwot, odległości, czasu i dat na mapie oraz drobne pomocniki: sel() szuka w oknie mapy, naklejka() i kraj() dla kodów krajów. */
import { LOC, J, t } from "../jezyk.js";
import { esc, cenaL } from "../ui.js";

const NAKL = { AT: "A", DE: "D", IT: "I", SI: "SLO", HU: "H", FR: "F", BE: "B", LU: "L", SE: "S", ES: "E", LI: "FL" };
export const sel = s => document.querySelector("#mapa " + s);
export const czek = ms => new Promise(r => setTimeout(r, ms));
export const zew = (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`;
export const naklejka = k => `<span class="naklejka" aria-hidden="true">${esc(NAKL[k] || k || "?")}</span>`;
const NAZWY = new Intl.DisplayNames([LOC], { type: "region", fallback: "none" });
export const kraj = k => { try { return NAZWY.of(k) || ""; } catch { return ""; } };
export const lb = (x, d = 1) => x.toLocaleString(LOC, { maximumFractionDigits: d });
export const li = x => (x == null ? "" : String(x).replace(/[.,]/, J === "en" ? "." : ",")); /* liczba do pola albo ze stałą liczbą miejsc */
export const euro = (x, d = 2) => x.toLocaleString(LOC, { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d });
const zaLitr = cu => t("{w} za litr", { w: cu });
export const cenaE = (x, cu = "€") => cenaL(x, zaLitr(cu));
export const kmT = x => lb(x, x < 10 ? 1 : 0) + "\u00a0km";
export const czas = m => { const h = Math.floor(Math.round(m) / 60), r = Math.round(m) % 60; return (h ? h + "\u00a0h " : "") + (r || !h ? r + "\u00a0min" : ""); };
export const dni = at => {
  const d = x => { const y = new Date(x); return Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()); };
  return Math.round((d(Date.now()) - d(at)) / 864e5);
};
export const dzien = d => new Date(d + "T12:00:00").toLocaleDateString(LOC, { day: "numeric", month: "long" });
export const kiedyS = s => (s.dz ? dzien(new Date(s.at).toISOString().slice(0, 10)) : kiedy(s.at));
export const kiedy = at => {
  const n = dni(at), g = new Date(at).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  return n < 1 ? t("dziś o {g}", { g }) : n === 1 ? t("wczoraj o {g}", { g }) : t("sprzed {n} dni", { n });
};
export const stara = s => (s.dz ? dni(s.at) > 1 : dni(s.at) > 0);
export const nazwy = l => l.map(m => esc(m.n)).join(", ");
