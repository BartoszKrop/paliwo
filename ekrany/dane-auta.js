/* Dane z auta w jego oknie: daneAuta() rysuje to, co przyszło z Pleos (najważniejsze, „Znajdź auto”, pełna lista), podlaczDane() dopytuje o nowe. */
import { profil, splaszcz, pobierzWszystko } from "../auto.js";
import { t as _ } from "../jezyk.js";
import { esc, lb, $ } from "../ui.js";

const SWIEZE = 2 * 6e4;
const godzina = ms => new Date(ms).toLocaleString(document.documentElement.lang || "pl", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ZAMKNIETE = ["locked", "closed"];
/* null = auto nic nie podało */
const zamkniete = x => { const w = x.filter(v => v != null); return w.length ? (w.every(v => ZAMKNIETE.includes(v)) ? _("Zamknięte") : _("Otwarte")) : null; };

function wiersze(d) {
  const jazda = d.driving || {}, naped = d.powertrains || {}, stan = d.status || {}, kola = (stan.tire || []).flatMap(o => [o?.left, o?.right]).filter(v => v != null);
  const zasieg = (naped.distanceToEmpties || []).find(z => +z?.value > 0), paliwo = naped.engine?.fuelLevel, ost = stan.warnings;
  return [
    [_("Licznik"), jazda.odometer?.value > 0 ? `${lb(jazda.odometer.value, 1)} ${jazda.odometer.unit || "km"}` : null],
    [_("Zasięg"), zasieg ? `${zasieg.value} ${zasieg.unit || "km"}` : null],
    [_("Paliwo"), paliwo != null ? `${lb(+paliwo, 0)}%` : null],
    [_("Zapłon"), { on: _("Włączony"), off: _("Wyłączony") }[jazda.ignition?.status]],
    [_("Drzwi"), zamkniete((stan.doors || []).flatMap(o => [o?.left, o?.right]))],
    [_("Maska"), zamkniete([stan.hood])],
    [_("Bagażnik"), zamkniete([stan.trunk])],
    [_("Opony"), kola.length ? kola.join(" / ") : null],
    [_("Ostrzeżenia"), Array.isArray(ost) ? (ost.length ? ost.map(o => (typeof o === "string" ? o : JSON.stringify(o))).join(", ") : _("Brak")) : null]
  ];
}
function mapa(d) {
  const p = d.locations?.location, sz = +p?.latitude, dl = +p?.longitude;
  if (p?.latitude == null || p?.longitude == null || !(Math.abs(sz) <= 90 && Math.abs(dl) <= 180) || (!sz && !dl)) return "";
  return `<a class="btn pri auznajdz" href="https://www.google.com/maps/dir/?api=1&amp;destination=${sz},${dl}&amp;travelmode=walking" target="_blank" rel="noopener noreferrer">${_("Znajdź auto")}</a>
  <p class="aukiedy">${_("Położenie z {kiedy}", { kiedy: esc(godzina(Date.parse(d.locations.timestamp) || Date.now())) })}</p>`;
}
export function daneAuta() {
  const a = profil(), d = a?.dane;
  if (!a?.pleos) return "";
  if (!d) return `<div id="audane"><h3>${_("Dane z auta")}</h3><p class="st wait" id="aust2" role="status">${_("Pytam auto…")}</p></div>`;
  const kiedy = Date.parse(d.driving?.timestamp) || a.at;
  return `<div id="audane"><h3>${_("Dane z auta")}</h3><p class="aukiedy">${_("Auto wysłało je {kiedy}", { kiedy: esc(godzina(kiedy)) })}</p>
  <dl class="audl">${wiersze(d).map(([n, w]) => `<div><dt>${n}</dt><dd${w == null ? ' class="nic"' : ""}>${w == null ? _("nie podało") : esc(w)}</dd></div>`).join("")}</dl>
  ${mapa(d)}<button type="button" class="btn" id="auodsw">${_("Zapytaj ponownie")}</button><p class="st" id="aust2" role="status"></p>
  <details class="ausurowe"><summary>${_("Wszystko, co przyszło")}</summary>${Object.entries(d).map(([n, x]) => `<h4>${esc(n)}</h4>${x?.brak
    ? `<p class="aukiedy">${_("Brak danych, kod {kod}", { kod: esc(x.brak) })}</p>`
    : `<dl class="audl">${splaszcz(x).map(([k, w]) => `<div><dt>${esc(k)}</dt><dd${w == null ? ' class="nic"' : ""}>${w == null ? _("puste") : esc(w)}</dd></div>`).join("")}</dl>`}`).join("")}</details></div>`;
}
/* poZmianie: licznik się ruszył, więc okno trzeba narysować od nowa */
export function podlaczDane(poZmianie) {
  const el = $("#audane");
  if (!el) return;
  const pytaj = async () => {
    const st = $("#aust2"), b = $("#auodsw");
    if (b) b.disabled = true;
    st.className = "st wait";
    st.textContent = _("Pytam auto…");
    try {
      const zmiana = await pobierzWszystko(), teraz = $("#audane");
      if (!teraz) return zmiana && poZmianie(false);
      if (zmiana) return poZmianie(true);
      const otwarte = teraz.querySelector("details")?.open;
      teraz.outerHTML = daneAuta();
      if (otwarte) $("#audane details").open = true;
      podlaczDane(poZmianie);
    } catch (e) {
      if (!st.isConnected) return;
      if (b) b.disabled = false;
      st.className = "st bad";
      st.textContent = e.message;
    }
  };
  if ($("#auodsw")) $("#auodsw").onclick = pytaj;
  if (Date.now() - (profil().daneO || 0) > SWIEZE) pytaj();
}
