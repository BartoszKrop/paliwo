/* Twoje auto na ekranach: kartaAuta() + kartaKlik() na starcie i w pobycie, oknoAuta() (licznik i przypisanie kilometrów), sekcjaAuta() w ustawieniach. */
import { profil, zapiszProfil, licznik, przypisz, doPrzypisania, pytajAuto, pobierzLicznik } from "../auto.js";
import { czekaja, suma, noweAuto, ustalLustro } from "../jazdy.js";
import { num } from "../calc.js";
import { t as _ } from "../jezyk.js";
import { pobyty, koniec } from "../pobyt.js";
import { S } from "../stan.js";
import { okno, esc, wn, lb, inp, $, dlg, toast, dzienZ } from "../ui.js";
import { IK } from "../znaki.js";
import { widokAuta, opiszMiejsce, gdzieAuto, znajdzAuto, surowe, zapytajAuto } from "./dane-auta.js";
import { backupForm } from "./dane.js";
import { rokForm, polaczStare } from "./historia-jazd.js";
import { kartaJazd, oknoJazd } from "./jazdy.js";
import { rideForm } from "./przejazd.js";
import { render } from "./widok.js";

const nazwa = a => a.n || _("Moje auto");
/* kilometry, których nie ma na liście jazd: auto podaje licznik od razu, a jazdy z opóźnieniem */
export const reszta = a => { const n = doPrzypisania(a) - suma(czekaja()); return n >= 1 ? Math.round(n * 10) / 10 : 0; };
/* tylko gdy coś czeka; poza tym do auta prowadzi ikona na górze startu */
export function kartaAuta() {
  const a = profil(), km = reszta(a);
  return czekaja().length ? kartaJazd(nazwa(a)) : km ? `<button type="button" class="tablica biala auto" id="au0"><span class="nazwa">${_("{km} km do przypisania", { km: lb(km, 0) })}</span><small>${esc(nazwa(a))}</small></button>` : "";
}
export const kartaKlik = () => { const b = $("#au0"); if (b) b.onclick = () => (czekaja().length ? oknoJazd() : oknoAuta()); };

/* krótkie wyjazdy bez pobytu, jeszcze nierozliczone */
const osobne = () => S.trips.filter(t => !t.mies && !t.mt && !koniec(t)).sort((a, b) => b.at - a.at).slice(0, 3);
/* bez zapisanego auta ikona prowadzi do ustawień, od razu do „Moje auto” */
export function oknoAuta() {
  const a = profil();
  if (!a || !(a.km || a.pleos || a.n)) return ustawieniaAuta();
  const km = reszta(a), jazd = czekaja(), cele = [...pobyty(), ...osobne()];
  okno({
    title: esc(nazwa(a)),
    body: `${widokAuta()}
    ${jazd.length ? `<button type="button" class="btn pri aujazdy" id="aujaz">${_("Jazdy do sprawdzenia: {n}", { n: jazd.length })}</button>` : ""}
    ${km ? `<div class="f"><label for="aukm">${_("{km} km do przypisania", { km: lb(km, 0) })}</label><input class="in" id="aukm" inputmode="decimal" value="${inp(km)}"></div>${
      cele.length ? `<div class="f autocele">${cele.map(t => `<button type="button" class="btn${jazd.length ? "" : " pri"}" data-au="${esc(t.id)}">${_("Przejazd: {gdzie}", { gdzie: esc(wn(t.name)) })}</button>`).join("")}</div>`
        : `<p>${_("Utwórz wyjazd, żeby dodać przejazd")}</p>`}
    <button type="button" class="btn" id="aupomin">${_("Nie licz tych kilometrów")}</button>` : ""}
    <div class="aukoniec">${gdzieAuto(true) || znajdzAuto(!km && !jazd.length)}
    <button type="button" class="btn" id="aurok">${_("Wszystkie jazdy i podsumowanie")}</button>
    <details class="ausurowe" id="aurecznie"${a.pleos ? "" : " open"}><summary>${_("Popraw stan licznika")}</summary><div class="f"><label for="aulicz">${_("Stan licznika, km")}</label><div class="ln"><input class="in" id="aulicz" inputmode="numeric" value="${
      a.km || ""}"><button type="button" class="btn" id="auzapisz">${_("Zapisz")}</button></div></div></details>
    ${surowe()}<button type="button" class="btn" id="auust">${_("Ustawienia auta")}</button></div>`
  });
  /* tyle, ile wpisano, ale nie więcej niż zostało */
  const ile = () => Math.min(num($("#aukm").value), reszta(profil()));
  const zle = () => { $("#er").textContent = _("Wpisz kilometry"); };
  dlg.querySelectorAll("[data-au]").forEach(b => (b.onclick = () => {
    const n = ile();
    if (!(n > 0)) return zle();
    dlg.close();
    rideForm(cele.find(t => t.id === b.dataset.au), null, { km: n, dt: dzienZ(profil().at), po: (ile2, id) => { przypisz(ile2, id); render(); } });
  }));
  if (km) $("#aupomin").onclick = () => {
    const n = ile();
    if (!(n > 0)) return zle();
    przypisz(n);
    render();
    oknoAuta();
    toast(_("{km} km nie będzie liczone", { km: lb(n, 0) }), _("Cofnij"), () => {
      const x = profil();
      zapiszProfil({ roz: Math.max(0, x.roz - n) });
      render();
      if (dlg.open && $("#auust")) oknoAuta();
    });
  };
  $("#auzapisz").onclick = () => {
    const n = num($("#aulicz").value);
    if (!(n > 0)) { $("#er").textContent = _("Wpisz stan licznika"); return; }
    licznik(n);
    render();
    oknoAuta();
  };
  $("#auust").onclick = ustawieniaAuta;
  $("#aurok").onclick = () => rokForm();
  if (jazd.length) $("#aujaz").onclick = () => oknoJazd();
  zapytajAuto(otwarte => {
    render();
    if (!otwarte) return;
    const rozwiniete = [...dlg.querySelectorAll("details[open]")].map(x => x.id), y = dlg.scrollTop;
    oknoAuta();
    rozwiniete.forEach(id => { const x = document.getElementById(id); if (x) x.open = true; });
    dlg.scrollTop = y;
  });
}
function ustawieniaAuta() {
  backupForm();
  $("#uauto").open = true;
  $("#uauto").scrollIntoView({ block: "start" });
}

const MARKI = { kia: "Kia", hyundai: "Hyundai", genesis: "Genesis" };
export function sekcjaAuta() {
  return `<details class="dzial ust" id="uauto"><summary class="nagl">${IK.auto}<span>${_("Moje auto")}</span><small id="uautos"></small></summary><div id="auf"></div></details>`;
}
export function podlaczAuta() {
  const a = profil() || {}, k = a.pleos, pole = (id, naz, w, tryb, typ = "text") =>
    `<div class="f"><label for="${id}">${naz}</label><input class="in" id="${id}" type="${typ}" inputmode="${tryb}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="${id === "auid" || id === "ause" ? 1000 : 120}" value="${esc(w)}"></div>`;
  const skrot = () => { const x = profil(); $("#uautos").textContent = x ? [x.n, x.pleos && MARKI[x.pleos.marka]].filter(Boolean).join(", ") : ""; };
  $("#auf").innerHTML = `${pole("aun", _("Nazwa auta"), a.n || "", "text")}<div class="kmy"><div><label for="aubak">${_("Bak, litry")}</label><input class="in" id="aubak" inputmode="decimal" value="${inp(a.bak)}"></div><div><label for="aul">${
    _("Spalanie na 100 km")}</label><input class="in" id="aul" inputmode="decimal" value="${inp(a.l100)}"></div></div>
  ${pole("aukmu", _("Stan licznika, km"), a.km || "", "numeric")}
  ${k ? `<p class="st ok">${_("Licznik pobiera się sam z konta {marka}", { marka: MARKI[k.marka] })}</p>${k.auta?.length > 1 ? `<div class="f"><label for="auvin">${_("Które auto")}</label><select class="in" id="auvin">${
    k.auta.map(x => `<option value="${esc(x.vin)}"${x.vin === k.vin ? " selected" : ""}>${esc(x.nazwa || x.vin)}</option>`).join("")}</select></div>` : ""}<button type="button" class="btn" id="auod">${_("Odłącz auto")}</button>`
    : `<p class="uwaga">${_("Kia, Hyundai i Genesis mogą same podawać licznik. Weź klucz z Pleos Playground, z zakładki My Vehicle Data API. Klucz zostaje w tym telefonie.")} <a href="https://pleos.ai/playground" target="_blank" rel="noopener noreferrer">pleos.ai/playground</a></p>
    <div class="f"><label for="aum">${_("Marka")}</label><select class="in" id="aum">${Object.entries(MARKI).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></div>
    ${pole("auid", "Client ID", "", "text")}${pole("ause", "Client Secret", "", "text", "password")}<button type="button" class="btn pri" id="aupo">${_("Połącz auto")}</button>`}
  <span class="st" id="aust" role="status"></span>`;
  skrot();
  const liczba = (id, pole2, od, doo) => { $(id).onchange = e => { const v = num(e.target.value); zapiszProfil({ [pole2]: v >= od && v <= doo ? v : undefined }); render(); }; };
  liczba("#aubak", "bak", 10, 200);
  liczba("#aul", "l100", 1, 40);
  $("#aun").oninput = e => { zapiszProfil({ n: e.target.value.trim().slice(0, 30) }); skrot(); };
  $("#aun").onchange = () => render();
  $("#aukmu").onchange = e => { const v = num(e.target.value); if (v > 0) { licznik(v); render(); } };
  const polacz = async (klucz, przycisk) => {
    const st = $("#aust");
    przycisk.disabled = true;
    st.className = "st wait";
    st.textContent = _("Łączę z autem…");
    try {
      const x = await pytajAuto(klucz);
      if (!st.isConnected) return;
      /* inne auto ma inny licznik: nie zostawiaj różnicy do przypisania */
      if (profil()?.pleos?.vin !== x.vin) { noweAuto(); zapiszProfil({ roz: undefined, wpisy: undefined }); }
      licznik(x.km, { pleos: { ...klucz, vin: x.vin, auta: x.auta }, pytane: Date.now(), ...(x.at ? { at: x.at } : {}), ...(profil()?.n ? {} : { n: x.auta.find(y => y.vin === x.vin)?.nazwa || "" }) });
      podlaczAuta();
      render();
    } catch (e) {
      if (!st.isConnected) return;
      przycisk.disabled = false;
      st.className = "st bad";
      st.textContent = e.message;
    }
  };
  if (k) {
    $("#auod").onclick = () => { zapiszProfil({ pleos: undefined, pytane: undefined, dane: undefined, daneO: undefined, stoi: undefined, adres: undefined }); podlaczAuta(); render(); };
    if ($("#auvin")) $("#auvin").onchange = e => polacz({ marka: k.marka, id: k.id, secret: k.secret, vin: e.target.value }, e.target);
  } else $("#aupo").onclick = e => {
    const klucz = { marka: $("#aum").value, id: $("#auid").value.replace(/\s/g, ""), secret: $("#ause").value.replace(/\s/g, "") };
    if (!klucz.id || !klucz.secret) { $("#aust").className = "st bad"; $("#aust").textContent = _("Wpisz Client ID i Client Secret"); return; }
    polacz(klucz, e.currentTarget);
  };
}
/* przy starcie i po powrocie do aplikacji */
export const sprawdzLicznik = () => pobierzLicznik().then(zmiana => { if (zmiana) { polaczStare(); ustalLustro(); render(); } return opiszMiejsce(); }).then(nowy => nowy && render());
