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
