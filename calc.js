/* Liczenie: czyste funkcje bez DOM. Bilanse w groszach (liczby całkowite), żeby nic nie ginęło na zaokrągleniach. */
export const CUR = ["PLN", "EUR", "CHF", "CZK", "GBP", "USD", "HUF", "SEK", "NOK", "DKK", "ISK", "NZD", "KGS"];
export const SYM = { PLN: "zł", EUR: "€", CZK: "Kč", GBP: "£", USD: "$", HUF: "Ft" };

/* „1 234,50” → 1234.5; błędny zapis → NaN */
export function num(s) {
  const x = String(s ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  return /^\d*\.?\d+$|^\d+\.$/.test(x) ? parseFloat(x) : NaN;
}
export const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

/* koszt w groszach waluty wyjazdu; null, gdy brak kursu */
export function baseCents(t, c) {
  if (c.cu === t.cur) return Math.round(c.a * 100);
  return c.fr > 0 ? Math.round(c.a * c.fr * 100) : null;
}

/* dzieli grosze według wag; resztę dostają osoby z największą końcówką, suma zawsze się zgadza */
export function alloc(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return weights.map(() => 0);
  const raw = weights.map(w => (total * w) / sum),
    out = raw.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const ord = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; rest > 0; i++, rest--) out[ord[i % ord.length][1]]++;
  return out;
}

/* bilans osób: + dostaje, − oddaje */
export function balances(t) {
  const paid = {}, owe = {}, bal = {};
  let total = 0, missing = 0;
  t.ppl.forEach(p => (paid[p] = owe[p] = bal[p] = 0));
  for (const c of t.costs) {
    const v = baseCents(t, c);
    if (v == null) { missing++; continue; }
    const who = c.sh ? Object.keys(c.sh) : c.sp;
    if (!who.length) continue;
    total += v;
    paid[c.by] += v;
    bal[c.by] += v;
    alloc(v, who.map(p => (c.sh ? c.sh[p] : 1))).forEach((x, i) => {
      owe[who[i]] += x;
      bal[who[i]] -= x;
    });
  }
  for (const s of t.settle) {
    const v = Math.round(s.a * 100);
    bal[s.from] += v;
    bal[s.to] -= v;
  }
  return { paid, owe, bal, total, missing };
}

/* jak najmniej przelewów: największy dłużnik oddaje największemu wierzycielowi */
export function transfers(bal) {
  const cr = [], db = [], out = [];
  for (const [p, v] of Object.entries(bal)) v > 0 ? cr.push([p, v]) : v < 0 && db.push([p, -v]);
  while (cr.length && db.length) {
    cr.sort((a, b) => b[1] - a[1]);
    db.sort((a, b) => b[1] - a[1]);
    const x = Math.min(cr[0][1], db[0][1]);
    out.push({ from: db[0][0], to: cr[0][0], v: x });
    cr[0][1] -= x;
    db[0][1] -= x;
    if (!cr[0][1]) cr.shift();
    if (!db[0][1]) db.shift();
  }
  return out;
}

/* długi wprost: każdy oddaje temu, kto za niego zapłacił (znoszą się tylko w parze). Dla pobytu, gdzie ludzie się zmieniają i mogą się nie znać. */
export function direct(t) {
  const net = new Map(), add = (from, to, v) => {
    const k = from < to ? from + " " + to : to + " " + from;
    net.set(k, (net.get(k) || 0) + (from < to ? v : -v));
  };
  for (const c of t.costs) {
    const v = baseCents(t, c), who = c.sh ? Object.keys(c.sh) : c.sp;
    if (v == null || !who.length) continue;
    alloc(v, who.map(p => (c.sh ? c.sh[p] : 1))).forEach((x, i) => who[i] !== c.by && add(who[i], c.by, x));
  }
  for (const s of t.settle) add(s.from, s.to, -Math.round(s.a * 100));
  return [...net].filter(x => x[1]).map(([k, v]) => {
    const [a, b] = k.split(" ");
    return v > 0 ? { from: a, to: b, v } : { from: b, to: a, v: -v };
  }).sort((a, b) => b.v - a.v);
}
/* kto komu ile: pobyt (mies) wprost, zwykły wyjazd jak najmniejszą liczbą przelewów */
export const przelewy = t => (t.mies ? direct(t) : transfers(balances(t).bal));

/* miesiące pobytu, "RRRR-MM" */
const miesiacSplaty = s => { const d = new Date(s.at); return s.m || d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
export const miesiace = (t, teraz) => [...new Set([teraz, ...t.costs.map(c => c.dt.slice(0, 7)), ...t.settle.map(miesiacSplaty)].filter(Boolean))].sort().reverse();
/* pobyt zawężony do miesiąca: zwykły „wyjazd”, na którym działa całe liczenie; ppl = tylko ci, którzy wtedy jeździli */
export function wMiesiacu(t, m) {
  const costs = t.costs.filter(c => c.dt.slice(0, 7) === m), settle = t.settle.filter(s => miesiacSplaty(s) === m), on = new Set(["me"]);
  costs.forEach(c => [c.by, ...(c.sh ? Object.keys(c.sh) : c.sp)].forEach(p => on.add(p)));
  settle.forEach(s => on.add(s.from).add(s.to));
  return { ...t, m, costs, settle, ppl: t.ppl.filter(p => on.has(p)) };
}

export const fuelCost = (km, l100, price) => r2((km * l100 * price) / 100);

/* suma z każdą osobą ze wszystkich wyjazdów, osobno w każdej walucie: { osoba: { PLN: grosze } } */
export function withEach(trips, me = "me") {
  const out = {};
  for (const t of trips)
    for (const x of przelewy(t)) {
      const p = x.from === me ? x.to : x.to === me ? x.from : null;
      if (!p) continue;
      const o = (out[p] ||= {});
      o[t.cur] = (o[t.cur] || 0) + (x.to === me ? x.v : -x.v);
      if (!o[t.cur]) delete o[t.cur];
      if (!Object.keys(o).length) delete out[p];
    }
  return out;
}

/* kopia z pliku: przepuszcza tylko poprawne dane, inaczej rzuca błąd */
export function readBackup(txt) {
  const bad = () => { throw new Error("To nie jest kopia z tej aplikacji"); };
  let d;
  try { d = JSON.parse(txt); } catch { bad(); }
  const id = x => typeof x === "string" && /^[a-z0-9]{1,24}$/.test(x),
    str = (x, n) => String(x ?? "").slice(0, n),
    wsp = c => c && [c.lat, c.lng].every(x => typeof x === "number" && isFinite(x)) && Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180,
    pos = x => typeof x === "number" && isFinite(x) && x > 0;
  if (!d || d.app !== "paliwo" || !Array.isArray(d.ppl) || !Array.isArray(d.trips)) bad();
  const ppl = d.ppl.map(p => (p && id(p.id) && p.n ? { id: p.id, n: str(p.n, 24), ...(p.u ? { u: str(p.u, 40) } : {}), ...(p.tel ? { tel: str(p.tel, 24) } : {}) } : bad())),
    known = new Set(["me", ...ppl.map(p => p.id)]);
  const trips = d.trips.map(t => {
    if (!t || !id(t.id) || !CUR.includes(t.cur) || ![t.ppl, t.costs, t.settle].every(Array.isArray)) bad();
    const tp = [...new Set(t.ppl)];
    if (!tp.includes("me") || !tp.every(p => known.has(p))) bad();
    const inn = p => tp.includes(p), dzien = x => /^\d{4}-\d\d-\d\d$/.test(x);
    /* krótkie wyjazdy w pobycie; nieznana etykieta wpisu znika, wpis zostaje */
    const wyc = (Array.isArray(t.wyc) ? t.wyc : []).filter(w => w && id(w.id) && dzien(w.od) && dzien(w.do) && w.od <= w.do)
      .map(w => ({ id: w.id, n: str(w.n, 60) || "Wyjazd", od: w.od, do: w.do, ppl: [...new Set(["me", ...(Array.isArray(w.ppl) ? w.ppl : [])])].filter(inn) }));
    return {
      id: t.id, name: str(t.name, 60) || "Wyjazd", cur: t.cur, at: +t.at || 0, ppl: tp,
      ...(t.mies ? { mies: 1 } : {}), ...(wyc.length ? { wyc } : {}), ...(wsp(t.dom) ? { dom: { n: str(t.dom.n, 60), lat: t.dom.lat, lng: t.dom.lng } } : {}), ...(/^[0-9a-f-]{36}$/.test(t.mt) ? { mt: t.mt, mtb: (Array.isArray(t.mtb) ? t.mtb : []).filter(id) } : {}), costs: t.costs.map(c => {
        if (!c || !id(c.id) || !pos(c.a) || !CUR.includes(c.cu) || !inn(c.by) || !/^\d{4}-\d\d-\d\d$/.test(c.dt)) bad();
        const o = { id: c.id, w: str(c.w, 60), a: c.a, cu: c.cu, dt: c.dt, by: c.by, at: +c.at || 0 };
        if (pos(c.fr)) o.fr = c.fr;
        if (c.fm) o.fm = 1;
        if (c.tr && wyc.some(w => w.id === c.tr)) o.tr = c.tr;
        if (c.ad && c.ad !== "me" && inn(c.ad)) o.ad = c.ad;
        if (c.sh) {
          if (!Object.keys(c.sh).length || !Object.entries(c.sh).every(([p, v]) => inn(p) && pos(v))) bad();
          o.sh = { ...c.sh };
        } else {
          if (!Array.isArray(c.sp) || !c.sp.length || !c.sp.every(inn)) bad();
          o.sp = [...new Set(c.sp)];
        }
        if (c.fu && [c.fu.km, c.fu.l, c.fu.p].every(pos)) o.fu = { km: c.fu.km, l: c.fu.l, p: c.fu.p, ...(c.fu.r ? { r: 1 } : {}), ...(wsp(c.fu.c) ? { c: { lat: c.fu.c.lat, lng: c.fu.c.lng, k: str(c.fu.c.k, 2) } } : {}) };
        return o;
      }),
      settle: t.settle.map(s => (s && id(s.id) && inn(s.from) && inn(s.to) && pos(s.a) ? { id: s.id, from: s.from, to: s.to, a: s.a, at: +s.at || 0, ...(/^\d{4}-\d\d$/.test(s.m) ? { m: s.m } : {}) } : bad()))
    };
  });
  return { ppl, trips };
}

/* rozliczenie jednej osoby: jej udział w każdym wydatku; bal = paid − suma udziałów + given */
export function shares(t, p) {
  const items = [];
  let paid = 0, given = 0;
  for (const c of t.costs) {
    const v = baseCents(t, c), who = c.sh ? Object.keys(c.sh) : c.sp;
    if (v == null || !who.length) continue;
    if (c.by === p) paid += v;
    const i = who.indexOf(p);
    if (i >= 0) items.push({ c, v: alloc(v, who.map(q => (c.sh ? c.sh[q] : 1)))[i] });
  }
  for (const s of t.settle) given += Math.round(s.a * 100) * ((s.from === p) - (s.to === p));
  const bal = balances(t).bal;
  return { items, paid, given, bal: bal[p], xs: przelewy(t).filter(x => x.from === p || x.to === p) };
}
