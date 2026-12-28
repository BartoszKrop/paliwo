/* Wspólne części ekranów: teksty, tarcze, okno od dołu, komunikat, licznik kwoty. */
import { SYM } from "./calc.js";
import { IK, NAZWY } from "./znaki.js";
import { t as _, J, LOC } from "./jezyk.js";

export const $ = s => document.querySelector(s),
  esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  /* dzień chwili ms według zegara telefonu, nigdy w przyszłości */
  dzienZ = ms => { const d = new Date(Math.min(ms || Date.now(), Date.now())); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); },
  today = () => dzienZ(),
  fmt = (cents, cu) => (cents / 100).toLocaleString(LOC, { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0" + (SYM[cu] || cu),
  inp = x => (x == null ? "" : J === "en" ? String(x) : String(x).replace(".", ",")),
  /* liczba bez waluty: najwyżej max miejsc po przecinku */
  lb = (x, max = 2, min = 0) => x.toLocaleString(LOC, { minimumFractionDigits: min, maximumFractionDigits: max }),
  /* półpauza zamiast „−”: Overpass nie ma znaku minus */
  sign = (v, cu) => (v > 0 ? "+" : v < 0 ? "–" : "") + fmt(Math.abs(v), cu),
  cls = v => (v > 0 ? "plus" : v < 0 ? "minus" : ""),
  date = (d, o = { day: "numeric", month: "short" }) => new Date(d + "T12:00:00").toLocaleDateString(LOC, o),
  spokoj = () => matchMedia("(prefers-reduced-motion:reduce)").matches,
  press = (b, on) => b.setAttribute("aria-pressed", !!on);

/* nazwy, które apka zapisuje sama, są w danych zawsze po polsku (żeby działały na każdym telefonie, w obliczeniach i w Mountained);
   wn = na ekran, tr = tłumaczenie na inny język; doZapisu = z pola z powrotem do danych */
export const wn = (w, tr = _) => (NAZWY.includes(w) ? tr(w) : w);
export const doZapisu = s => NAZWY.find(n => _(n).toLowerCase() === s.toLowerCase()) || s;

/* ---------- osoby: tarcza jak numer drogi ---------- */
const KOL = [["#CC1220", "#fff"], ["#00703C", "#fff"], ["#FFC800", "#14181A"], ["#7A4419", "#fff"], ["#E8590C", "#14181A"], ["#5B3A8E", "#fff"], ["#007A87", "#fff"]];
let ppl = () => [];
export const osoby = f => (ppl = f);
export const nm = p => (p === "me" ? _("Ty") : (ppl().find(x => x.id === p) || {}).n || "?");
/* imię i miejsce na liście: dla osób, których jeszcze nie zapisano */
export const tarczaN = (n, i) => {
  const [t, k] = i === "me" ? ["#fff", "#14181A"] : KOL[Math.max(i, 0) % KOL.length];
  return `<span class="tarcza" style="--t:${t};--k:${k}" aria-hidden="true">${esc([...n.trim()].slice(0, i === "me" ? 3 : 2).join("").toUpperCase())}</span>`;
};
export const tarcza = p => tarczaN(nm(p), p === "me" ? "me" : ppl().findIndex(x => x.id === p));

/* ---------- komunikat ---------- */
let tm, potem = () => {};
const kom = $("#toast");
/* otwarte okno blokuje wszystko poza sobą, więc komunikat przenosi się do najwyższego okna */
let stos = []; /* otwarte okna w kolejności otwierania, czyli od spodu */
function gdzieKomunikat() {
  const otwarte = [...document.querySelectorAll("dialog[open]")];
  stos = [...stos.filter(x => otwarte.includes(x)), ...otwarte.filter(x => !stos.includes(x))];
  const d = stos[stos.length - 1] || document.body;
  if (kom.parentNode !== d) d.append(kom);
}
new MutationObserver(gdzieKomunikat).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
/* wiadomości z synchronizacji czekają, aż zamkniesz okno i zniknie „Cofnij” */
const kolejka = [];
let teraz = null;
const dalej = () => { while (kolejka[0]?.[3]?.() === false) kolejka.shift(); if (kolejka.length && wolne() && !$("#toast.on")) toast(...kolejka.shift()); potem(); };
/* czwarty argument: czy wiadomość ma jeszcze sens, gdy przyjdzie jej kolej */
export function komunikat(...a) { kolejka.push(a); dalej(); }
export function toast(msg, act, fn) {
  const el = kom, hide = () => { el.className = ""; teraz = null; dalej(); };
  clearTimeout(tm);
  /* „Przywróć” nie ginie pod nowszą wiadomością */
  if (teraz && teraz[1] === _("Przywróć")) kolejka.unshift(teraz);
  teraz = [msg, act, fn];
  el.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ""}`;
  if (act) el.lastChild.onclick = () => { teraz = null; fn(); hide(); };
  el.className = act ? "on act" : "on";
  gdzieKomunikat();
  tm = setTimeout(hide, act === _("Przywróć") ? 12000 : act ? 6000 : 3000);
}
/* nic nie przerywa: okno zamknięte i nie ma „Cofnij” na ekranie */
export const wolne = () => !$("dialog[open]") && !$("#toast.act");
export const gdyWolne = f => (potem = f);

/* ---------- okno od dołu ---------- */
export const dlg = $("#dlg");
/* drugie okno nad pierwszym: wpis pod spodem zostaje nietknięty */
export const dlg2 = document.createElement("dialog");
dlg2.id = "dlg2";
dlg2.setAttribute("aria-labelledby", "dt2");
kom.before(dlg2);
export function okno2(title, body) {
  kom.remove(); /* nowa treść okna nie może zabrać ze sobą komunikatu */
  dlg2.innerHTML = `<div class="tresc"><div class="gora"><h2 id="dt2">${title}</h2><button type="button" class="ib" id="cx2" aria-label="${_("Zamknij")}">${IK.zamknij}</button></div>${body}</div>`;
  $("#cx2").onclick = () => dlg2.close();
  if (!dlg2.open) dlg2.showModal();
  dlg2.scrollTop = 0;
  gdzieKomunikat();
}
dlg2.addEventListener("click", e => { if (e.target === dlg2) dlg2.close(); });
dlg2.addEventListener("close", () => { if (!dlg2.open) { kom.remove(); gdzieKomunikat(); setTimeout(() => { if (!dlg2.open) dlg2.innerHTML = ""; }, 200); } dalej(); });
/* mapa paliw to osobne okno: po nim też mogą ruszyć czekające wiadomości */
document.addEventListener("close", e => { if (e.target !== dlg && e.target !== dlg2) dalej(); }, true);
let dirty = false, skad = null;
const klucz = e => e && (e.id ? "#" + CSS.escape(e.id) : Object.entries(e.dataset || {}).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`)[0]);
/* ekran rysuje się od nowa: wróć fokusem na ten sam przycisk */
export function zFokusem(app, f) {
  const k = app.contains(document.activeElement) && klucz(document.activeElement);
  f();
  if (k) app.querySelector(k)?.focus({ preventScroll: true });
}
/* title i body to gotowy HTML; submit: tekst błędu, null = zostań, nic = zamknij; bez submit okno tylko pokazuje */
export function okno({ title, body, foot = "", submit }) {
  if (!dlg.open) skad = klucz(document.activeElement);
  kom.remove();
  dlg.innerHTML = `<form novalidate autocomplete="off"><div class="gora"><h2 id="dt">${title}</h2><button type="button" class="ib" id="cx" aria-label="${_("Zamknij")}">${IK.zamknij}</button></div>${body}<div class="stopka"><div class="err" id="er" role="alert"></div>${foot ? `<div class="acts">${foot}</div>` : ""}</div></form>`;
  $("#cx").onclick = () => dlg.close();
  const f = dlg.firstChild;
  f.onsubmit = e => {
    e.preventDefault();
    const er = submit?.();
    if (er) $("#er").textContent = er;
    else if (submit && er !== null) dlg.close();
  };
  dirty = false;
  const zmiana = () => { dirty = !!submit; $("#er").textContent = ""; };
  f.oninput = zmiana;
  f.addEventListener("click", e => { if (e.target.closest("[aria-pressed]")) zmiana(); });
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  gdzieKomunikat();
}
dlg.addEventListener("click", e => { if (e.target === dlg && !dirty) dlg.close(); });
dlg.addEventListener("close", () => {
  if (skad && (document.activeElement === document.body || !document.activeElement)) $("#app").querySelector(skad)?.focus({ preventScroll: true });
  dalej();
});

/* cena litra jak na pylonie: trzecia cyfra mała, u góry */
export const cenaL = (x, sr = _("{cu} za litr", { cu: "€" })) => { const [a, b] = x.toFixed(3).split("."), k = J === "en" ? "." : ","; return `<span class="cena"><span class="sr">${a}${k}${b} ${sr}</span><span aria-hidden="true">${a}${k}${b.slice(0, 2)}<sup>${b[2]}</sup></span></span>`; };

/* ---------- kwoty ---------- */
/* --n: liczba znaków, z niej CSS dobiera rozmiar, żeby długa kwota się zmieściła */
export const kwota = (id, txt) => `<div class="kwota" id="${id}" style="--n:${txt.length}"><span>${esc(txt)}</span></div>`;
export const dopasuj = i => i.style.setProperty("--n", Math.max(i.value.length, 3));

/* cyfry przewijają się jak licznik dystrybutora, wyrównane od prawej */
export function przewin(el, od) {
  const txt = el.firstChild, na = txt.textContent, cyf = s => [...s].filter(x => /\d/.test(x)).map(Number);
  if (spokoj() || od === na || !el.animate) return;
  const st = cyf(od), n = cyf(na).length;
  let k = 0;
  const rol = document.createElement("span");
  rol.className = "rol";
  rol.setAttribute("aria-hidden", "true");
  const ruch = [];
  for (const z of na) {
    const c = document.createElement("span");
    rol.append(c);
    if (!/\d/.test(z)) { c.textContent = z === " " ? "\u00a0" : z; continue; }
    const a = st[st.length - n + k] ?? 0, b = +z, ile = (b - a + 10) % 10 + (k === n - 1 ? 10 : 0);
    k++;
    c.className = "cyfra";
    c.innerHTML = `<span>${Array.from({ length: ile + 1 }, (_, i) => `<i>${(a + i) % 10}</i>`).join("")}</span>`;
    ruch.push([c.firstChild, ile]);
  }
  el.append(rol);
  el.classList.add("leci");
  Promise.all(ruch.map(([s, ile], i) => s.animate([{ transform: "none" }, { transform: `translateY(${(-100 * ile) / (ile + 1)}%)` }],
    { duration: 520 + i * 60, easing: "cubic-bezier(.3,.1,.2,1)", fill: "forwards" }).finished))
    .catch(() => {}).then(() => { rol.remove(); el.classList.remove("leci"); });
}
