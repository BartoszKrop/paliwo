/* „Skąd ta kwota”: rachunek przejazdu w wierszach; każdy prowadzi do pola z daną liczbą (data-r0). */
import { SYM } from "../calc.js";
import { t as _, ile } from "../jezyk.js";
import { esc, lb } from "../ui.js";
import { poOsobie } from "./pola.js";

export function rachunek(el, { km, l, p, a, cu, n, skad }) {
  const w = km > 0 && l > 0 && p > 0 ? [
    ["fk", _("Kilometry"), lb(km, 1) + " km"],
    ["fl", _("Spalanie"), lb(l, 1) + " l/100 km, " + lb((km * l) / 100, 1) + " l"],
    ["fp", _("Cena litra"), lb(p, 3, 2) + " " + (SYM[cu] || cu) + (skad ? ", " + skad : "")],
    ...(a > 0 && n ? [["cq", _("Podział"), ile(n, "osoba", "osoby", "osób") + (n > 1 ? ", " + poOsobie(a, n, cu) : "")]] : [])
  ] : [];
  el.innerHTML = w.map(([id, co, ile_]) => `<button type="button" data-r0="${id}"><span>${co}</span><b>${esc(ile_)}</b></button>`).join("");
}
