/* Wspólne części okna wydatku i przejazdu: kwota z kursem (ekran, kwoty, rate), wybór osób (grupa, wybor), ostatnie składy, zapiszKoszt(). */
import { przypisz, oddaj, doPrzypisania, profil } from "../auto.js";
import { czekaja, dodane, pasujace } from "../jazdy.js";
import { CUR, num, r2 } from "../calc.js";
import { t as _ } from "../jezyk.js";
import { dzien, nowsze, jazda, kogo, wybrany, kolejno, nowyWpis } from "../pobyt.js";
import { S, KEY, T, save, nowi, ustawNowych } from "../stan.js";
import { today, inp, esc, lb, $, fmt, dopasuj, uid, dlg, dlg2, okno2, toast, komunikat, tarcza, press, nm, wn } from "../ui.js";
import { kafel } from "./osoby.js";
import { render } from "./widok.js";

export const opts = (list, sel) => list.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${k}</option>`).join("");
/* kurs EBC z dnia wydatku; bez sieci ostatni znany */
export async function rate(cu, base, dt) {
  const k = cu + base;
  try {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 6000),
      r = await fetch(`https://api.frankfurter.dev/v1/${dt >= today() ? "latest" : dt}?base=${cu}&symbols=${base}`, { signal: c.signal });
    clearTimeout(tm);
    const v = r.ok && (await r.json()).rates?.[base];
    if (v > 0) { S.rates[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} return { v }; }
  } catch {}
  return { v: S.rates[k], old: true };
}
export const ekran = (c, cu, pod = "") =>
  `<div class="ekran"><div class="ln"><input id="ca" inputmode="decimal" placeholder="0" aria-label="${_("Kwota")}" value="${c ? inp(c.a)
    : ""}"><select id="cc" aria-label="${_("Waluta")}">${opts(CUR, cu)}</select></div>${pod}<div class="pod" id="cv"></div></div>
    <div class="f" id="fr"><label for="cr">${_("Kurs")}</label><input class="in" id="cr" inputmode="decimal" value="${c && c.fr ? inp(c.fr) : ""}"></div>`;
export const poleDaty = (c, dt = today()) =>
  `<div class="f data"><label for="cd" class="lb">${_("Data")}</label><button type="button" class="btn" id="db">${esc(dzien(c ? c.dt
    : dt))}</button><input class="in" type="date" id="cd" max="${today()}" value="${c
    ? c.dt : dt}" hidden></div>`;
/* krótkie wyjazdy z dnia wpisu; wypełnia kwoty() */
export const poleWyjazdu = `<div class="f" id="wyj" hidden></div>`;
export const stopka = c =>
  `${c ? `<button type="button" class="btn bad" id="dl">${_("Usuń")}</button>` : ""}<button class="btn pri">${c ? _("Zapisz") : _("Dodaj")}</button>`;
export const opisTrasy = (km, l) => (km > 0 ? lb(km, 3) + " km" + (l > 0 ? ", " + lb((km * l) / 100, 1) + " l" : "") : "");
/* „po 3,33 €”; gdy nie dzieli się równo, ktoś płaci grosz więcej, więc „po ok.” */
export const poOsobie = (a, n, cu) => {
  const g = Math.round(a * 100), x = { a: fmt(Math.round(g / n), cu) };
  return g % n ? _("po ok. {a}", x) : _("po {a}", x);
};
export const polaTrasy = rt => { const [km, l, p] = ["#fk", "#fl", "#fp"].map(x => num($(x).value)); return [r2(km * (rt ? 2 : 1)), l, p]; };
/* kwota, waluta, kurs, data; odRazu = pokaż ostatni znany kurs, zanim nowy dojdzie z sieci */
export function kwoty(t, c, sum, odRazu, w) {
  /* Mountained nie zna znacznika ręcznego kursu, więc zapisanego kursu nie ruszaj */
  let man = !!(c && (c.fm || (t.mt && c.fr))), old = false, seq = 0;
  let tr = c ? c.tr : w?.id;
  const wyjazdy = () => {
    const dt = $("#cd").value, l = ((T(t.id) || t).wyc || []).filter(x => x.id === tr || x.id === c?.tr || x.id === w?.id || (x.od <= dt && x.do >= dt)), el = $("#wyj");
    el.hidden = !l.length;
    el.innerHTML = `<div class="lb" id="wyjl">${_("Należy też do")}</div><div class="chips" role="group" aria-labelledby="wyjl">${l.map(x =>
      `<button type="button" class="chip" data-wy="${esc(x.id)}" aria-pressed="${x.id === tr}"><span>${esc(wn(x.n))}</span></button>`).join("")}</div>`;
  };
  const k = {
    get tr() { return tr; },
    pokaz() {
      const a = num($("#ca").value), cu = $("#cc").value, fr = num($("#cr").value), obca = cu !== t.cur;
      $("#fr").hidden = !obca;
      $("#fr label").textContent = _("Kurs: 1 {a} w {b}", { a: cu, b: t.cur });
      $("#cv").textContent = obca && a > 0 && fr > 0 ? "= " + fmt(Math.round(a * fr * 100), t.cur) + (old ? ", " + _("ostatni znany kurs") : "") : "";
      dopasuj($("#ca"));
    },
    async pobierz() {
      const cu = $("#cc").value, my = ++seq, el = $("#cr");
      if (cu === t.cur || man) return;
      const zn = odRazu && (S.rates[cu + t.cur]
        || (S.trips.filter(x => x.cur === t.cur).flatMap(x => x.costs.filter(y => y.cu === cu && y.fr > 0)).sort(nowsze)[0] || {}).fr);
      el.value = zn ? inp(zn) : "";
      old = !!zn;
      el.placeholder = _("Pobieram…");
      sum();
      const r = await rate(cu, t.cur, $("#cd").value || today());
      if (my !== seq || !el.isConnected || man) return;
      el.placeholder = _("Wpisz kurs");
      if (r.v) { el.value = inp(r.v); old = !!r.old; }
      sum();
    },
    /* waluta zmieniona: kurs od nowa */
    kursOd() { man = false; seq++; $("#cr").value = ""; k.pobierz(); },
    waluta(cu) { const cc = $("#cc"); if (cc.value !== cu && CUR.includes(cu)) { cc.value = cu; k.kursOd(); } },
    /* tekst błędu albo początek wpisu */
    wpis(w) {
      const a = r2(num($("#ca").value)), cu = $("#cc").value, fr = num($("#cr").value), dt = $("#cd").value;
      if (!(a > 0)) return _("Wpisz kwotę");
      if (cu !== t.cur && !(fr > 0)) return _("Wpisz kurs: ile {b} za 1 {a}", { a: cu, b: t.cur });
      if (!dt) return _("Wybierz datę");
      return { id: c ? c.id : uid(), w, a, cu, dt, by: "me", at: c ? c.at : Date.now(), ...(cu !== t.cur ? { fr, ...(man ? { fm: 1 } : {}) } : {}), ...(tr ? { tr } : {}) };
    }
  };
  $("#ca").oninput = sum;
  $("#cr").oninput = () => { man = true; old = false; sum(); };
  $("#cc").onchange = () => { k.kursOd(); sum(); };
  $("#cd").onchange = () => { k.pobierz(); wyjazdy(); };
  $("#wyj").onclick = e => {
    const id = e.target.closest("[data-wy]")?.dataset.wy;
    if (!id) return;
    tr = tr === id ? undefined : id;
    $("#wyj").querySelectorAll("[data-wy]").forEach(b => press(b, b.dataset.wy === tr));
  };
  wyjazdy();
  $("#db").onclick = () => { const d = $("#cd"); $("#db").hidden = true; d.hidden = false; d.focus(); try { d.showPicker(); } catch {} };
  if (c) $("#dl").onclick = () => { dlg.close(); usunKoszt(t, c); };
  return k;
}
/* usunięcie wpisu z „Cofnij”, które wstawia go w to samo miejsce */
export function usunKoszt(t, c) {
  const l = T(t.id).costs, i = l.findIndex(x => x.id === c.id);
  if (i < 0) return;
  l.splice(i, 1);
  const zAuta = oddaj(c.id);
  save();
  toast(jazda(c) ? _("Przejazd usunięty") : _("Wydatek usunięty"), _("Cofnij"),
    () => { const x = T(t.id); if (x && !x.costs.some(y => y.id === c.id)) { x.costs.splice(i, 0, c); if (zAuta) przypisz(zAuta, c.id); save(); } });
}
/* nowy wpis o tej samej kwocie, walucie i dniu co inny: najpierw pytanie, czy to nie ten sam. po(id) woła się po zapisie, a toSamo(id), gdy to był wpis, który już jest.
   Zwraca null, gdy pyta (okno wpisu zostaje pod pytaniem) */
export function zapiszKoszt(t, o, po, toSamo) {
  const l = T(t.id).costs, jest = !l.some(c => c.id === o.id) && l.find(c => c.dt === o.dt && c.cu === o.cu && Math.round(c.a * 100) === Math.round(o.a * 100));
  if (!jest) { dopisz(t, o); po?.(o.id); return; }
  okno2(_("Taki wpis już jest"), `<div class="row"><span class="m">${esc(wn(jest.w))}<small>${esc(dzien(jest.dt))}, ${_("płaci {kto}", { kto: esc(nm(jest.by)) })}</small></span><span class="v">${
    fmt(Math.round(jest.a * 100), jest.cu)}</span></div><div class="dubel"><button type="button" class="btn pri" id="dd0">${_("To to samo, nie dodawaj")}</button><button type="button" class="btn" id="dd1">${
    _("Dodaj drugi raz")}</button></div>`);
  const zamknij = () => { dlg2.close(); dlg.close(); };
  $("#dd0").onclick = () => { zamknij(); toSamo?.(jest.id); };
  $("#dd1").onclick = () => { dopisz(t, o); zamknij(); po?.(o.id); };
  return null;
}
/* przejazd dodany poza oknem auta: kilometry z licznika same nie znikają, bo to mogło być inne auto. Zapytaj */
export function zapytajOLicznik(t, o) {
  const n = Math.min(Math.round(o.fu.km), doPrzypisania(profil()));
  if (n > 0) komunikat(_("Jazda Twoim autem? W liczniku czeka {km} km", { km: lb(doPrzypisania(profil()), 0) }), _("Odejmij {km} km", { km: lb(n, 0) }),
    () => {
      przypisz(n, o.id);
      /* ta jazda jest też na liście z auta: nie pytaj o nią drugi raz i naucz się trasy */
      const l = pasujace(czekaja(), o.fu.km, o.dt);
      if (l.length) dodane(l, { id: o.id, t: t.id, w: o.w, l: o.fu.l, c: o.fu.c });
      render();
    }, () => !!T(t.id)?.costs.some(c => c.id === o.id) && doPrzypisania(profil()) >= n);
}
function dopisz(t, o) {
  const x = T(t.id), i = x.costs.findIndex(c => c.id === o.id);
  for (const p of new Set([...kogo(o), o.by])) {
    const n = nowi.find(y => y.id === p);
    if (n && !S.ppl.some(y => y.id === p)) S.ppl.push(n);
    if (!x.ppl.includes(p)) x.ppl.push(p);
  }
  ustawNowych([]);
  if (i >= 0) x.costs[i] = o;
  else { x.costs.push(o); nowyWpis.id = o.id; }
  if (x.mies) wybrany[x.id] = o.dt.slice(0, 7);
  save();
}
/* lista osób okna, wspólna dla „kto płaci” i „na kogo”; w pobycie ostatnio jeżdżący są pierwsi.
   zawsze = osoby widoczne także przy zwiniętej liście */
export function grupa(t, zawsze) {
  const ids = t.mies ? kolejno(t) : [...t.ppl];
  const g = {
    ids, cale: false, pola: [], stala: !!t.mt,
    widac(extra) {
      if (!t.mies || g.cale || ids.length < 10) return ids;
      const top = ids.slice(0, 8);
      return ids.filter(p => top.includes(p) || extra.includes(p) || zawsze.includes(p));
    },
    rysuj() { g.pola.forEach(f => f()); },
    wez(id) { if (!ids.includes(id)) ids.push(id); if (!zawsze.includes(id)) zawsze.push(id); return id; },
    /* imię: ktoś z listy, znajomy z innego wyjazdu albo nowa osoba */
    dodaj(imie) {
      const n = imie.trim().slice(0, 24), m = n.toLowerCase();
      if (!n) return;
      if (m === "ty" || m === _("Ty").toLowerCase()) return "me";
      let p = [...S.ppl.filter(x => ids.includes(x.id)), ...S.ppl, ...nowi].find(x => x.n.toLowerCase() === m);
      if (!p) nowi.push((p = { id: uid(), n }));
      return g.wez(p.id);
    }
  };
  return g;
}
/* id = kafelki; {id}n = pole „+ Osoba” pod nimi */
export const poleOsob = (id, lab) =>
  `<div class="kafle" id="${id}" role="group" aria-labelledby="${lab}"></div><button type="button" class="lk" id="${id}w" hidden>${_("Pokaż wszystkich")}</button><div class="nowa" id="${id}n" hidden><div class="ln"><input class="in" id="${id}i" maxlength="24" placeholder="${_("Imię")}" aria-label="${_("Imię nowej osoby")}" enterkeyhint="done" autocapitalize="words"><button type="button" class="btn" id="${id}d">${_("Dodaj")}</button></div><div class="chips" id="${id}s"></div></div>`;
export function wybor(id, g, sel, { jeden, bezeMnie, zmiana }) {
  const el = $("#" + id), nowa = $(`#${id}n`), pole = $(`#${id}i`), tak = p => { if (jeden) sel.clear(); sel.add(p); },
    kto = () => g.widac([...sel]).filter(p => !bezeMnie || p !== "me");
  const podp = () => {
    const q = pole.value.trim().toLowerCase();
    $(`#${id}s`).innerHTML = S.ppl.filter(p => !g.ids.includes(p.id) && p.n.toLowerCase().includes(q)).slice(-8).reverse().map(p =>
      `<button type="button" class="chip dod" data-s="${esc(p.id)}" aria-label="${_("Dodaj")}: ${esc(p.n)}">${tarcza(p.id)}<span>${esc(p.n)}</span></button>`).join("");
  };
  const pokazPole = on => { nowa.hidden = !on; el.querySelector("[data-n]").setAttribute("aria-expanded", on); if (on) pole.focus(); };
  const f = () => {
    el.innerHTML = kto().map(p => kafel(p, sel.has(p))).join("")
      + (g.stala ? "" : `<button type="button" class="kaf dopisz" data-n aria-expanded="${!nowa.hidden}"><span class="tarcza" aria-hidden="true">+</span><span>${_("Osoba")}</span></button>`);
    $(`#${id}w`).hidden = g.widac([...sel]).length === g.ids.length;
    podp();
  };
  const po = p => { if (p) { pole.value = ""; tak(p); g.rysuj(); zmiana(); } },
    dodaj = () => po(g.dodaj(pole.value));
  g.pola.push(f);
  el.onclick = e => {
    const b = e.target.closest("[data-p]");
    if (e.target.closest("[data-n]")) return pokazPole(nowa.hidden);
    if (!b) return;
    const p = b.dataset.p;
    if (!jeden && sel.has(p)) sel.delete(p);
    else tak(p);
    el.querySelectorAll("[data-p]").forEach(x => press(x, sel.has(x.dataset.p)));
    zmiana();
  };
  $(`#${id}w`).onclick = () => { g.cale = true; g.rysuj(); };
  $(`#${id}d`).onclick = () => { dodaj(); pole.focus(); };
  $(`#${id}s`).onclick = e => { const b = e.target.closest("[data-s]"); if (b) po(g.wez(b.dataset.s)); };
  pole.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); dodaj(); } };
  pole.oninput = podp;
  f();
  /* dopisz: imię wpisane, ale niezatwierdzone przed „Dodaj” */
  return { otworz: () => pokazPole(true), dopisz: () => { if (!nowa.hidden) dodaj(); } };
}
/* ostatnie składy pobytu: Ty i co najmniej dwie osoby */
export const sklady = t => {
  const m = new Map();
  [...t.costs].sort(nowsze).forEach(c => { const w = kogo(c), k = [...w].sort().join(" "); if (w.length > 2 && w.includes("me") && !m.has(k)) m.set(k, w); });
  return [...m.values()].slice(0, 3);
};
export const poleSkladow = l =>
  (l.length ? `<div class="chips sklady" id="cg">${
    l.map((w, i) => {
      const o = w.filter(p => p !== "me").map(nm);
      return `<button type="button" class="chip" data-g="${i}" aria-pressed="false" aria-label="${_("Skład")}: ${esc(o.join(", "))}"><span>${esc(o.slice(0, 4)
        .join(", "))}${o.length > 4
        ? " +" + (o.length - 4) : ""}</span></button>`;
    })
      .join("")}</div>` : "");
/* zwraca funkcję, która zaznacza pasujący skład */
export function skladyKlik(l, g, sel, zmiana) {
  const el = $("#cg"), znacz = () => { if (el) [...el.children].forEach((b, i) => press(b, l[i].length === sel.size && l[i].every(p => sel.has(p)))); };
  if (el) el.onclick = e => { const b = e.target.closest("[data-g]"); if (b) { sel.clear(); l[b.dataset.g].forEach(p => sel.add(p)); g.rysuj(); zmiana(); } };
  znacz();
  return znacz;
}
