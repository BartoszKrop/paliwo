/* „Powtórz” na górze nowego przejazdu: trzy ostatnie różne pary (cel, skład) z kwotą po dzisiejszej cenie. Dotknięcie od razu zapisuje. */
import { oddaj } from "../auto.js";
import { fuelCost } from "../calc.js";
import { moje } from "../droga.js";
import { t as _ } from "../jezyk.js";
import { nowsze, jazda } from "../pobyt.js";
import * as ceny from "../stacje.js";
import { T, S, save } from "../stan.js";
import { today, esc, wn, nm, fmt, uid, toast } from "../ui.js";
import { doCzasu, kursCHF } from "./miejsca.js";
import { rate, zapiszKoszt, zapytajOLicznik } from "./pola.js";

export const ostatniePary = t => {
  const m = new Map();
  [...t.costs].sort(nowsze).filter(c => jazda(c) && c.fu.c && c.sp).forEach(c => {
    const k = [c.w.toLowerCase(), c.by, ...[...c.sp].sort()].join(" ");
    if (!m.has(k)) m.set(k, c);
  });
  return [...m.values()].slice(0, 3);
};
/* świeża cena i kwota albo null; nigdy cena zapisana przy starym przejeździe ani zastępcza średnia, gdy stacje nie odpowiadają */
async function dzis(c, t, start, rodzaj) {
  if (!rodzaj) return null;
  try {
    const cel = { lat: c.fu.c.lat, lng: c.fu.c.lng, kraj: c.fu.c.k },
      w = await doCzasu(kursCHF().then(v => ceny.cenaDla(cel, rodzaj, v, start, moje(rodzaj))), 8000);
    if (w.bezStacji) return null;
    const fr = w.cu === t.cur ? 0 : (await rate(w.cu, t.cur, today())).v;
    if (w.cu !== t.cur && !(fr > 0)) return null;
    const p = Math.round(w.cena * 1000) / 1000;
    return { p, cu: w.cu, a: fuelCost(c.fu.km, c.fu.l, p), ...(fr ? { fr } : {}) };
  } catch { return null; }
}
/* box: miejsce w oknie; nieUda(c): bez ceny wypełnij formularz jak ten przejazd */
export function powtorz(t, box, { start, rodzaj, nieUda, tr }) {
  const lista = ostatniePary(t);
  if (!lista.length) return;
  const kto = c => [c.sp.filter(p => p !== "me").map(nm).join(", "), c.by === "me" ? "" : _("płaci {kto}", { kto: nm(c.by) })].filter(Boolean).join(", ");
  box.innerHTML = `<div class="lb" id="pow">${_("Powtórz")}</div><div role="group" aria-labelledby="pow">${lista.map((c, i) =>
    `<button type="button" class="row" data-pow="${i}"><span class="m">${esc(wn(c.w))}<small>${esc(kto(c))}</small></span><span class="v">…</span></button>`)
    .join("")}</div>`;
  const wyceny = lista.map((c, i) => dzis(c, t, start, rodzaj).then(v => {
    const el = box.querySelector(`[data-pow="${i}"] .v`);
    if (el) el.textContent = v ? fmt(Math.round(v.a * 100), v.cu) : "–";
    return v;
  }));
  let zajete = false;
  box.onclick = async e => {
    const b = e.target.closest("[data-pow]");
    if (!b || zajete) return;
    zajete = true;
    b.setAttribute("aria-busy", "true");
    const c = lista[b.dataset.pow], v = await wyceny[b.dataset.pow];
    zajete = false;
    b.removeAttribute("aria-busy");
    /* okno zamknięte albo pokazuje już co innego: nic nie zapisuj */
    if (!b.isConnected || !b.closest("dialog").open) return;
    if (!v) return nieUda(c);
    const o = {
      id: uid(), w: c.w, a: v.a, cu: v.cu, dt: today(), by: c.by, at: Date.now(), ...(v.fr ? { fr: v.fr } : {}),
      sp: [...c.sp], ...(tr() ? { tr: tr() } : {}), fu: { ...c.fu, p: v.p }
    };
    const okno = b.closest("dialog"), po = () => { toast(_("Dodano") + ": " + wn(o.w) + ", " + fmt(Math.round(o.a * 100), o.cu), _("Cofnij"),
      () => { const x = T(t.id); if (x) { x.costs = x.costs.filter(y => y.id !== o.id); oddaj(o.id); save(); } }); zapytajOLicznik(t, o); };
    S.fuel = { l: c.fu.l };
    if (zapiszKoszt(t, o, po) !== null) okno.close();
  };
}
