/* Rachunki dla ekranów: rozliczenie wyjazdu, miesiące pobytu, przejazdy, kolejność osób, wybrany miesiąc. Bez HTML. */
import { balances, przelewy, miesiace, wMiesiacu } from "./calc.js";
import { render } from "./ekrany/widok.js";
import { t as _, J, ile as liczba } from "./jezyk.js";
import { miesiacN } from "./paragon.js";
import { S } from "./stan.js";
import { today, date, lb, dlg } from "./ui.js";

/* bez kursu suma jest niepełna, więc wyjazd nie jest jeszcze rozliczony */
export const koniec = t => { const b = balances(t); return b.total > 0 && !b.missing && !przelewy(t).length; };
export const dzien = d => (d === today() ? _("Dziś") : date(d, { day: "numeric", month: "long", ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }) }));
export const teraz = () => today().slice(0, 7);
export const miesN = (m, rok) => miesiacN(m, rok || m.slice(0, 4) !== teraz().slice(0, 4));
/* w środku zdania: po polsku małą literą */
export const miesM = (m, rok) => (J === "pl" ? miesN(m, rok).toLowerCase() : miesN(m, rok));
export const PAL = /paliw|tankow|\btank(en|ung|stelle)?\b|benzyn|benzin|diesel|sprit|treibstoff|\bfuel|\bpetrol\b/i;
export const jazda = c => !!c.fu && !PAL.test(c.w);
export const kogo = c => (c.sh ? Object.keys(c.sh) : c.sp);
export const nowsze = (a, b) => (a.dt === b.dt ? b.at - a.at : a.dt < b.dt ? 1 : -1);
export const trasy = w => {
  const x = w.costs.filter(c => c.fu);
  return x.length ? `${liczba(x.length, "przejazd", "przejazdy", "przejazdów")}, ${lb(x.reduce((a, c) => a + c.fu.km, 0), 0)} km` : "";
};
/* przelewy między Tobą a osobą (albo każdym); netto: + dostajesz */
export const zeMna = (w, p) => przelewy(w).filter(x => (x.from === "me" || x.to === "me") && (!p || x.from === p || x.to === p));
export const netto = xs => xs.reduce((a, x) => a + (x.to === "me" ? x.v : -x.v), 0);
/* od ostatnio jeżdżących; Ty zawsze pierwszy */
export const kolejno = t => [...new Set(["me", ...[...t.costs].sort(nowsze).flatMap(c => [...kogo(c), c.by]), ...t.ppl])];
/* spalanie, cena i waluta z najnowszego przejazdu ze wszystkich wyjazdów, więc są też na drugim telefonie */
export const ostatniePaliwo = () => S.trips.flatMap(t => t.costs.filter(c => c.fu)).sort(nowsze)[0];
/* wybrany miesiąc pobytu, do zamknięcia aplikacji */
export const wybrany = {};
/* wpis dodany przed chwilą: ekran wyjazdu raz pokaże, gdzie trafił */
export const nowyWpis = { id: null };
export const miesPobytu = t => wybrany[t.id] || teraz();
export const lista = t => [...new Set([...miesiace(t, teraz()), miesPobytu(t)])].sort().reverse();
export const naMiesiac = (t, m) => { wybrany[t.id] = m; if (dlg.open) dlg.close(); render(); };
/* cały pobyt trafia na koniec dopiero, gdy rozliczono każdy miesiąc i od dawna nikt nie jeździł */
/* ostatnio otwarty pobyt: na nim działają przyciski ze startu i skrót przy uruchomieniu */
const OSTATNI = "paliwo.ostatni";
const ostatnio = () => { try { return JSON.parse(localStorage.getItem(OSTATNI)) || {}; } catch { return {}; } };
export const uzytoPobytu = id => { try { localStorage.setItem(OSTATNI, JSON.stringify({ id, at: Date.now() })); } catch {} };
export const pobyty = () => S.trips.filter(t => t.mies).sort((a, b) => b.at - a.at);
export const biezacyPobyt = () => pobyty().find(t => t.id === ostatnio().id) || pobyty()[0];
/* pobyt do otwarcia od razu: używany w ostatnich 7 dniach i z czymś do rozliczenia */
export const pobytNaStart = () => {
  const o = ostatnio(), t = pobyty().find(x => x.id === o.id);
  return t && Date.now() - o.at < 7 * 864e5 && !pobytKoniec(t) ? t : null;
};
export const pobytKoniec = t => {
  const ost = t.costs.map(c => c.dt).sort().pop(), [r, m] = teraz().split("-").map(Number),
    poprz = m > 1 ? r + "-" + String(m - 1).padStart(2, "0") : r - 1 + "-12";
  return !!ost && ost.slice(0, 7) < poprz && miesiace(t).every(x => { const w = wMiesiacu(t, x); return !przelewy(w).length && !balances(w).missing; });
};
