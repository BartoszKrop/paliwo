/* Drobne ruchy po zmianie danych (tylko przesunięcie i krycie): nowy wpis robi sobie miejsce, kwota dolicza do nowej. */
import { fmt, spokoj } from "../ui.js";

/* wpisy pod nowym zjeżdżają o jego wysokość (razem z nagłówkiem dnia, jeśli to pierwszy wpis tego dnia) */
export function odslon(el) {
  if (!el || spokoj() || !el.animate) return;
  const d = el.previousElementSibling, po = el.nextElementSibling,
    nowe = d && d.matches(".dzien") && (!po || po.matches(".dzien")) ? [d, el] : [el],
    h = nowe.reduce((a, x) => a + x.offsetHeight, 0), jak = { duration: 260, delay: 120, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" };
  for (let x = el.nextElementSibling; x; x = x.nextElementSibling) x.animate([{ transform: `translateY(${-h}px)` }, { transform: "none" }], jak);
  nowe.forEach(x => x.animate([{ opacity: 0 }, { opacity: 1 }], jak));
}
/* kwota w #ile od starej do nowej w 400 ms; właściwy tekst już tam jest, liczy tylko nakładka (z atrybutu, więc nie dubluje treści) */
export function dolicz(el, od, na, cu) {
  if (!el || od === na || spokoj()) return;
  const n = document.createElement("span");
  n.className = "licz";
  n.setAttribute("aria-hidden", "true");
  el.append(n);
  el.classList.add("leci");
  let start;
  const krok = t => {
    const x = Math.min(1, (t - (start ??= t)) / 400);
    n.dataset.t = fmt(Math.round(od + (na - od) * x), cu);
    if (x < 1 && n.isConnected) return requestAnimationFrame(krok);
    n.remove();
    el.classList.remove("leci");
  };
  n.dataset.t = fmt(od, cu);
  requestAnimationFrame(krok);
}

/* Ostatni dług oddany. rozliczanie() woła się przed przerysowaniem (zapamiętuje, co było), zwrócona funkcja po nim:
   wiersze przelewów wyjeżdżają co 120 ms (najwyżej pięć po kolei, reszta razem), kwota schodzi do zera, potem skos. Dotknięcie przerywa. */
export function rozliczanie(app, od, cu) {
  if (spokoj() || !app.animate) return null;
  const miejsce = el => { const r = el.getBoundingClientRect(); return `position:absolute;left:${r.left + scrollX}px;top:${r.top + scrollY}px;width:${r.width}px;height:${r.height}px;margin:0`; },
    wiersze = [...app.querySelectorAll(".dlugi>.para")].map(el => [el.cloneNode(true), miejsce(el)]), ile = app.querySelector("#ile");
  let stara = null;
  if (ile && od) {
    const s = getComputedStyle(ile);
    stara = document.createElement("div");
    stara.style.cssText = miejsce(ile) + `;font:${s.font};letter-spacing:${s.letterSpacing};color:${s.color}`;
    stara.textContent = fmt(od, cu);
  }
  return () => {
    const duchy = document.createElement("div"), czas = Math.max(Math.min(wiersze.length, 5) - 1, 0) * 120 + 300, szyld = app.querySelector(".szyld"), zero = app.querySelector(".zero");
    duchy.className = "duchy dlugi";
    duchy.setAttribute("aria-hidden", "true");
    wiersze.forEach(([el, gdzie], i) => {
      el.style.cssText = gdzie;
      el.querySelectorAll("*").forEach(x => [...x.attributes].forEach(a => (a.name === "id" || a.name.startsWith("data-")) && x.removeAttribute(a.name)));
      duchy.append(el);
      el.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(100%)", opacity: 0 }], { duration: 300, delay: Math.min(i, 4) * 120, easing: "cubic-bezier(.5,0,.8,.4)", fill: "both" });
    });
    if (stara) duchy.append(stara);
    document.body.append(duchy);
    szyld?.style.setProperty("--po", czas + "ms");
    const ukryte = zero && stara ? zero.animate([{ opacity: 0 }, { opacity: 0 }], { duration: czas, fill: "backwards" }) : null;
    let start, koniec = false;
    const stop = () => {
      if (koniec) return;
      koniec = true;
      duchy.remove();
      ukryte?.cancel();
      szyld?.style.setProperty("--po", "0ms");
      removeEventListener("pointerdown", stop, true);
    };
    const krok = t => {
      if (koniec) return;
      const x = Math.min(1, (t - (start ??= t)) / czas);
      if (stara) stara.textContent = fmt(Math.round(od * (1 - x)), cu);
      if (x < 1 && duchy.isConnected) requestAnimationFrame(krok);
      else stop();
    };
    addEventListener("pointerdown", stop, true);
    requestAnimationFrame(krok);
  };
}
