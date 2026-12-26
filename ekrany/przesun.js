/* Przesunięcie wpisu w lewo odsłania „Zmień” i „Usuń”. Pionowe przewijanie zostaje (touch-action: pan-y), zwykłe dotknięcie działa jak dotąd. */
import { t as _ } from "../jezyk.js";

const SZER = 168;
export function przesuwanie(droga, { moze, zmien, usun }) {
  if (!droga) return;
  let w = null /* wiersz z odsłoniętymi przyciskami */, g = null /* trwający gest */, polknij = false;
  const akcje = document.createElement("div");
  akcje.className = "odsl";
  akcje.innerHTML = `<button type="button" data-a="z">${_("Zmień")}</button><button type="button" data-a="u">${_("Usuń")}</button>`;
  const zamknij = () => {
    if (w) w.style.transform = "";
    w = null;
    akcje.remove();
  };
  const odslon = el => {
    if (w !== el) zamknij();
    w = el;
    akcje.style.top = el.offsetTop + "px";
    akcje.style.height = el.offsetHeight + "px";
    droga.append(akcje);
  };
  droga.addEventListener("pointerdown", e => {
    polknij = false;
    if (akcje.contains(e.target)) return;
    const el = e.target.closest(".postoj");
    g = el && moze(el.dataset.c) ? { el, x: e.clientX, y: e.clientY, od: el === w ? -SZER : 0, idzie: false } : null;
    if (w && el !== w) zamknij();
  });
  droga.addEventListener("pointermove", e => {
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.idzie) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (g = null);
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      g.idzie = true;
      odslon(g.el);
      try { g.el.setPointerCapture(e.pointerId); } catch {}
      g.el.style.transition = "none";
    }
    g.teraz = Math.max(-SZER, Math.min(0, g.od + dx));
    g.el.style.transform = `translateX(${g.teraz}px)`;
  });
  const koniec = () => {
    if (!g?.idzie) return void (g = null);
    g.el.style.transition = "";
    polknij = true; /* puszczenie palca po przesunięciu to nie dotknięcie */
    if (g.teraz < -SZER / 3) g.el.style.transform = `translateX(${-SZER}px)`;
    else zamknij();
    g = null;
  };
  droga.addEventListener("pointerup", koniec);
  droga.addEventListener("pointercancel", koniec);
  droga.addEventListener("click", e => {
    const a = e.target.closest("[data-a]"), el = w;
    if (a && el) {
      const id = el.dataset.c;
      zamknij();
      return a.dataset.a === "z" ? zmien(id) : usun(id);
    }
    if (polknij || (el && e.target.closest(".postoj") === el)) {
      e.stopPropagation();
      if (!polknij) zamknij();
      polknij = false;
    }
  }, true);
}
