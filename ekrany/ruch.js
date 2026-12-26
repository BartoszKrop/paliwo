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
