/* Scalanie stanu telefonu z bazą, bez DOM. base = ostatni wspólny stan; zmiana po jednej stronie zostaje, przy sporze wygrywa telefon. */
const J = JSON.stringify, map = a => new Map((a || []).map(x => [x.id, x]));
/* kolejność kluczy nie ma znaczenia (jsonb w bazie układa je po swojemu) */
const norm = x => (Array.isArray(x) ? x.map(norm) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, norm(x[k])])) : x);
export const same = (a, b) => J(norm(a)) === J(norm(b));

function list(base, mine, theirs, both = (b, m, t) => (same(m, b) ? t : m)) {
  const B = map(base), M = map(mine), T = map(theirs), out = [];
  for (const id of new Set([...T.keys(), ...M.keys()])) {
    const b = B.get(id), m = M.get(id), t = T.get(id);
    if (m && t) out.push(both(b, m, t));
    /* skasowane po drugiej stronie znika, chyba że tutaj zostało w międzyczasie zmienione */
    else if (!b || !same(m || t, b)) out.push(m || t);
  }
  return out;
}
/* „Oddane” kliknięte niezależnie na dwóch telefonach (ta sama para, kwota i miesiąc) to jeden przelew: zostaje ten z bazy */
function bezDubli(base, mine, theirs, out) {
  const B = map(base), M = map(mine), T = map(theirs), klucz = s => [s.from, s.to, Math.round(s.a * 100), s.m || ""].join(" ");
  const z = (theirs || []).filter(s => !B.has(s.id) && !M.has(s.id)).map(klucz), zbedne = new Set();
  for (const s of mine || []) {
    const i = !B.has(s.id) && !T.has(s.id) ? z.indexOf(klucz(s)) : -1;
    if (i >= 0) { z.splice(i, 1); zbedne.add(s.id); }
  }
  return out.filter(s => !zbedne.has(s.id));
}
export function trip(b, m, t) {
  const o = { ...t }, B = b || {};
  for (const k of ["name", "cur", "at", "mies", "dom", "mt", "mtb"]) o[k] = same(m[k], B[k]) ? t[k] : m[k];
  o.costs = list(B.costs, m.costs, t.costs);
  o.settle = bezDubli(B.settle, m.settle, t.settle, list(B.settle, m.settle, t.settle));
  const ids = a => (a || []).map(id => ({ id })), need = new Set(["me"]);
  o.costs.forEach(c => [c.by, ...(c.sh ? Object.keys(c.sh) : c.sp)].forEach(p => need.add(p)));
  o.settle.forEach(s => need.add(s.from).add(s.to));
  o.ppl = [...new Set([...list(ids(B.ppl), ids(m.ppl), ids(t.ppl)).map(x => x.id), ...need])];
  /* krótkie wyjazdy: bez skasowanych osób i etykiet */
  o.wyc = list(B.wyc, m.wyc, t.wyc).map(w => ({ ...w, ppl: (w.ppl || []).filter(p => o.ppl.includes(p)) }));
  o.costs = o.costs.map(c => { if (!c.tr || o.wyc.some(w => w.id === c.tr)) return c; const { tr, ...x } = c; return x; });
  if (!o.wyc.length) delete o.wyc;
  return o;
}
export function merge(base, mine, theirs) {
  /* „Ola” dopisana tutaj i „Ola” z bazy, obie spoza wspólnego stanu (albo przy pierwszym połączeniu), to ta sama osoba */
  const znane = map(base?.ppl);
  let txt = J(mine);
  for (const p of mine.ppl) {
    if (znane.has(p.id)) continue;
    const q = theirs.ppl.find(x => !znane.has(x.id) && x.n.toLowerCase() === p.n.toLowerCase());
    if (q && q.id !== p.id && !mine.ppl.some(x => x.id === q.id)) txt = txt.replaceAll(J(p.id), J(q.id));
  }
  mine = JSON.parse(txt);
  const b = base || {}, ppl = map(theirs.ppl);
  mine.ppl.forEach(p => { if (!ppl.has(p.id) || !same(p, map(b.ppl).get(p.id))) ppl.set(p.id, p); });
  return { app: "paliwo", ppl: [...ppl.values()], trips: list(b.trips, mine.trips, theirs.trips, trip) };
}

/* wczytany plik zastępuje wyjazdy o tym samym id: ile wpisów i spłat z telefonu by przy tym przepadło */
export function zniknie(teraz, plik) {
  const P = map(plik);
  return teraz.reduce((n, x) => {
    const p = P.get(x.id);
    if (!p) return n;
    const sa = new Set([...p.costs, ...p.settle].map(y => y.id));
    return n + [...x.costs, ...x.settle].filter(y => !sa.has(y.id)).length;
  }, 0);
}
/* dokłada z pliku tylko to, czego tu nie ma */
export function doloz(teraz, plik) {
  const T = map(teraz), razem = (a, b) => { const sa = map(a); return [...a, ...b.filter(y => !sa.has(y.id))]; };
  return [...teraz.map(x => {
    const p = map(plik).get(x.id);
    return p ? { ...x, ...(p.wyc ? { wyc: razem(x.wyc || [], p.wyc) } : {}), costs: razem(x.costs, p.costs), settle: razem(x.settle, p.settle), ppl: [...new Set([...x.ppl, ...p.ppl])] } : x;
  }), ...plik.filter(p => !T.has(p.id))];
}
