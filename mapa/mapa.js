/* Mapa paliw: stacje w okolicy i w trasie, plan tankowania, własne ceny z pylonu. mapa(opcje) otwiera okno; moduł ładuje dopiero mapaPaliw() z ekrany/ceny.js. Stan: mapa/stan.js. */
import { granice, moje } from "../droga.js";
import { t } from "../jezyk.js";
import { VADUZ, pamiec } from "../stacje.js";
import { IK } from "../znaki.js";
import { podepnijArkusz, odswiez, ustaw } from "./arkusz.js";
import { podepnijCzynnosci, doListy, znow } from "./czynnosci.js";
import { zew, sel, czek } from "./format.js";
import { poRuchu, dopytaj } from "./okolica.js";
import { MIEDZY, kurs } from "./pamiec.js";
import { styl, wczytajTlo, wczytajMape, leci } from "./podklad.js";
import { nowyStan, zyje } from "./stan.js";
import { gdzieJestem } from "./szukanie.js";
import { srednie, jedz } from "./trasa.js";
import { rysuj } from "./znaki-mapy.js";

const SZKIELET = `<h2 class="sr" id="m-t">${t("Mapa paliw")}</h2><div class="m-mapa" id="m-mapa"></div>
<div class="m-gora"><div class="m-pas"><button type="button" class="m-kw" id="m-x" aria-label="${t("Zamknij mapę")}">${IK.zamknij}</button>
<div class="m-tryb" role="group" aria-label="${t("Widok")}"><button type="button" data-tryb="okolica"><span>${t("W okolicy")}</span></button><button type="button" data-tryb="trasa"><span>${t("W trasie")}</span></button></div></div>
<div class="m-tablica" id="m-kier" hidden><button type="button" data-szukaj="skad"><small>${t("Z")}</small><b id="m-skad"></b></button><button type="button" class="m-odwroc" id="m-odwroc" aria-label="${t("Zamień kierunek")}">${IK.strzalka}</button><button type="button" data-szukaj="cel"><small>${t("Do")}</small><b id="m-cel"></b></button><div class="m-przez" id="m-przez"><button type="button" id="m-punkty"><small>${t("Przez")}</small><b></b></button><button type="button" data-szukaj="przez" id="m-dodaj">${IK.plus}<span>${t("Dodaj punkt")}</span></button></div></div></div>
<section class="m-ark" id="m-ark" aria-label="${t("Stacje i ceny")}">
<div class="m-nad"><button type="button" class="m-pal" id="m-pal">${IK.dystrybutor}<span></span></button><button type="button" class="m-kw" id="m-tu" aria-label="${t("Pokaż, gdzie jestem")}">${IK.tutaj}</button><p class="m-atr">© ${
  zew("https://www.openstreetmap.org/copyright", "OpenStreetMap")
  }, ${zew("https://openfreemap.org", "OpenFreeMap")}, ${zew("https://openmaptiles.org", "OpenMapTiles")}</p></div>
<div class="m-chwyt" id="m-chwyt"><button type="button" id="m-uchwyt" aria-label="${t("Rozwiń listę")}"><i></i></button><div class="m-nag" id="m-nag"></div></div>
<div class="m-tresc" id="m-tresc"></div><div class="sr" role="status" id="m-stan"></div></section>`;

/* rodzaj "p" | "d", dom = miejsce startu, cel; uzyj(cena, waluta, skąd) wraca do formularza przejazdu, lista() otwiera zwykłą listę cen */
export async function mapa({ rodzaj = "", dom, cel = null, zPrzejazdu = false, uzyj, lista, l100 } = {}) {
  if (document.querySelector("#mapa")) return;
  dom = dom && isFinite(dom.lat) && isFinite(dom.lng) ? dom : VADUZ;
  rodzaj = [rodzaj, pamiec().rodzaj].find(r => r === "p" || r === "d") || "";
  await Promise.all([styl("mapa.css"), styl("lib/maplibre-gl-5.24.2.css")]);
  if (document.querySelector("#mapa")) return;
  const d = document.createElement("dialog");
  d.id = "mapa";
  d.setAttribute("aria-labelledby", "m-t");
  d.innerHTML = SZKIELET;
  (document.querySelector("body>#toast") || document.body.lastChild).before(d);
  d.addEventListener("scroll", () => { d.scrollTop = 0; }); /* przewija się tylko lista; starsze Safari nie zna overflow: clip */
  d.showModal();
  const M = nowyStan(d, { rodzaj, dom, cel, zPrzejazdu, uzyj, lista, l100 });
  podepnijArkusz(M);
  podepnijCzynnosci(M);
  podepnijOkno(M);
  await pierwszyWidok(M);
}
export function zamknij(M) { if (M.d.open) M.d.close(); }
/* zamykanie: X, Esc i wstecz; zmiana sieci i rozmiaru */
function podepnijOkno(M) {
  let zHist = false;
  const wstecz = () => {
    zHist = true;
    if (M.widok !== "lista" && M.rodzaj) { try { history.pushState({ mapa: 1 }, ""); zHist = false; } catch {} doListy(M); } else zamknij(M);
  };
  try { history.pushState({ mapa: 1 }, ""); } catch {}
  const siec = () => { odswiez(M); if (navigator.onLine !== false) { if (M.tloBlad) wczytajTlo(M); znow(M, M.tryb === "trasa" ? "trasa" : "ceny"); } };
  const rozmiar = () => { ustaw(M); rysuj(M); };
  addEventListener("popstate", wstecz);
  addEventListener("online", siec);
  addEventListener("offline", siec);
  addEventListener("resize", rozmiar);
  M.d.addEventListener("cancel", e => { if (e.target !== M.d) return; if (M.widok !== "lista" && M.rodzaj) { e.preventDefault(); doListy(M); } });
  M.d.addEventListener("close", () => {
    M.seq++; clearTimeout(M.tm);
    if (M.przez.length || M.wybraneT.length) MIEDZY.sesja = { skad: M.skad, cel: M.cel, przez: M.przez, wybraneT: M.wybraneT, wybraneDla: M.wybraneDla };
    else if (M.zSesji) MIEDZY.sesja = null;
    removeEventListener("popstate", wstecz); removeEventListener("online", siec); removeEventListener("offline", siec); removeEventListener("resize", rozmiar);
    try { M.map?.remove(); } catch {}
    M.map = null; M.d.remove();
    if (!zHist && history.state?.mapa) history.back();
  });
}
async function pierwszyWidok(M) {
  odswiez(M);
  sel("#m-x").focus({ preventScroll: true });
  const mapaGotowa = wczytajMape(M);
  const swiat = Promise.all([granice().then(g => (M.gr = g)).catch(() => {}), srednie(M), kurs("CHF"),
    ...new Set(["p", "d"].flatMap(r => moje(r).map(s => s.cu))).values()].map(x =>
    (typeof x === "string" ? kurs(x) : x)))
    .then(() => zyje(M) && odswiez(M));
  if (M.tryb === "trasa") { jedz(M); await mapaGotowa; }
  else {
    /* zgoda już jest: mapa zaczyna tam, gdzie stoisz; bez zgody nie pyta sama */
    navigator.permissions?.query({ name: "geolocation" })
      .then(async p => {
        if (p.state !== "granted" || !zyje(M)) return;
        const m = await gdzieJestem(M);
        if (m && M.map && !M.ruszyl && M.tryb === "okolica" && M.widok === "lista") { leci(M, m, 11); poRuchu(M); }
      }).catch(() => {});
    await Promise.race([Promise.all([mapaGotowa, swiat]), czek(4000)]);
    dopytaj(M);
  }
}
