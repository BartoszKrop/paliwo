/* Przełączanie ekranów: render() rysuje start albo wyjazd według adresu (#id), przejdz() robi to z animacją tablicy, goHome() wraca. */
import { trip } from "../stan.js";
import { $, zFokusem, wn, spokoj } from "../ui.js";
import { home } from "./start.js";
import { tripView } from "./wyjazd.js";

export const app = $("#app");
export let widok = {}; /* co widać teraz: { id, kwota, done, settle } */
export const ustawWidok = w => { widok = w; };
export function render() {
  zFokusem(app, () => {
    const t = trip(), was = [...app.querySelectorAll("details[id]")].map(d => [d.id, d.open]);
    document.title = t ? wn(t.name) + ", Paliwo" : "Paliwo";
    t ? tripView(t) : home();
    was.forEach(([i, on]) => { const d = document.getElementById(i); if (d) d.open = on; });
  });
}
export const pasek = k => ($("meta[name=theme-color]").content = k);
const tablica = id => app.querySelector(`[data-t="${CSS.escape(id)}"]`);
/* tablica ze startu staje się nagłówkiem wyjazdu i z powrotem */
let startY = 0;
export function przejdz() {
  const t = trip(), id = t ? t.id : widok.id, zmien = () => { render(); scrollTo(0, t ? 0 : startY); };
  if (!widok.id) startY = scrollY;
  if (!document.startViewTransition || spokoj() || !id || document.hidden) return zmien();
  const a = t ? tablica(id) : $(".szyld");
  if (a) a.style.viewTransitionName = "tablica";
  let b;
  const v = document.startViewTransition(() => { zmien(); b = t ? $(".szyld") : tablica(id); if (b) b.style.viewTransitionName = "tablica"; });
  v.ready.catch(() => {});
  v.finished.catch(() => {}).then(() => { if (b) b.style.viewTransitionName = ""; });
}
/* strzałka „wstecz” cofa historię, żeby systemowe „wstecz” nie wracało potem do wyjazdu */
let inApp = false;
export const zPrzodu = () => { inApp = true; }; /* wyjazd otwarto z ekranu startowego */
export const wejdz = id => { zPrzodu(); location.hash = id; };
export function goHome() {
  if (inApp) { inApp = false; history.back(); }
  else { history.replaceState(null, "", location.pathname); przejdz(); }
}
