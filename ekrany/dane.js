/* Okno „Dane i ustawienia”: backupForm(): język, kod do bazy, Mountained, kopia do pliku. */
import { readBackup } from "../calc.js";
import { klucz } from "../droga.js";
import * as cloud from "../cloud.js";
import { zniknie, doloz } from "../merge.js";
import { klucz as kluczDE, zapiszKlucz } from "../de.js";
import { klucz as kluczNK, zapiszKlucz as zapiszNK } from "../nk.js";
import { daneObszar } from "../dane.js";
import { klucz as kluczG, zapiszKlucz as zapiszG, zuzyte, LIMIT, pobierzG, cenaG, surowaG, kontrolaG } from "../goog.js";
import { t as _, JEZYKI, J, LOC, ustawJezyk } from "../jezyk.js";
import * as mt from "../mountained.js";
import { sekcjaAuta, podlaczAuta } from "./auto.js";
import { data, S, save, ustawS, trwale, utrwal } from "../stan.js";
import { okno, esc, $, today, dlg, toast, press } from "../ui.js";
import { IK } from "../znaki.js";
import { doCzasu } from "./miejsca.js";
import { czescMt } from "./mountained.js";
import { status } from "./start.js";
import { zapisz } from "./wyslij.js";

/* próba: po 10 stacji z okolic Monachium i Zurychu, rozrzuconych po liście */
async function probaG() {
  const wynik = [];
  for (const [kraj, nazwa, ...o] of [["DE", _("Niemcy"), 48.05, 11.4, 48.25, 11.7], ["CH", _("Szwajcaria"), 47.3, 8.4, 47.45, 8.65]]) {
    const l = (await daneObszar(...o)).filter(s => s.kraj === kraj), st = l.filter((s, i) => i % Math.max(1, Math.floor(l.length / 10)) === 0).slice(0, 10).map(s => ({ ...s, key: klucz(s) })),
      blad = await pobierzG(st);
    if (blad) return [...wynik, blad].join(" ");
    const x = st.map(s => surowaG(s.key)).filter(y => y?.znaleziona), z = x.filter(y => y.surowe.length), n = st.filter(s => cenaG(s.key, "p") || cenaG(s.key, "d")).length;
    wynik.push(_("{kraj}: znalezione {a} z {ile}, z ceną w Google {b}, do użycia {n}.", { kraj: nazwa, a: x.length, ile: st.length, b: z.length, n }));
    if (z.length > n) wynik.push(_("Google przysłał: {co}.", { co: z[0].surowe.slice(0, 4).join(", ") }));
  }
  const [a, ile] = await kontrolaG();
  wynik.push(_("Próba w USA: cena przy {n} z {ile} stacji.", { n: a, ile }));
  return wynik.join(" ");
}

export function backupForm() {
  /* odrzucony kod można wpisać od nowa */
  const zly = cloud.state === "bad", on = !zly && cloud.code();
  okno({
    title: _("Ustawienia"),
    body: `<h3 class="nagl pierw">${IK.dane}<span>${_("Kopia danych")}</span></h3>${on
      ? `<div class="f"><label for="kd">${_("Kod do bazy")}</label><div class="ln"><input class="in" id="kd" type="password" readonly value="${esc(on)}"><button type="button" class="btn" id="ks">${_("Pokaż")}</button></div></div><span class="st" id="st" role="status"></span><div id="vs"><button type="button" class="lk" id="vb">${_("Starsze wersje")}</button></div>`
      : `<div class="f"><label for="kd">${_("Twój kod do bazy (min. 8 znaków)")}</label><div class="ln"><input class="in" id="kd" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><button type="button" class="btn pri" id="kl">${_("Połącz")}</button></div>${
      zly ? `<span class="st" id="st" role="status"></span>` : ""}</div>`
      }<div class="acts plik"><button type="button" class="btn" id="im">${_("Wczytaj plik")}</button><button class="btn">${_("Zapisz plik")}</button></div><input type="file" id="fi" accept=".json,application/json" hidden>
    ${sekcjaAuta()}
    <details class="dzial ust" id="umt"><summary class="nagl">${IK.gory}<span>Mountained</span><small id="umts"></small></summary><section id="mt"></section></details>
    <details class="dzial ust" id="ucen"><summary class="nagl">${IK.dystrybutor}<span>${_("Ceny w innych krajach")}</span><small id="ucens"></small></summary><div class="f"><label for="tk">${_("Klucz Tankerkönig (zostaje tylko w tym telefonie)")}</label><input class="in" id="tk" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="60" value="${esc(kluczDE())}"></div><div class="f"><label for="nk">${_("Klucz nakordoni: Polska, Czechy, Szwajcaria, trasa w Niemczech (tylko w tym telefonie)")}</label><input class="in" id="nk" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="60" value="${esc(kluczNK())}"></div><div class="f"><label for="gk">${
      _("Klucz Google Places API: ceny wybranych stacji na trasie (tylko w tym telefonie)")}</label><input class="in" id="gk" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="100" value="${esc(kluczG())}"></div><p class="sum" id="gi"></p><button type="button" class="btn" id="gt">${
      _("Sprawdź ceny Google")}</button><p class="sum" id="gw" role="status"></p></details>
    <section class="dzial"><h3 class="nagl">${IK.jezyk}<span>${_("Język")}</span></h3><div class="segm" id="jz" role="group" aria-label="${_("Język")}">${
      Object.entries(JEZYKI).map(([k, n]) => `<button type="button" lang="${k}" data-j="${k}" aria-pressed="${k === J}">${n}</button>`).join("")}</div></section>`,
    submit: () => {
      const el = document.activeElement;
      if (el && el.id === "kd" && !on) { $("#kl").click(); return null; }
      if (el && (el.id === "tk" || el.id === "nk" || el.id === "gk" || el.id.startsWith("au"))) { el.blur(); return null; }
      zapisz(new Blob([JSON.stringify(data())], { type: "application/json" }), `paliwo-${today()}.json`);
    }
  });
  status();
  czescMt();
  podlaczAuta();
  /* w nagłówku zwiniętej sekcji widać, co jest ustawione */
  const klucze = () => { $("#ucens").textContent = [kluczDE() && "Tankerkönig", kluczNK() && "nakordoni", kluczG() && "Google"].filter(Boolean).join(", ") || _("bez kluczy"); };
  const licznikG = () => {
    $("#gi").textContent = _("Sprawdzenia w tym miesiącu: {n} z {max}. Po limicie aplikacja nie pyta.", { n: zuzyte(), max: LIMIT });
    $("#gt").disabled = !kluczG();
  };
  klucze(); licznikG();
  $("#gk").oninput = e => { zapiszG(e.target.value); klucze(); licznikG(); };
  $("#gt").onclick = async () => {
    const b = $("#gt"), w = $("#gw");
    b.disabled = true; w.textContent = _("Sprawdzam…");
    let tekst;
    try { tekst = await probaG(); } catch (e) { tekst = e.message; }
    if (!w.isConnected) return;
    w.textContent = tekst; licznikG();
  };
  $("#tk").oninput = e => { zapiszKlucz(e.target.value); klucze(); };
  $("#nk").oninput = e => { zapiszNK(e.target.value); klucze(); };
  const bring = (d, msg, whole) => {
    const old = JSON.stringify(S);
    d.ppl.forEach(p => { if (!S.ppl.some(x => x.id === p.id)) S.ppl.push(p); });
    mt.zapomnij(); /* braki w starszej kopii to nie skasowania */
    S.trips = whole ? d.trips : [...S.trips.filter(t => !d.trips.some(x => x.id === t.id)), ...d.trips];
    dlg.close();
    save();
    toast(msg, _("Cofnij"), () => { mt.zapomnij(); ustawS(JSON.parse(old)); save(); });
  };
  if (on) {
    $("#ks").onclick = () => { const k = $("#kd"), h = k.type === "password"; k.type = h ? "text" : "password"; $("#ks").textContent = h ? _("Ukryj") : _("Pokaż"); };
    $("#vb").onclick = async () => {
      const box = $("#vs");
      try {
        const v = await cloud.versions();
        if (!box.isConnected) return;
        box.innerHTML = `<div class="lb">${_("Starsze wersje")}</div>`
          + (v.length ? `<div class="panel">`
          + v.map(x => `<div class="para"><div class="row"><span class="m">${
          esc(new Date(x.at).toLocaleString(LOC, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}<small>${
            _("Wyjazdy: {a}, wydatki: {b}", { a: +x.wyjazdy, b: +x.wydatki })
            }</small></span></div><button type="button" class="btn maly" data-v="${+x.rev}">${_("Przywróć")}</button></div>`).join("") + `</div>`
          : `<div class="sum">${_("Jeszcze żadnych")}</div>`);
        box.querySelectorAll("[data-v]").forEach(b => (b.onclick = async () => {
          try { bring(await cloud.version(+b.dataset.v), _("Przywrócono"), true); } catch (e) { $("#er").textContent = _(e.message); }
        }));
      } catch (e) { if (box.isConnected) $("#er").textContent = e.message; }
    };
  } else {
    let neu = "";
    const kl = $("#kl"), kd = $("#kd");
    kd.addEventListener("input", () => { neu = ""; kl.textContent = _("Połącz"); });
    kl.onclick = async () => {
      const kod = kd.value.trim();
      if (kod.length < 8) return void ($("#er").textContent = _("Kod musi mieć co najmniej 8 znaków"));
      kl.disabled = true;
      $("#er").textContent = "";
      try {
        await cloud.login(kod, neu === kod);
        dlg.close();
        cloud.sync();
        toast(cloud.state === "ok" ? _("Połączono z bazą") : _("Połączono, zapis czeka"));
      } catch (e) {
        if (!kl.isConnected) return;
        if (e.kod === "zly_kod") { neu = kod; $("#er").textContent = _("Nie ma takiego kodu. Utworzyć nowy?"); kl.textContent = _("Utwórz"); }
        else $("#er").textContent = e.message;
        kl.disabled = false;
      }
    };
  }
  $("#jz").onclick = async e => {
    const b = e.target.closest("[data-j]");
    if (!b || b.dataset.j === J || $("#jz").inert) return;
    /* bez zapisu w telefonie przeładowanie zgubiłoby dane */
    if (!trwale && !utrwal()) return void ($("#er").textContent = _("Nie udało się zapisać danych w telefonie"));
    $("#jz").inert = true;
    [...$("#jz").children].forEach(x => press(x, x === b));
    await doCzasu(Promise.all([cloud.sync(), mt.sync()]), 4000).catch(() => {});
    utrwal();
    history.replaceState(null, "", location.pathname);
    ustawJezyk(b.dataset.j);
  };
  $("#im").onclick = () => $("#fi").click();
  $("#fi").onchange = async e => {
    let d;
    try { d = readBackup(await e.target.files[0].text()); }
    catch { return void ($("#er").textContent = _("To nie jest kopia z tej aplikacji")); }
    const wczytaj = x => bring(x, _("Wczytano wyjazdy: {n}", { n: d.trips.length }), x !== d), brak = zniknie(S.trips, d.trips);
    if (!brak) return wczytaj(d);
    okno({
      title: _("Wczytać plik?"),
      body: `<p class="za">${_("W pliku brakuje wpisów, które masz w telefonie: {n}", { n: brak })}</p>${
        cloud.code() ? `<p class="sum">${_("Zastąpienie usunie je też na innych telefonach.")}</p>` : ""}`,
      foot: `<button type="button" class="btn bad" id="ko-z">${_("Zastąp")}</button><button type="button" class="btn pri" id="ko-d">${_("Dołóż brakujące")}</button>`
    });
    $("#ko-z").onclick = () => wczytaj(d);
    $("#ko-d").onclick = () => wczytaj({ ppl: d.ppl, trips: doloz(S.trips, d.trips) });
  };
}
