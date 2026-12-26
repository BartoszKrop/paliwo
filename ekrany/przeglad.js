/* Przeglądy pobytu: paliwoForm() ile poszło na paliwo w kolejnych miesiącach (z przejazdów, pole fu). */
import { baseCents } from "../calc.js";
import { t as _ } from "../jezyk.js";
import { jazda, miesN, naMiesiac } from "../pobyt.js";
import { okno, fmt, lb, dlg } from "../ui.js";

/* miesiące od najnowszego: kwota w walucie pobytu (przejazd bez kursu się nie liczy), kilometry i litry */
export function paliwoMiesiace(t) {
  const m = new Map();
  t.costs.filter(jazda).forEach(c => {
    const k = c.dt.slice(0, 7), x = m.get(k) || { m: k, v: 0, km: 0, l: 0 };
    x.v += baseCents(t, c) || 0;
    x.km += c.fu.km;
    x.l += (c.fu.km * c.fu.l) / 100;
    m.set(k, x);
  });
  return [...m.values()].sort((a, b) => b.m.localeCompare(a.m));
}
export function paliwoForm(t) {
  const l = paliwoMiesiace(t), suma = l.reduce((a, x) => a + x.v, 0), naj = Math.max(...l.map(x => x.v), 1),
    droga = x => lb(x.km, 0) + " km, " + lb(x.l, 1) + " l";
  okno({
    title: _("Paliwo"),
    body: `<div class="wynik"><p>${_("Razem w przejazdach")}</p><b>${fmt(suma, t.cur)}</b></div>
    <p class="za">${droga({ km: l.reduce((a, x) => a + x.km, 0), l: l.reduce((a, x) => a + x.l, 0) })}</p>
    <div class="slupy">${l.map(x => `<button type="button" class="slup" data-m="${x.m}"><span class="m">${miesN(x.m)}</span><span class="v">${fmt(x.v, t.cur)}</span>
      <i aria-hidden="true" style="width:${Math.max((x.v / naj) * 100, 2).toFixed(1)}%"></i><small>${droga(x)}</small></button>`).join("")}</div>`
  });
  dlg.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => naMiesiac(t, b.dataset.m)));
}
