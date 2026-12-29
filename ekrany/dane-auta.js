/* Widok auta w jego oknie: widokAuta() rysuje auto z góry ze stanem drzwi, zasięg, licznik i „Znajdź auto”; surowe() pełną listę z Pleos;
   zapytajAuto() dopytuje o nowe dane i prosi o narysowanie okna od nowa. */
import { profil, zapiszProfil, splaszcz, stanAuta, pobierzWszystko } from "../auto.js";
import { zbior } from "../jazdy.js";
import { t as _ } from "../jezyk.js";
import { adres } from "../stacje.js";
import { dzieli } from "../trasy.js";
import { esc, wn, lb, $, dlg } from "../ui.js";
import { IK } from "../znaki.js";

const SWIEZE = 2 * 6e4;
const godzina = ms => new Date(ms).toLocaleString(document.documentElement.lang || "pl", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const CZESCI = () => ({ lp: _("lewe przednie drzwi"), pp: _("prawe przednie drzwi"), lt: _("lewe tylne drzwi"), pt: _("prawe tylne drzwi"), maska: _("maska"), bagaznik: _("bagażnik") });

/* auto z góry, przodem w prawo, na miejscu parkingowym; otwarte części są czerwone i odchylone */
function rysunek(s) {
  const o = s?.otwarte || [], drzwi = (id, x, gora) => {
    const y = gora ? 46 : 144, z = gora ? -1 : 1;
    return o.includes(id) ? `<path d="M${x + 40} ${y} L${x + 12} ${y + z * 30}" stroke="#FF5A5F" stroke-width="8" stroke-linecap="round"/>`
      : `<path d="M${x} ${y - z * 3} V${y - z * 15} M${x + 40} ${y - z * 3} V${y - z * 15}" stroke="#929DA2" stroke-width="2"/>`;
  };
  const klodka = !s || (!s.zamkniete && !o.length && !s.odblokowane) ? "" : `<g transform="translate(150 95)"><circle r="19" fill="${s.zamkniete ? "#00703C" : "#CC1220"}"/><path d="${
    s.zamkniete ? "M-5 -2V-6a5 5 0 0 1 10 0V-2" : "M-5 -2V-7a5 5 0 0 1 10 0"}" fill="none" stroke="#fff" stroke-width="3"/><rect x="-8" y="-2" width="16" height="12" rx="2" fill="#fff"/></g>`;
  return `<svg viewBox="0 0 340 190" aria-hidden="true"><path d="M318 14H22V176H318" fill="none" stroke="#fff" stroke-width="5"/>
  <path d="M84 40h34v8H84zM224 40h34v8h-34zM84 142h34v8H84zM224 142h34v8h-34z" fill="#929DA2"/>
  <path d="M66 45H262C286 45 298 62 298 95S286 145 262 145H66C50 145 44 134 44 95S50 45 66 45Z" fill="#fff"/>
  <path d="M44 95C44 134 50 145 66 145H262C286 145 298 128 298 95Z" fill="#E1E6E8"/>
  ${o.includes("maska") ? '<path d="M240 52H262C280 52 290 66 290 95S280 138 262 138H240Z" fill="#CC1220"/>' : '<path d="M244 56Q250 95 244 134" fill="none" stroke="#929DA2" stroke-width="2"/>'}
  ${o.includes("bagaznik") ? '<path d="M72 52C54 52 50 66 50 95S54 138 72 138Z" fill="#CC1220"/>' : ""}
  <path d="M208 58Q234 62 236 95T208 132Q216 95 208 58ZM96 60Q80 66 80 95T96 130Q92 95 96 60Z" fill="#3B474D"/>
  <path d="M104 52H200L194 59H110ZM104 138H200L194 131H110Z" fill="#3B474D"/>
  <path d="M284 60 293 72 289 78 280 64ZM284 130 293 118 289 112 280 126Z" fill="#FFC800"/><path d="M47 66h6v14h-6zM47 110h6v14h-6z" fill="#CC1220"/>
  <path d="M206 45 212 36 219 37 217 45ZM206 145 212 154 219 153 217 145Z" fill="#fff"/>
  ${drzwi("lp", 162, true)}${drzwi("lt", 116, true)}${drzwi("pp", 162, false)}${drzwi("pt", 116, false)}${klodka}</svg>`;
}
const zdanie = s => (!s ? "" : s.otwarte.length ? _("Otwarte: {co}", { co: s.otwarte.map(x => CZESCI()[x]).join(", ") })
  : s.silnik ? _("Silnik pracuje") : s.odblokowane ? _("Niezamknięte") : s.zamkniete ? _("Zamknięte") : _("Zaparkowane"));

export function widokAuta() {
  const a = profil(), s = a.dane ? stanAuta(a.dane) : null, zle = s && (s.otwarte.length || (s.odblokowane && !s.silnik));
  const liczby = [s?.zasieg && [`${lb(s.zasieg, 0)} km`, _("zasięg")], s?.paliwo != null && [`${lb(s.paliwo, 0)}%`, _("paliwo")], a.km && [`${lb(a.km, 0)} km`, _("licznik")]].filter(Boolean);
  return `<div class="auwidok">${zdanie(s) ? `<p class="austan${zle ? " zle" : ""}">${esc(zdanie(s))}</p>` : ""}${rysunek(s)}
  ${liczby.length ? `<div class="auliczby">${liczby.map(([w, n]) => `<div><b>${w}</b><span>${n}</span></div>`).join("")}</div>` : ""}</div>
  ${s?.ostrzezenia.length ? `<p class="auostrz">${_("Auto ostrzega: {co}", { co: esc(s.ostrzezenia.join(", ")) })}</p>` : ""}
  ${kiedyAuto()}`;
}
export function kiedyAuto() {
  const a = profil(), s = a?.dane ? stanAuta(a.dane) : null;
  return `${a?.pleos ? `<div class="aukiedy"><span id="aust2" role="status">${a.at && (a.dane || a.daneO) ? _("Dane z auta: {kiedy}", { kiedy: esc(godzina(s?.kiedy || a.at)) }) : _("Pytam auto…")}</span><button type="button" id="auodsw">${_("Odśwież")}</button></div>` : ""}`;
}
/* glowny: żółty tylko wtedy, gdy nie czekają kilometry do przypisania */
export function znajdzAuto(glowny) {
  const p = miejsceAuta();
  return p ? `<a class="btn${glowny ? " pri" : ""} auznajdz" ${doAuta(p)}>${_("Znajdź auto")}</a>` : "";
}
const doAuta = p => `href="https://www.google.com/maps/dir/?api=1&amp;destination=${+p.sz},${+p.dl}&amp;travelmode=walking" target="_blank" rel="noopener noreferrer"`;
/* ostatnie znane miejsce postoju: z pytania w tle albo z okna auta, to nowsze */
function miejsceAuta() {
  const a = profil(), s = a?.dane ? stanAuta(a.dane) : null, z = s?.miejsce ? { ...s.miejsce, at: s.kiedy || 0 } : null;
  return a?.stoi && a.stoi.at >= (z?.at || 0) ? a.stoi : z;
}
/* cel znanej trasy, który kończy się w tym miejscu */
const znaneMiejsce = p => zbior().tr.filter(t => t.n && !t.pr).map(t => ({ n: t.n, d: dzieli(t.nogi[0].k, p) })).filter(x => x.d !== null && x.d <= 0.25).sort((a, b) => a.d - b.d)[0]?.n || "";
/* tablica na starcie: gdzie stoi auto; dotknięcie prowadzi do niego pieszo */
export function gdzieAuto(wOknie) {
  const p = miejsceAuta(), a = profil();
  if (!p) return "";
  const ad = a.adres && dzieli(a.adres, p) < 0.03 ? a.adres.n : "", n = znaneMiejsce(p);
  return `<a class="tablica biala auto gdzieauto${wOknie ? " auznajdz" : ""}"${wOknie ? "" : ' id="gdzauto"'} ${doAuta(p)}><span class="gzt"><span class="nazwa">${esc([n && wn(n), ad].filter(Boolean).join(", ") || _("Znajdź auto"))}</span><small>${
    _("Tu stoi auto")}${p.at ? ", " + esc(godzina(p.at)) : ""}</small></span>${IK.idz}</a>`;
}
/* adres dopytuje się raz na nowe miejsce; bez odpowiedzi zostaje samo „Znajdź auto”. true, gdy jest nowy */
export async function opiszMiejsce() {
  const p = miejsceAuta(), a = profil();
  if (!p || (a.adres && dzieli(a.adres, p) < 0.03)) return false;
  const n = await adres({ lat: p.sz, lng: p.dl }).catch(() => "");
  if (n) zapiszProfil({ adres: { sz: p.sz, dl: p.dl, n } });
  return !!n;
}
const DZIALY = () => ({
  driving: _("Stan jazdy"), powertrains: _("Zasięg i paliwo"), locations: _("Położenie"), status: _("Drzwi, opony, klimatyzacja"), batteries: _("Bateria"),
  "driving/data": _("Historia: jazdy"), "status/data": _("Historia: drzwi i opony"), "powertrains/data": _("Historia: silnik"), speed: _("Historia: prędkość")
});
export function surowe() {
  const d = profil().dane;
  if (!d) return "";
  let puste = 0;
  /* bez pól, których auto nie podało, i bez baterii napędowej w aucie spalinowym */
  const pola = x => splaszcz(x).filter(([k, w]) => { const jest = w !== null && w !== "invalid" && w !== "[]" && !/^… /.test(w); if (!jest) puste++; return jest; }),
    spalinowe = !d.batteries?.charge?.stateOfCharge && !d.batteries?.charge?.batteryCapacity;
  return `<details class="ausurowe" id="ausurowe"><summary>${_("Wszystko, co przyszło")}</summary>${Object.entries(d).filter(([n]) => n !== "batteries" || !spalinowe).map(([n, x]) => `<h4>${DZIALY()[n] || esc(n)}</h4>${x?.brak
    ? `<p>${_("Brak danych, kod {kod}", { kod: esc(x.brak) })}</p>`
    : `<dl class="audl">${pola(x).map(([k, w]) => `<div><dt>${esc(k)}</dt><dd>${esc(w)}</dd></div>`).join("")}</dl>`}`).join("")}${
    puste ? `<p class="aupuste">${_("Pominięte puste pola: {n}", { n: puste })}</p>` : ""}</details>`;
}
/* odnow(): rysuje ekran i okno od nowa; nie w trakcie pisania, bo pole zniknęłoby spod palca */
export function zapytajAuto(odnow) {
  const b = $("#auodsw");
  if (!b) return;
  const pytaj = async () => {
    const st = $("#aust2");
    b.disabled = true;
    st.className = "";
    st.textContent = _("Pytam auto…");
    try {
      await pobierzWszystko();
      const pisze = dlg.querySelector("input:focus");
      odnow(st.isConnected && !pisze);
      if (pisze && st.isConnected) { b.disabled = false; st.textContent = _("Są nowe dane, otwórz okno ponownie"); }
    } catch (e) {
      if (!st.isConnected) return;
      b.disabled = false;
      st.className = "zle";
      st.textContent = e.message;
    }
  };
  b.onclick = pytaj;
  if (Date.now() - (profil().daneO || 0) > SWIEZE) pytaj();
}
