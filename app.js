/* Start aplikacji: spina ekrany, bazę, Mountained i service worker. Ekrany są w ekrany/, mapa plików w CLAUDE.md. */
import * as cloud from "./cloud.js";
import { sprawdzLicznik } from "./ekrany/auto.js";
import { appMt } from "./ekrany/mountained.js";
import { status } from "./ekrany/start.js";
import { przejdz, render, zPrzodu } from "./ekrany/widok.js";
import { t as _ } from "./jezyk.js";
import * as mt from "./mountained.js";
import { pobytNaStart } from "./pobyt.js";
import { KEY, ustawS, data, S, utrwal, ustawNowych, uszkodzone } from "./stan.js";
import { komunikat, dlg, wolne, gdyWolne } from "./ui.js";

const zamknijOkna = () => [...document.querySelectorAll("dialog[open]")].reverse().forEach(d => d.close());
addEventListener("hashchange", () => { zamknijOkna(); przejdz(); });
/* druga otwarta karta: nie nadpisuj jej zmian */
addEventListener("storage", e => { if (e.key === KEY && e.newValue) { ustawS(JSON.parse(e.newValue)); zamknijOkna(); render(); } });
mt.init(appMt);
/* powrót z Google czyści adres od razu, zanim render() szuka w nim wyjazdu; reszta w tle */
const wrocil = mt.powrot();
/* uruchomienie bez adresu otwiera od razu ostatni pobyt; „wstecz” prowadzi na start. Odświeżenie strony tego nie powtarza */
try {
  const swiezo = !sessionStorage.getItem("paliwo.sesja"), p = swiezo && !location.hash && !location.search && pobytNaStart();
  sessionStorage.setItem("paliwo.sesja", "1");
  if (p) { history.pushState(null, "", "#" + p.id); zPrzodu(); }
} catch {}
render();
sprawdzLicznik();
document.addEventListener("visibilitychange", () => { if (!document.hidden) sprawdzLicznik(); });
wrocil.then(x => x && komunikat(_("Połączono z Mountained")), e => komunikat(e.message));
if (uszkodzone) {
  mt.zapomnij();
  komunikat(_("Nie udało się odczytać danych w telefonie"));
}
cloud.init({
  odNowa: uszkodzone,
  get: data,
  put: d => {
    /* usunięte albo odłączone na innym telefonie nie może tu wrócić z Mountained */
    S.trips.forEach(t => { if (t.mt && !d.trips.some(x => x.mt === t.mt)) mt.ukryj(t.mt); });
    S.ppl = d.ppl;
    S.trips = d.trips;
    utrwal();
    render();
    mt.soon();
  },
  busyUI: () => dlg.open && !dlg.querySelector("#kd"),
  onState: status
});
dlg.addEventListener("close", () => { if (!dlg.open) ustawNowych([]); cloud.soon(); mt.soon(); });
/* nowa wersja przejęła stronę: jedno odświeżenie, ale nie w trakcie pisania i nie zanim zniknie „Cofnij” */
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  let byl = !!sw.controller, czeka = false, raz = false;
  const odswiez = () => { if (czeka && !raz && wolne()) { raz = true; location.reload(); } };
  gdyWolne(odswiez);
  sw.addEventListener("controllerchange", () => { if (byl) { czeka = true; odswiez(); } byl = true; });
  sw.register("sw.js").catch(() => {});
}
