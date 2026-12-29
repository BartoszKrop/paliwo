/* Trasa, stacje po drodze i plan tankowania. Dane: OSRM i Overpass (OpenStreetMap), E-Control (ceny w Austrii), granice Natural Earth. */
import { t } from "./jezyk.js";
import { stacje, kraje, KRAJE } from "./stacje.js";
const R = Math.PI / 180;
export const odl = (a, b) => { const x = (b[0] - a[0]) * R * Math.cos(((a[1] + b[1]) / 2) * R), y = (b[1] - a[1]) * R; return Math.hypot(x, y) * 6371; };
async function json(u, o, ms = 20000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, { ...o, signal: c.signal }); if (!r.ok) throw 0; return await r.json(); } finally { clearTimeout(t); }
}
const p5 = x => (+x.lng).toFixed(5) + "," + (+x.lat).toFixed(5);
/* { km, min, pts: [[lng, lat]], cum: [km od startu] } */
export function linia(pts, km, min) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + odl(pts[i - 1], pts[i]));
  const k = cum.at(-1) ? km / cum.at(-1) : 1; /* uproszczona linia jest krótsza od drogi */
  return { km, min, pts, cum: cum.map(x => x * k) };
}
/* przez = punkty pośrednie po kolei; wezly = km trasy, na których leżą start, te punkty i cel */
export async function droga(a, b, przez = []) {
  const p = [a, ...przez, b];
  for (const u of ["https://router.project-osrm.org/route/v1/driving/", "https://routing.openstreetmap.de/routed-car/route/v1/driving/"]) {
    try {
      const r = (await json(`${u}${p.map(p5).join(";")}?overview=simplified&geometries=geojson`)).routes[0];
      if (r.distance > 0 && r.geometry.coordinates.length > 1) {
        const l = linia(r.geometry.coordinates, r.distance / 1000, r.duration / 60);
        return { ...l, wezly: wezly(l, przez, r.legs && r.legs.length === p.length - 1 ? r.legs.map(x => x.distance / 1000) : null) };
      }
    } catch {}
  }
  throw new Error(t("Nie udało się policzyć trasy"));
}
/* do trzech dróg między punktami, z dokładną linią; z przystankami serwis liczy tylko jedną. Zwraca [{ km, min, pts }] */
export async function warianty(a, b, przez = []) {
  const p = [a, ...przez, b].map(p5).join(";"), ile = przez.length ? "" : "&alternatives=3";
  for (const u of ["https://router.project-osrm.org/route/v1/driving/", "https://routing.openstreetmap.de/routed-car/route/v1/driving/"]) {
    try {
      const l = (await json(`${u}${p}?overview=full&geometries=geojson${ile}`)).routes.filter(r => r.distance > 0 && r.geometry.coordinates.length > 1);
      if (l.length) return l.slice(0, 3).map(r => ({ km: r.distance / 1000, min: r.duration / 60, pts: r.geometry.coordinates }));
    } catch {}
  }
  throw new Error(t("Nie udało się policzyć trasy"));
}
/* najbliższe miejsce na trasie: km od startu i oddalenie w linii prostej */
export function przy(l, lng, lat, od = -Infinity, do_ = Infinity) {
  let best = { km: 0, bok: Infinity };
  const cx = Math.cos(lat * R) * 111.19, X = p => [(p[0] - lng) * cx, (p[1] - lat) * 111.19];
  for (let i = 1; i < l.pts.length; i++) {
    if (l.cum[i] < od || l.cum[i - 1] > do_) continue;
    const a = X(l.pts[i - 1]), b = X(l.pts[i]), dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / q)) : 0, d = Math.hypot(a[0] + t * dx, a[1] + t * dy);
    if (d < best.bok) best = { km: l.cum[i - 1] + t * (l.cum[i] - l.cum[i - 1]), bok: d };
  }
  return best;
}
/* km punktów pośrednich na linii; droga może wracać tym samym miejscem, więc szuka tylko w pobliżu długości odcinków z OSRM */
export function wezly(l, przez, odc) {
  const w = [0];
  let suma = 0;
  przez.forEach((p, i) => {
    const z = Math.max(3, l.km / 20);
    if (odc) suma += odc[i];
    const x = przy(l, p.lng, p.lat, odc ? Math.max(w[i], suma - z) : w[i], odc ? suma + z : Infinity);
    w.push(Math.min(l.km, Math.max(w[i], isFinite(x.bok) ? x.km : suma)));
  });
  return [...w, l.km];
}
/* numer odcinka (0 = od startu do pierwszego punktu), na którym leży kilometr trasy */
export const odcinekKm = (w, km) => { let i = 0; while (i < w.length - 2 && w[i + 1] <= km) i++; return i; };
/* nowy punkt tam, gdzie najmniej wydłuża drogę w linii prostej */
export function wstawPunkt(skad, przez, cel, p) {
  const t = [skad, ...przez, cel], o = (a, b) => odl([a.lng, a.lat], [b.lng, b.lat]);
  let naj = 0, ile = Infinity;
  for (let i = 0; i < t.length - 1; i++) { const x = o(t[i], p) + o(p, t[i + 1]) - o(t[i], t[i + 1]); if (x < ile - 1e-9) { ile = x; naj = i; } }
  return [...przez.slice(0, naj), p, ...przez.slice(naj)];
}
/* punkt na trasie po km kilometrach */
export function punkt(l, km) {
  let i = 1;
  while (i < l.cum.length - 1 && l.cum[i] < km) i++;
  const a = l.pts[i - 1], b = l.pts[i], d = l.cum[i] - l.cum[i - 1], t = d ? Math.max(0, Math.min(1, (km - l.cum[i - 1]) / d)) : 0;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}
/* kawałek linii trasy między kilometrami */
export const wycinek = (l, od, do_) => [punkt(l, od), ...l.pts.filter((_, i) => l.cum[i] > od && l.cum[i] < do_), punkt(l, do_)];
export function krajPunktu(gr, [x, y]) {
  for (const k of ["LI", ...Object.keys(gr).filter(z => z !== "LI")]) for (const r of gr[k] || []) {
    let w = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) w = !w;
    if (w) return k;
  }
  return "";
}
/* [{ kraj, od, do }] w km; krótkie zahaczenia o granicę (< 2 km) znikają */
export function odcinki(gr, l) {
  const n = Math.max(2, Math.min(600, Math.ceil(l.km))), out = [];
  for (let i = 0; i <= n; i++) {
    const km = (l.km * i) / n, k = krajPunktu(gr, punkt(l, km)), o = out.at(-1);
    if (o && (o.kraj === k || !k)) o.do = km; else out.push({ kraj: k, od: o ? o.do : 0, do: km });
  }
  const r = [];
  for (const o of out) { const p = r.at(-1); if (p && (o.do - o.od < 2 && o.do < l.km || p.kraj === o.kraj)) p.do = o.do; else r.push({ ...o }); }
  return r.filter(o => o.kraj);
}
let GR;
export const granice = () => (GR ||= json("granice.json").catch(e => { GR = null; throw e; })); /* jedno pobranie, także gdy pytają dwa miejsca naraz */

/* gdzie pytać o austriackie ceny: co ok. 9 km, najwyżej 16 miejsc */
export function probki(l, odc) {
  const at = odc.filter(o => o.kraj === "AT"), suma = at.reduce((a, o) => a + o.do - o.od, 0), krok = Math.max(9, suma / 15), out = [];
  for (const o of at) for (let k = o.od + Math.min(krok, o.do - o.od) / 2; k <= o.do; k += krok) out.push(k);
  return out.slice(0, 16);
}
export async function stacjeAT(l, odc, rodzaj) {
  const map = new Map(), q = probki(l, odc), praca = async () => {
    for (let k; (k = q.shift()) != null; ) {
      const [lng, lat] = punkt(l, k);
      try { for (const s of (await stacje(lat, lng, rodzaj)).l) map.set(s.lat + "," + s.lng, s); } catch {}
    }
  };
  await Promise.all([praca(), praca(), praca()]);
  return [...map.values()].map(s => { const w = przy(l, s.lng, s.lat); return { ...s, kraj: "AT", naKm: w.km, bok: w.bok }; }).filter(s => s.bok <= 6);
}
/* stacje z OpenStreetMap (bez cen) */
const nazwa = x => String(x.brand || x.name || x.operator || t("Stacja")).replace(/\s+/g, " ").slice(0, 60);
export const czytajOsm = j => ((j && j.elements) || []).map(e => ({ id: e.type[0] + e.id, n: nazwa(e.tags || {}), m: String((e.tags || {})["addr:city"] || "").slice(0, 40), lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon, cena: null })).filter(s => isFinite(s.lat) && isFinite(s.lng));
async function overpass(q) {
  /* przeciążony serwer odpowiada 200 z pustą listą i „remark” o błędzie: to nie znaczy, że nie ma stacji */
  for (const u of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) try { const j = await json(u, { method: "POST", body: new URLSearchParams({ data: `[out:json][timeout:20];${q}out center 400;` }) }, 25000); if (!/error/i.test(j.remark || "")) return czytajOsm(j); } catch {}
  throw new Error(t("Nie udało się pobrać stacji"));
}
export const osmObszar = (s, w, n, e) => overpass(`nwr["amenity"="fuel"](${[s, w, n, e].map(x => (+x).toFixed(3)).join(",")});`);
/* mniej punktów, ale tam, gdzie droga skręca (Douglas-Peucker): równe odcinki po kilkanaście km ścinałyby zakręty i gubiły stacje */
export function uprosc(pts, max = 160) {
  const w = new Float64Array(pts.length), st = [[0, pts.length - 1, Infinity]];
  w[0] = w[pts.length - 1] = Infinity;
  while (st.length) {
    const [a, b, g] = st.pop(), o = { cum: [0, 1], pts: [pts[a], pts[b]] };
    let d = -1, k = 0;
    for (let i = a + 1; i < b; i++) { const x = przy(o, pts[i][0], pts[i][1]).bok; if (x > d) { d = x; k = i; } }
    if (d < 0) continue;
    w[k] = Math.min(d, g); st.push([a, k, w[k]], [k, b, w[k]]);
  }
  const prog = [...w].sort((a, b) => b - a)[Math.min(max, pts.length) - 1];
  return pts.filter((_, i) => w[i] >= prog).slice(0, max);
}
export async function osmTrasa(l, promien = 700) {
  const p = uprosc(l.pts).map(([x, y]) => y.toFixed(4) + "," + x.toFixed(4));
  return (await overpass(`nwr["amenity"="fuel"](around:${promien},${p.join(",")});`)).map(s => { const w = przy(l, s.lng, s.lat); return { ...s, naKm: w.km, bok: w.bok }; });
}
/* prawdziwy objazd w km dla kilku stacji, jednym zapytaniem; bez odpowiedzi szacunek z odległości.
   Z punktami pośrednimi liczy się zjazd między sąsiednimi punktami, wśród których stacja leży wg naKm; w = wezly trasy */
export async function objazdy(a, b, st, przez = [], w = null) {
  const szac = st.map(s => ({ ...s, objazd: s.bok * 2 * 1.3, szac: true })), n = przez.length + 1, pyt = st.slice(0, 95 - n); /* serwer przyjmuje 100 współrzędnych */
  if (!st.length) return [];
  try {
    const d = (await json(`https://router.project-osrm.org/table/v1/driving/${[a, ...przez, ...pyt, b].map(p5).join(";")}?annotations=distance`)).distances, e = n + pyt.length;
    return szac.map((x, i) => {
      const o = przez.length && w ? odcinekKm(w, st[i].naKm) : 0, z = o, k = o === n - 1 ? e : o + 1, s = n + i;
      return i < pyt.length && d[z][s] != null && d[s][k] != null && d[z][k] != null ? { ...st[i], szac: false, objazd: Math.max(0, (d[z][s] + d[s][k] - d[z][k]) / 1000) } : x;
    });
  } catch { return szac; }
}
/* cena litra razem z kosztem objazdu, przy tankowaniu `litry` */
const zObjazdem = (s, litry, l100) => s.eur * (1 + (s.objazd * l100) / 100 / litry);
export const ranking = (st, litry, l100) => st.filter(s => s.eur > 0).map(s => ({ ...s, razem: zObjazdem(s, litry, l100) })).sort((x, y) => x.razem - y.razem);

export const ZAPAS = 7; /* litry, domyślnie; właściciel zmienia je przy aucie */
/* Plan tankowania. postoje: [{ km, eur, ... }], bak i jest w litrach, zapas zostaje w baku zawsze; dno = wyjątek: ile wolno mieć przed pierwszym tankowaniem.
   Zachłannie: do najbliższego tańszego miejsca w zasięgu, a gdy takiego nie ma, do pełna (albo do celu). null = nie da się dojechać. */
export function plan(postoje, { km, bak, jest, l100, zapas = ZAPAS, dno: d }) {
  const c = l100 / 100, st = [...postoje].filter(s => s.eur > 0 && s.km >= 0 && s.km < km).sort((a, b) => a.km - b.km || a.eur - b.eur).filter((s, i, a) => !i || s.km - a[i - 1].km > 0.01 || s.eur < a[i - 1].eur), out = [];
  const prog = () => (out.length ? zapas : d ?? Math.min(zapas, jest)) - 1e-6;
  let paliwo = jest, gdzie = 0, koszt = 0;
  for (let i = 0; i < st.length; i++) {
    const s = st[i];
    paliwo -= (s.km - gdzie) * c; gdzie = s.km;
    if (paliwo < prog()) return null;
    const doCelu = (km - s.km) * c + zapas, zasieg = s.km + (bak - zapas) / c, taniej = st.slice(i + 1).find(x => x.km <= zasieg && x.eur < s.eur), cel = taniej && (taniej.km - s.km) * c + zapas < doCelu ? (taniej.km - s.km) * c + zapas : doCelu, dolej = Math.min(bak, cel) - paliwo;
    if (dolej > 1e-6) { out.push({ ...s, litry: dolej, koszt: dolej * s.eur }); koszt += dolej * s.eur; paliwo += dolej; }
  }
  return paliwo - (km - gdzie) * c < (out.length ? prog() : Math.min(zapas, jest) - 1e-6) ? null : { postoje: out, koszt, litry: out.reduce((a, x) => a + x.litry, 0) };
}
/* ten sam plan bez postojów, które oszczędzają grosze: każdy musi się opłacić o `prog` euro */
export function planOszczedny(postoje, o, prog = 2) {
  let r = plan(postoje, o);
  while (r && r.postoje.length) {
    const lepszy = r.postoje.map((_, i) => plan(r.postoje.filter((_, j) => j !== i), o)).filter(x => x && x.koszt - r.koszt < prog * (r.postoje.length - x.postoje.length)).sort((a, b) => a.koszt - b.koszt)[0];
    if (!lepszy) break;
    r = lepszy;
  }
  return r;
}
/* zwykle tanie stacje bez ceny jako miejsca planu: średnia kraju minus 3 %, więc plan sam do nich dociąga; najlepsza na ok. 25 km */
const ULGA = 0.97;
export function tanieDoPlanu(tanie, srednia, maxObjazd = 6) {
  const okna = new Map(), w = s => s.objazd - (s.ono ? 3 : 0);
  for (const s of tanie) { const eur = srednia(s.kraj), k = s.kraj + Math.floor(s.naKm / 25); if (eur > 0 && s.objazd <= maxObjazd && (!okna.has(k) || w(s) < w(okna.get(k)))) okna.set(k, { ...s, km: s.naKm, eur: eur * ULGA, srednia: true, konkretna: true, ulga: true }); }
  return [...okna.values()];
}
/* kwoty wracają do pełnej średniej: ulga służyła tylko wyborowi */
export function bezUlgi(r) {
  if (!r) return r;
  const postoje = r.postoje.map(({ ulga, ...s }) => (ulga ? { ...s, eur: s.eur / ULGA, koszt: s.koszt / ULGA } : s));
  return { ...r, postoje, koszt: postoje.reduce((a, s) => a + s.koszt, 0) };
}
/* postój na średniej krajowej przenosi się na konkretną stację ze swojego zakresu: dla(s, zakres) daje stacje od najlepszej, z ceną `eur`.
   Pierwsza, która nie podnosi kosztu (+3 euro), a gdy takiej nie ma, najtańsza z tych, z którymi plan się domyka */
export function planPrzezTanie(r, dla, o) {
  if (r) for (let i = 0; i < r.postoje.length; i++) {
    const s = r.postoje[i];
    if (!s.srednia || s.konkretna) continue;
    let naj = null;
    for (const c of dla(s, zakresy(r.postoje, o)[i])) {
      const x = plan(r.postoje.map((p, j) => (j === i ? { ...c, km: c.naKm, eur: c.eur || s.eur, srednia: c.srednia ?? true, konkretna: true } : p)), o);
      if (!x || x.postoje.length !== r.postoje.length) continue;
      if (x.koszt < r.koszt + 3) { naj = x; break; }
      if (!naj || x.koszt < naj.koszt) naj = x;
    }
    if (naj) r = naj;
  }
  return r;
}
/* Gdzie wolno zatankować zamiast w postoju, przy litrach z planu: [{ od, do, przy, malo }] w km. do = dokąd starczy z zapasem po poprzednim postoju;
   od = skąd z pełnym bakiem dojedzie się z zapasem do następnego postoju albo celu. przy = litry przy dojeździe, malo = mniej niż zapas */
export function zakresy(postoje, { km, bak, jest, l100, zapas = ZAPAS, dno: d }) {
  const c = l100 / 100;
  let po = jest, gdzie = 0;
  return postoje.map((s, i) => {
    const dalej = postoje[i + 1]?.km ?? km, przy = po - (s.km - gdzie) * c, pozno = gdzie + Math.max(0, po - (i || przy >= zapas - 0.01 ? zapas : d ?? zapas)) / c,
      z = { od: Math.min(s.km, Math.max(gdzie, dalej - (bak - zapas) / c)), do: Math.max(s.km, Math.min(pozno, dalej)), przy, malo: przy < zapas - 0.01 };
    po = przy + s.litry; gdzie = s.km;
    return z;
  });
}
/* pierwszy odcinek bez stacji dłuższy niż zasięg z zapasem: { od, do, start: czy od miejsca startu }; kmy = kilometry prawdziwych stacji */
export function luka(kmy, { km, bak, jest, l100, zapas = ZAPAS }) {
  let gdzie = 0, start = true;
  for (const x of [...kmy.filter(x => x >= 0 && x < km).sort((a, b) => a - b), km]) {
    if (x - gdzie > (Math.max(0, (start ? jest : bak) - zapas) * 100) / l100 + 0.5) return { od: gdzie, do: x, start };
    gdzie = x; start = false;
  }
  return null;
}
/* gdy z zapasem nie da się dojechać do żadnej stacji: tankowanie od razu, najdalej 15 km za najbliższą. Wynik ma `dno`, czyli plan wymaga ostrzeżenia */
const TUZ = 15;
export function planAwaryjny(miejsca, o, prog) {
  const r = planOszczedny(miejsca, o, prog), c = o.l100 / 100, k0 = Math.min(...miejsca.filter(s => s.eur > 0 && s.km >= 0 && s.km < o.km).map(s => s.km));
  if ((r && (o.jest >= (o.zapas ?? ZAPAS) || !r.postoje.length)) || !isFinite(k0)) return r;
  /* stacja tuż obok jest w planie nawet z pustym bakiem: inaczej plan znikałby wtedy, gdy jest najbardziej potrzebny */
  const dok = Math.max(k0 <= TUZ ? k0 : 0, Math.min(k0 + TUZ, (o.jest - dno(o.jest, o.zapas)) / c));
  if (dok < k0) return r;
  const d = o.jest - dok * c, x = planOszczedny(miejsca, { ...o, dno: d }, prog);
  return x ? { ...x, dno: d } : r;
}
/* tankowania wybrane ręcznie. Litry: tyle, ile trzeba do celu z zapasem, a gdy i tak by starczyło, do pełna */
const MIN_L = 5, MIN_WYB = 10; /* na wybranej stacji co najmniej 10 l, inaczej wybór nie miałby sensu */
export const ileDolac = (paliwo, doCelu, bak) => { const l = Math.min(bak, doCelu) - paliwo; return Math.max(0, l >= MIN_L - 1e-6 ? l : bak - paliwo); };
/* z prawie pustym bakiem do pierwszej stacji wolno naruszyć zapas: inaczej żadna nie byłaby osiągalna */
export const dno = (jest, zapas = ZAPAS) => Math.min(zapas, Math.max(1, jest / 2));
/* ile litrów jest w baku na kilometrze `km`, przed tankowaniem w tym miejscu */
export const wBaku = (postoje, km, { jest, l100 }) => jest + postoje.reduce((a, s) => a + (s.km < km - 0.01 ? s.litry : 0), 0) - (km * l100) / 100;
/* Plan, w którym wybrane stacje są wiążące; miejsca = skąd wolno dobrać postój, gdy bez niego się nie dojedzie. dopasuj(r, od, o) poprawia taki
   dobrany kawałek (kilometry liczone od `od`). nie = wybrane, do których nie da się dojechać; brak = plan nie sięga celu */
export function planZWybranymi(miejsca, wybrane, o, dopasuj = r => r) {
  const { km, bak, l100, zapas = ZAPAS } = o, c = l100 / 100, kol = wybrane.filter(s => s.km >= 0 && s.km <= km).sort((a, b) => a.km - b.km), postoje = [], nie = [];
  let paliwo = o.jest, gdzie = 0, d1;
  const jedz = (cel, prog, uloz) => {
    const dl = cel - gdzie;
    if (paliwo - dl * c < prog - 1e-6) {
      const so = { ...o, km: dl, jest: paliwo }, st = miejsca.filter(s => s.km >= gdzie && s.km < cel).map(s => ({ ...s, km: s.km - gdzie })), r = uloz && uloz(st, so, 1e9);
      if (!r) return false;
      if (r.dno != null) d1 = so.dno = r.dno;
      const d = dopasuj(r, gdzie, so);
      postoje.push(...d.postoje.map(s => ({ ...s, km: s.km + gdzie })));
      paliwo += d.litry;
      /* postój dla jednego litra nie ma sensu: skoro już stajesz, to co najmniej MIN_WYB, o ile się zmieści */
      const p = d.postoje.length && postoje.at(-1), wiecej = p ? Math.min(MIN_WYB - p.litry, bak - (paliwo - (p.km - gdzie) * c)) : 0;
      if (wiecej > 0) { p.litry += wiecej; p.koszt = p.litry * p.eur; paliwo += wiecej; }
    }
    paliwo -= dl * c; gdzie = cel;
    return true;
  };
  /* najpierw z zapasem, choćby z dodatkowym postojem; przed pierwszym tankowaniem w ostateczności poniżej zapasu */
  const dojedz = (cel, wprost) => jedz(cel, zapas, planOszczedny) || (!postoje.length && ((wprost && jedz(cel, dno(o.jest, zapas))) || jedz(cel, zapas, planAwaryjny)));
  kol.forEach((s, i) => {
    if (!dojedz(s.km, true)) return nie.push(s);
    const doCelu = (km - s.km) * c + zapas, dalej = kol.slice(i + 1);
    let litry = ileDolac(paliwo, doCelu, bak);
    /* następna wybrana też ma sens: zostaje na nią trochę litrów, byle do niej dojechać */
    if (dalej.length && doCelu <= bak && doCelu - paliwo >= MIN_L) litry = Math.max(Math.min(litry, MIN_L), litry - MIN_L * dalej.length, (dalej[0].km - s.km) * c + zapas - paliwo);
    /* dalej jest wyraźnie taniej (co najmniej 2 euro na reszcie paliwa): tu tylko tyle, żeby tam dojechać */
    const tansza = s.eur > 0 && [...miejsca, ...dalej].filter(x => x.km > s.km + 1 && x.eur > 0 && x.eur < s.eur * 0.95 && (x.km - s.km) * c + zapas <= bak).sort((a, b) => a.eur - b.eur)[0];
    if (tansza) {
      const mniej = Math.max(MIN_WYB, (Math.max(tansza.km, dalej[0]?.km ?? 0) - s.km) * c + zapas - paliwo);
      if ((Math.min(doCelu - paliwo, bak - paliwo) - mniej) * (s.eur - tansza.eur) >= 2) litry = mniej;
    }
    postoje.push({ ...s, litry, koszt: litry * (s.eur || 0) });
    paliwo += litry;
  });
  const brak = !dojedz(km);
  return { postoje, koszt: postoje.reduce((a, s) => a + s.koszt, 0), litry: postoje.reduce((a, s) => a + s.litry, 0), nie, brak, dno: d1 };
}
/* o ile euro r jest droższy od planu automatycznego; paliwo, które zostaje w baku ponad tamten plan, się nie liczy. null = nie ma czego porównać */
export const roznica = (r, auto) =>
  r && auto && !r.brak && r.litry > 0 && auto.litry > 0 && r.postoje.every(s => s.eur > 0) ? r.koszt - auto.koszt - (r.litry - auto.litry) * (r.koszt / r.litry) : null;
/* miejsca do planu: stacje z ceną przy trasie, a w krajach bez cen stacji średnia kraju co ok. 40 km (najbliższa stacja z OSM jako nazwa) */
export function miejscaPlanu(l, odc, zCena, osm, sr, kursCHF) {
  const eurK = (k, r) => { const x = sr[k]; return x && x[r] ? (x.cu === "CHF" ? (kursCHF > 0 ? x[r] * kursCHF : 0) : x[r]) : 0; };
  return r => {
    const out = zCena.filter(s => s.eur > 0 && s.bok <= 3).map(s => ({ ...s, km: s.naKm }));
    for (const o of odc) {
      const eur = eurK(o.kraj, r);
      if (!eur) continue;
      const n = Math.max(1, Math.round((o.do - o.od) / 40));
      for (let i = 0; i <= n; i++) {
        const km = o.od + ((o.do - o.od) * i) / n;
        /* cena jednej stacji nie zastępuje średniej w całym kraju, tylko w okolicy; luki w cenach nie psują planu */
        if (out.some(s => !s.srednia && s.kraj === o.kraj && Math.abs(s.km - km) < (s.moja ? 20 : 60))) continue;
        const blisko = osm.filter(s => s.naKm >= o.od && s.naKm <= o.do).sort((a, b) => Math.abs(a.naKm - km) - Math.abs(b.naKm - km))[0], ok = blisko && Math.abs(blisko.naKm - km) < 25;
        out.push({ ...(ok ? blisko : { n: "" }), kraj: o.kraj, km: Math.min(ok ? blisko.naKm : km, l.km - 0.05), eur, srednia: true });
      }
    }
    return out;
  };
}

/* własne ceny z pylonu (Liechtenstein, Szwajcaria i wszędzie, gdzie brak danych): ważne 7 dni, tylko w tym telefonie */
const KEY = "paliwo.moje";
let M = {};
try { M = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
export const klucz = s => (+s.lat).toFixed(4) + "," + (+s.lng).toFixed(4);
export function mojaCena(s, rodzaj, teraz = Date.now()) { const x = (M[klucz(s)] || {})[rodzaj]; return x && teraz - x.at < 7 * 864e5 ? x : null; }
export function zapiszCene(s, rodzaj, cena, cu) {
  const k = klucz(s);
  if (cena > 0) (M[k] ||= { n: s.n, m: s.m, lat: s.lat, lng: s.lng, kraj: s.kraj })[rodzaj] = { cena, cu, at: Date.now() }; else if (M[k]) delete M[k][rodzaj];
  try { localStorage.setItem(KEY, JSON.stringify(M)); } catch {}
}
export const moje = rodzaj => Object.values(M).filter(s => mojaCena(s, rodzaj)).map(s => ({ ...s, ...mojaCena(s, rodzaj), moja: true }));
export { kraje, KRAJE };
