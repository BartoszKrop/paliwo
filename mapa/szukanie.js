/* Szukanie miejsca: szukajH(M) i szukanie(M) pole z podpowiedziami, wybierzMiejsce(M), gdzieJestem(M), zLinku(M) wklejony link Google Maps. */
import { t } from "../jezyk.js";
import { czytajLink, rozwinLink, MAX_PRZEZ } from "../link.js";
import { STARTY, CELE } from "../miejsca.js";
import { miejsca, dokladnie, tutaj } from "../stacje.js";
import { esc } from "../ui.js";
import { IK } from "../znaki.js";
import { odswiez } from "./arkusz.js";
import { sel, kraj } from "./format.js";
import { naglowek } from "./kawalki.js";
import { dodajPunkt, zWspolrzednych } from "./punkty.js";
import { zyje } from "./stan.js";
import { jedz } from "./trasa.js";

export function szukajH(M) {
  const co = M.szukane === "skad" ? STARTY.filter(m => m.n !== M.dom.n) : CELE, l = M.szukane === "skad" ? [M.dom, ...co] : co;
  return {
    nag: naglowek(M.szukane === "przez" ? t("Przez co jedziesz?") : M.szukane === "cel" ? t("Dokąd jedziesz?") : t("Skąd ruszasz?"), "", true),
    tresc: `<input class="in" id="m-q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="8000" placeholder="${t("Miejscowość, adres albo sklep")}" aria-label="${
      M.szukane === "przez" ? t("Przez") : M.szukane === "cel" ? t("Dokąd") : t("Skąd")}"${
        M.szukane === "cel" ? ` aria-describedby="m-ql0"` : ""}>${
          M.szukane === "cel" ? `<p class="od m-gpod" id="m-ql0">${t("Możesz też wkleić link z trasą z Google Maps.")}</p>` : ""
          }<div class="err" id="m-qe" role="alert"></div><div id="m-ql"></div>
      <div class="chips m-gotowe">${
        M.szukane === "skad" ? `<button type="button" class="chip" data-tu>${IK.tutaj}<span>${t("Tu, gdzie jestem")}</span></button>` : ""
        }${l.map((m, i) => `<button type="button" class="chip" data-g="${i}"><span>${esc(m.n)}</span></button>`).join("")}</div>`, stan: "", l
  };
}
export function szukanie(M) {
  const q = sel("#m-q"), box = sel("#m-ql"), er = sel("#m-qe");
  let nr = 0, tmr, l = [];
  const szukaj = async () => {
    const x = q.value.trim(), my = ++nr, lk = czytajLink(x);
    if (lk) {
      l = []; box.innerHTML = lk.blad ? "" : `<p class="pusto">${t("Odczytuję trasę…")}</p>`;
      return void zLinku(M, lk, () => my === nr && box.isConnected && zyje(M), m => { box.innerHTML = ""; er.textContent = m; });
    }
    if (x.length < 3) return;
    try {
      const y = await miejsca(x, M.skad);
      if (my !== nr || !box.isConnected) return;
      l = y; pokaz(true);
    } catch (e) { if (my === nr && box.isConnected) er.textContent = e.message; }
  };
  const wiecejM = async () => {
    const x = q.value.trim(), my = ++nr;
    box.querySelector("[data-dokl]")?.setAttribute("aria-busy", "true");
    try { const y = await dokladnie(x); if (my !== nr || !box.isConnected) return; l = y; pokaz(false); q.focus({ preventScroll: true }); }
    catch { if (my === nr && box.isConnected) { er.textContent = t("Nie udało się wyszukać miejsca"); box.querySelector("[data-dokl]")?.removeAttribute("aria-busy"); } }
  };
  const pokaz = dalej => {
      box.innerHTML = (l.length
        ? `<div class="panel">${
        l.map((m, i) => `<button type="button" class="row" data-j="${i}"><span class="m">${esc(m.n)}<small>${
          esc([m.region, kraj(m.kraj)].filter(Boolean).join(", "))}</small></span></button>`).join("")}</div>`
        : `<p class="pusto">${t("Nie ma takiego miejsca")}</p>`)
        + (dalej ? `<button type="button" class="lk" data-dokl>${t("Szukaj dokładniej")}</button>` : "");
  };
  q.oninput = () => { er.textContent = ""; nr++; clearTimeout(tmr); if (q.value.trim().length < 3) { l = []; box.innerHTML = ""; } else tmr = setTimeout(szukaj, 350); };
  q.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (l[0] && !czytajLink(q.value)) wybierzMiejsce(M, l[0]); else { clearTimeout(tmr); szukaj(); } } };
  box.onclick = e => { if (e.target.closest("[data-dokl]")) return void wiecejM(); const b = e.target.closest("[data-j]"); if (b) wybierzMiejsce(M, l[b.dataset.j]); };
}
export function otworzSzukanie(M, k) {
  M.szukane = k;
  M.widok = "szukaj";
  M.wybrana = null;
  M.ostatni.tresc = null;
  odswiez(M);
  sel("#m-q").focus({ preventScroll: true });
}
export function wybierzMiejsce(M, m) {
  const x = { n: String(m.n).slice(0, 40), lat: +m.lat, lng: +m.lng, kraj: m.kraj || "" };
  if (m === M.ja) x.tu = 1;
  if (M.szukane === "przez" && M.cel) return dodajPunkt(M, x);
  if (M.szukane === "cel") M.cel = x; else M.skad = x;
  M.przez = []; M.uwaga = "";
  M.tryb = "trasa"; M.widok = "lista"; M.poz = "pol"; M.pamSkrol = 0;
  if (!M.cel) return otworzSzukanie(M, "cel");
  jedz(M); odswiez(M);
  sel("#m-h").focus({ preventScroll: true });
}
export async function gdzieJestem(M) {
  const b = sel("#m-tu");
  b.setAttribute("aria-busy", "true"); M.bladTu = "";
  try { const m = await tutaj(); M.ja = { n: t("Moje położenie"), lat: +m.lat.toFixed(3), lng: +m.lng.toFixed(3) }; return zyje(M) ? M.ja : null; }
  catch (e) { M.bladTu = e.message; return null; }
  finally {
    b.removeAttribute("aria-busy");
    if (zyje(M)) { b.classList.toggle("jest", !!M.ja && !M.bladTu); odswiez(M); if (M.bladTu) sel("#m-stan").textContent = M.bladTu; }
  }
}
async function zLinku(M, lk, wazne, blad) {
  if (lk.url) {
    lk = await rozwinLink(lk.url).catch(() => lk);
    if (!wazne()) return;
  }
  if (lk.blad) return blad(lk.blad === "krotki" ? t("Nie udało się otworzyć skróconego linku. Spróbuj ponownie albo wklej długi adres z przeglądarki.")
    : t("W tym linku nie ma trasy, którą da się odczytać."));
  try {
    const l = await Promise.all(lk.punkty.map(async p => {
      if (p.tu) { const m = await gdzieJestem(M); return m ? { ...m, kraj: "", tu: 1 } : M.skad; }
      const krotka = (p.n || "").split(",")[0].trim().replace(/^(?:[A-Z]{1,2}-)?\d{4,5} (?=\p{L})/u, "").slice(0, 40);
      if (p.lat != null) return krotka ? { n: krotka, lat: p.lat, lng: p.lng, kraj: "" } : p;
      const w = (await dokladnie(p.n).catch(() => []))[0] || (await miejsca(p.n, M.skad))[0] || (krotka !== p.n && (await miejsca(krotka, M.skad))[0]);
      if (!w) throw new Error(t("Nie udało się znaleźć: {m}", { m: p.n }));
      return { n: String(w.n).slice(0, 40), lat: +w.lat, lng: +w.lng, kraj: w.kraj || "" };
    }));
    if (!wazne()) return;
    const [a, ...sr] = l.map(p => (p.n ? p : zWspolrzednych(M, p))), b = sr.pop();
    M.skad = a; M.cel = b; M.przez = sr;
    M.uwaga = [lk.za ? t("Z linku zostało {n} punktów, więcej się nie mieści.", { n: MAX_PRZEZ }) : "",
      lk.bezCiagu ? t("Punktów przeciągniętych w Google nie udało się odczytać, dodaj je ręcznie.") : ""].filter(Boolean).join(" ");
    M.zapowiedz = [t("Trasa z Google Maps wczytana."), M.uwaga].filter(Boolean).join(" ");
    M.tryb = "trasa"; M.widok = "lista"; M.wybrana = null; M.poz = "pol"; M.pamSkrol = 0; M.bladTu = "";
    jedz(M); odswiez(M);
    sel("#m-h").focus({ preventScroll: true });
  } catch (e) { if (wazne()) blad(e.message); }
}
