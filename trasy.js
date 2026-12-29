/* Rozpoznawanie tras bez mapy: podobienstwo(a, b) porównuje odciski jazd (kierunek auta co kr km), dopasuj() szuka znanej trasy i sprawdza miejsce parkowania,
   ileSpalil() podpowiada spalanie z potwierdzonych jazd. Czyste funkcje, bez DOM i pamięci.
   Trasa = { id, n: cel, pr: 1 gdy pomijana, nogi: [{ z, kr, km, p, k }], prz: [{ id, t, ms, km, l, pot, obr }], at }; p i k to miejsca { sz, dl } startu i końca.
   Noga z linku Google Maps ma mapa: 1 (miejsca przybliżone) i zm: 1 (kształt policzony z mapy, nie z auta), dopóki nie zastąpi jej prawdziwa jazda. */
/* PROG: od tej zgodności to ta sama droga; wyżej niż PEWNA wystarcza bez miejsca. BLISKO i DALEKO w km: to samo i na pewno inne miejsce parkowania */
export const PROG = 0.78, PEWNA = 0.86, BLISKO = 0.35, DALEKO = 1;
const KROK = 0.5, WAGA_ZLE = 0.6;
/* rzadszy odcisk, gdy druga jazda ma go co 0,5 km */
const rzadziej = (z, kr, na) => { const k = Math.round(na / kr); return k > 1 ? z.filter((x, i) => i % k === 0) : z; };
const zmiany = (z, o) => z.slice(o).map((x, i) => x - z[i]);
/* 0..1: zgodność zakrętów w tych samych miejscach drogi. Proste odcinki ważą mało, bo pasują do wszystkiego; przesunięcie może powoli płynąć
   (licznik, objazd parkingu), ale każda zmiana kosztuje. Liczy się też najgorszy fragment: trasa wspólna przez 80% i potem inna to inna trasa.
   zakr = ile było zakrętów do porównania; przy dwóch zgodność jeszcze nic nie znaczy */
export function podobienstwo(a, b) {
  const nic = { s: 0, zakr: 0 };
  if (!a?.z?.length || !b?.z?.length || a.km < 0.8 || b.km < 0.8) return nic;
  if (Math.abs(a.km - b.km) > Math.max(0.35, 0.05 * Math.max(a.km, b.km))) return nic;
  const kr = Math.max(a.kr, b.kr), o = kr >= KROK ? 1 : 3, x = zmiany(rzadziej(a.z, a.kr, kr), o), y = zmiany(rzadziej(b.z, b.kr, kr), o), n = x.length;
  if (n < 4 || y.length < 4) return nic;
  /* zakręt wypada raz przed, raz za kreską 100 m: porównuj z tym, co druga jazda ma o krok obok */
  const od = (l, i) => Math.min(l[Math.max(0, i - 1)], l[i], l[Math.min(l.length - 1, i + 1)]), doo = (l, i) => Math.max(l[Math.max(0, i - 1)], l[i], l[Math.min(l.length - 1, i + 1)]),
    poza = (v, l, i) => Math.max(0, od(l, i) - v, v - doo(l, i)), P = Math.min(12, Math.ceil(2 + n * 0.02)), ile = 2 * P + 1;
  const koszt = (i, j) => {
    if (j < 0 || j >= y.length) return [0.06, 0.06];
    const duzo = Math.max(Math.abs(x[i]), Math.abs(y[j])), waga = 0.06 + Math.min(1, Math.max(0, duzo - 8) / 50), d = Math.max(poza(x[i], y, j), poza(y[j], x, i));
    return [waga * Math.min(1, d / Math.max(30, 0.5 * duzo)), waga];
  };
  let k = new Array(ile).fill(0), dotad = 0;
  const skad = [];
  for (let i = 0; i < n; i++) {
    /* w połowie drogi już widać, że to nie ta: nie licz reszty */
    dotad += 0.06 + Math.min(1, Math.max(0, Math.abs(x[i]) - 8) / 50);
    if (i > 20 && i % 8 === 0 && Math.min(...k) > 0.45 * dotad + 2) return nic;
    const nk = [], z0 = [];
    for (let s = 0; s < ile; s++) {
      let q = s;
      for (const r of [s - 1, s + 1]) if (r >= 0 && r < ile && k[r] + 0.25 < k[q] + (q === s ? 0 : 0.25)) q = r;
      z0.push(q);
      nk.push(k[q] + (q === s ? 0 : 0.25) + koszt(i, i + s - P)[0]);
    }
    k = nk; skad.push(z0);
  }
  let s = k.indexOf(Math.min(...k)), zakr = 0;
  const c = [], w = [];
  for (let i = n - 1; i >= 0; i--) {
    const [ci, wi] = koszt(i, i + s - P);
    c[i] = ci; w[i] = wi;
    if (Math.abs(x[i]) > 30) zakr++;
    s = skad[i][s];
  }
  const suma = (l, p, q) => l.slice(p, q).reduce((m, v) => m + v, 0), okno = Math.max(8, Math.round(n * 0.15));
  let zle = 0;
  /* +0.8: pojedyncza niezgodność na prostej nie przekreśla fragmentu */
  for (let i = 0; i < n; i += Math.ceil(okno / 3)) { const p = Math.max(0, Math.min(i, n - okno)); zle = Math.max(zle, suma(c, p, p + okno) / (suma(w, p, p + okno) + 0.8)); }
  const caly = Math.min(...k) / suma(w, 0, n);
  return { s: Math.max(0, 1 - Math.max(caly, zle * WAGA_ZLE)), zakr: Math.round(zakr / o) };
}
/* ile drogi dwie jazdy mają wspólnej, 0..1 dłuższej z nich: także gdy w środku był objazd, a koniec wypadł gdzie indziej (wtedy podobienstwo() mówi „nie ta”).
   Dopasowanie kawałkami jak przy porównywaniu tekstów: zgodny zakręt daje punkty, niezgodny zabiera, przerwa kosztuje raz i trochę za każdy krok.
   Zwraca { s, zakr }; przy mniej niż trzech wspólnych zakrętach wspólność nic nie znaczy */
export function wspolne(a, b) {
  const nic = { s: 0, zakr: 0 };
  if (!(a?.z?.length > 8) || !(b?.z?.length > 8)) return nic;
  const dl = Math.max(a.km, b.km);
  if (Math.min(a.km, b.km) < 0.4 * dl) return nic;
  const kr = dl > 60 ? KROK : Math.max(a.kr, b.kr), o = kr >= KROK ? 1 : 3, x = zmiany(rzadziej(a.z, a.kr, kr), o), y = zmiany(rzadziej(b.z, b.kr, kr), o), n = x.length, m = y.length;
  if (n < 4 || m < 4) return nic;
  const skr = l => ({ od: l.map((v, i) => Math.min(l[Math.max(0, i - 1)], v, l[Math.min(l.length - 1, i + 1)])), doo: l.map((v, i) => Math.max(l[Math.max(0, i - 1)], v, l[Math.min(l.length - 1, i + 1)])) }),
    A = skr(x), B = skr(y), OTW = 1.8, KROK_P = 0.03, W = m + 1, skad = new Uint8Array((n + 1) * W);
  /* M kończy się zgodną parą, P przerwą; skad: 0 początek, 1 z M, 2 z P; bity 2-3 dla P: 4 = w górę, 8 = w lewo, 16 = P zaczyna się z M */
  let M = new Float64Array(W), P = new Float64Array(W).fill(-1e9), naj = 0, ni = 0, nj = 0;
  for (let i = 1; i <= n; i++) {
    const M2 = new Float64Array(W), P2 = new Float64Array(W).fill(-1e9);
    for (let j = 1; j <= m; j++) {
      const u = x[i - 1], v = y[j - 1], duzo = Math.max(Math.abs(u), Math.abs(v)), waga = 0.06 + Math.min(1, Math.max(0, duzo - 8) / 50),
        d = Math.max(0, B.od[j - 1] - u, u - B.doo[j - 1], A.od[i - 1] - v, v - A.doo[i - 1]), pkt = waga * (1 - 2.2 * Math.min(1, d / Math.max(30, 0.5 * duzo)));
      let q = 0, z = 0;
      if (M[j - 1] > q) { q = M[j - 1]; z = 1; }
      if (P[j - 1] > q) { q = P[j - 1]; z = 2; }
      const w = q + pkt;
      M2[j] = w > 0 ? w : 0;
      let k = w > 0 ? z : 3;
      const g = Math.max(M[j] - OTW, P[j] - KROK_P), l = Math.max(M2[j - 1] - OTW, P2[j - 1] - KROK_P);
      if (g >= l) { P2[j] = g; k |= 4 | (M[j] - OTW >= P[j] - KROK_P ? 16 : 0); } else { P2[j] = l; k |= 8 | (M2[j - 1] - OTW >= P2[j - 1] - KROK_P ? 16 : 0); }
      skad[i * W + j] = k;
      if (M2[j] > naj) { naj = M2[j]; ni = i; nj = j; }
    }
    M = M2; P = P2;
  }
  let i = ni, j = nj, wP = false, para = 0, zakr = 0;
  while (i > 0 && j > 0) {
    const k = skad[i * W + j];
    if (!wP) {
      if ((k & 3) === 3) break;
      para++;
      if (Math.abs(x[i - 1]) > 30) zakr++;
      i--; j--;
      if ((k & 3) === 0) break;
      wP = (k & 3) === 2;
    } else { if (k & 4) i--; else j--; if (k & 16) wP = false; }
  }
  return { s: Math.min(1, para / Math.max(n, m)), zakr: Math.round(zakr / o) };
}
/* kształt trasy: punkty co kr km od startu, x w prawo, y w górę */
export function ksztalt(j, obrot = 0) {
  const p = [[0, 0]];
  for (let i = 1; i < j.z.length; i++) { const h = ((j.z[i - 1] + j.z[i]) / 2 + obrot) * (Math.PI / 180), [x, y] = p[i - 1]; p.push([x + Math.cos(h) * j.kr, y + Math.sin(h) * j.kr]); }
  return p;
}
/* o ile obrócić b, żeby leżało na a: różnica kierunków na początku drogi, zanim urośnie błąd czujnika */
export function obrot(a, b) {
  const kr = Math.max(a.kr, b.kr), x = rzadziej(a.z, a.kr, kr), y = rzadziej(b.z, b.kr, kr), n = Math.min(x.length, y.length), do_ = Math.max(4, Math.ceil(n * 0.6)),
    r = x.slice(0, do_).map((v, i) => v - y[Math.min(i, y.length - 1)]).sort((p, q) => p - q);
  return r[r.length >> 1] || 0;
}
/* ta sama droga w drugą stronę: kolejność i zwrot zakrętów się odwracają, więc różnice kierunku zostają z przeciwnym znakiem */
export const odwroc = j => ({ ...j, z: [...j.z].reverse().map(x => x - j.z[j.z.length - 1]).map(x => x || 0), p: j.k, k: j.p });

/* odległość dwóch miejsc w km; null, gdy któregoś nie znamy */
export const dzieli = (a, b) => (a && b ? Math.hypot((a.sz - b.sz) * 111.2, (a.dl - b.dl) * 111.2 * Math.cos((a.sz * Math.PI) / 180)) : null);
const mediana = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; };

/* wroc = noga powrotna: kończy się w domu, dokąd wraca się zewsząd, więc bez tej samej drogi musi się zgadzać i start.
   Jedna jazda i jedna noga znanej trasy: { s, droga, miejsce }; miejsce: true to samo, false inne, null nie wiadomo.
   To samo miejsce inną drogą też się liczy, gdy długość jest podobna do czegoś, czym już tam jeżdżono */
export function noga(j, n, wroc) {
  const [blisko, daleko] = n.mapa ? [0.6, 3] : [BLISKO, DALEKO], d = dzieli(j.k, n.k), dp = dzieli(j.p, n.p), miejsce = d === null ? null : d <= blisko ? true : d >= daleko ? false : null;
  if (miejsce === false || (dp !== null && dp >= daleko)) return null;
  const p = podobienstwo(j, n),
    /* bardzo krótka albo prawie prosta droga pasuje do wielu; bez miejsca to za mało */
    slaba = p.zakr < 3 || j.km < 2, droga = p.s >= PROG && !(slaba && miejsce !== true && p.s < 0.93);
  if (!droga && !(miejsce === true && (dp === null ? !wroc : dp <= blisko) && j.km < n.km * 1.6 + 1 && j.km > n.km * 0.6 - 1)) return null;
  return { s: p.s, droga, miejsce, pewna: droga && (miejsce === true || (p.s >= PEWNA && !slaba)) };
}
/* poziom: 3 droga i miejsce (przy tam i z powrotem wystarczy jedno znane, inne na pewno odpada w noga()), 2 sama droga bardzo podobna albo to samo miejsce inną drogą, 1 podobna droga */
const poziom = l => (l.every(x => x.droga) && l.some(x => x.miejsce) ? 3 : l.every(x => x.pewna || x.miejsce) ? 2 : 1);
const DOBA = 20 * 36e5;
/* druga runda dla jazd bez podpowiedzi: trasa, z którą mają najwięcej wspólnej drogi. Liczenie trwa, więc wyniki zostają w pamięci, a sprawdza się tylko świeże jazdy */
export const CZESC = 0.65;
const znane = new Map();
function czesciowe(j, t) {
  let naj = null;
  t.nogi.flatMap((n, i) => (t.nogi.length === 1 ? [[n, false], [odwroc(n), true]] : [[n, i > 0]])).forEach(([n, wr], i) => {
    const daleko = n.mapa ? 3 : DALEKO, d = dzieli(j.k, n.k), dp = dzieli(j.p, n.p), miejsce = d === null ? null : d <= (n.mapa ? 0.6 : BLISKO) ? true : d >= daleko ? false : null;
    if (miejsce === false || (dp !== null && dp >= daleko) || Math.min(j.km, n.km) < 0.6 * Math.max(j.km, n.km)) return;
    const klucz = [j.s, j.z.length, t.id, i, n.z.length, n.z[n.z.length >> 1]].join();
    if (!znane.has(klucz)) { if (znane.size > 4000) znane.clear(); znane.set(klucz, wspolne(j, n)); }
    const w = znane.get(klucz);
    if (w.s >= CZESC && w.zakr >= 4 && (!naj || w.s > naj.s)) naj = { s: w.s, droga: false, czesc: true, miejsce, pewna: false, wzor: n, wr };
  });
  return naj;
}
/* jazdy = nieprzypisane, od najstarszej. Zwraca [{ jazdy, trasa, nogi, poziom }] bez powtórzeń: najpierw pewniejsze i dłuższe (tam i z powrotem w całości) */
export function dopasuj(jazdy, trasy) {
  const l = [];
  jazdy.forEach((j, i) => trasy.forEach(t => {
    /* jazda z kimś nie jest tą, którą zwykle pomijasz */
    if ((t.pr && (j.pas === true || j.jawna)) || j.nie?.includes(t.id)) return;
    const wez = (nogi, start, wroc) => {
      const w = [];
      for (let k = 0; k < nogi.length; k++) {
        const x = jazdy[i + k];
        if (!x || (k && x.s - jazdy[i + k - 1].s > DOBA)) break;
        const m = noga(x, nogi[k], wroc || k > 0);
        if (!m) break;
        w.push({ ...m, wzor: nogi[k] });
      }
      if (w.length && (w.length === nogi.length || !start)) l.push({ jazdy: jazdy.slice(i, i + w.length), trasa: t, nogi: w, poziom: poziom(w), cala: w.length === nogi.length });
    };
    wez(t.nogi);
    /* trasa zapisana w jedną stronę: następna jazda bywa powrotem tą samą drogą */
    if (t.nogi.length === 1 && !t.pr) wez([t.nogi[0], odwroc(t.nogi[0])], true);
    /* sama ostatnia noga albo sam powrót */
    t.nogi.slice(1).forEach(n => wez([n], true, true));
    if (t.nogi.length === 1 && !t.pr) wez([odwroc(t.nogi[0])], true, true);
  }));
  const ile = x => x.nogi.reduce((s, n) => s + n.s, 0) / x.nogi.length, uzyte = new Set(), wynik = [];
  l.sort((a, b) => b.poziom - a.poziom || b.jazdy.length - a.jazdy.length || !!a.trasa.pr - !!b.trasa.pr || ile(b) - ile(a) || b.trasa.at - a.trasa.at);
  for (const x of l) if (!x.jazdy.some(j => uzyte.has(j.s))) { x.jazdy.forEach(j => uzyte.add(j.s)); wynik.push({ ...x, zgodnosc: ile(x) }); }
  for (const j of jazdy.filter(x => !uzyte.has(x.s) && x.z?.length > 8).slice(-12)) {
    const n = trasy.filter(t => !t.pr && !j.nie?.includes(t.id)).map(t => ({ t, m: czesciowe(j, t) })).filter(x => x.m).sort((a, b) => b.m.s - a.m.s || b.t.at - a.t.at)[0];
    if (n) wynik.push({ jazdy: [j], trasa: n.t, nogi: [n.m], poziom: 1, cala: false, czesc: true, zgodnosc: n.m.s });
  }
  return wynik.sort((a, b) => b.jazdy[0].s - a.jazdy[0].s);
}
/* następna jazda wygląda na powrót z tej */
export const powrot = (j, k) => !!k && k.s - j.s < DOBA && k.s > j.s && podobienstwo(odwroc(j), k).s >= 0.75;

/* spalanie na 100 km dla jazd tej trasy. Liczą się najbardziej przejazdy w podobnym tempie, świeże i wpisane ręcznie; samo potwierdzenie podpowiedzi (pot) mniej,
   żeby podpowiedź nie utwierdzała sama siebie. prz: [{ ms, km, l, pot, obr, at }]
   Zwraca null albo { l, pewne, n, tempo: 0 jak zwykle, 1 wolniej, -1 szybciej, min: zwykły czas, obroty: 1 wyższe niż zwykle } */
export function ileSpalil(jazdy, prz, teraz = Date.now()) {
  const ms = jazdy.reduce((s, j) => s + j.ms, 0), km = jazdy.reduce((s, j) => s + j.km, 0), l = prz.filter(x => x.ms > 0 && x.km > 0);
  if (!l.length || !(km > 0)) return null;
  const tempo = ms / km, zw = mediana(l.map(x => x.ms / x.km)), st = tempo / zw, zl = l.filter(x => x.l > 0),
    ob = jazdy.map(j => j.obr).filter(x => x > 0), obz = l.map(x => x.obr).filter(x => x > 0),
    o = { n: zl.length, tempo: st > 1.25 ? 1 : st < 0.8 ? -1 : 0, min: Math.round((zw * km) / 6e4), obroty: ob.length && obz.length > 1 && mediana(ob) > 1.15 * mediana(obz) ? 1 : 0 };
  if (!zl.length) return { ...o, l: null, pewne: false };
  const w = zl.map(x => Math.exp(-((Math.log(tempo / (x.ms / x.km)) / 0.2) ** 2)) * (x.pot ? 0.35 : 1) * 0.5 ** (Math.max(0, teraz - (x.at || teraz)) / (180 * 864e5))),
    suma = w.reduce((a, b) => a + b, 0), wynik = suma > 0.25 ? zl.reduce((a, x, i) => a + x.l * w[i], 0) / suma : mediana(zl.map(x => x.l)),
    rozrzut = Math.sqrt(zl.reduce((a, x, i) => a + w[i] * (x.l - wynik) ** 2, 0) / (suma || 1));
  return { ...o, l: Math.round(wynik * 10) / 10, pewne: suma >= 0.75 && !o.obroty && rozrzut <= Math.max(0.6, wynik * 0.12) };
}
/* sam powrót: start przy celu, koniec daleko od niego. Zapisz go jako drogę do celu, inaczej „celem” byłby dom. c = { lat, lng } celu */
const doCelu = (j, c) => { const m = c && { sz: c.lat, dl: c.lng }; return m && dzieli(j.p, m) < 3 && dzieli(j.p, m) !== null && dzieli(j.k, m) > 3 ? odwroc(j) : j; };
/* potwierdzony przejazd: dopisz go do trasy o tej nazwie albo zapamiętaj nową drogę do tego celu */
export function ucz(trasy, { n, pr, jazdy, wpis, id, at }) {
  const nogi = (jazdy.length === 1 ? [doCelu(jazdy[0], wpis?.c)] : jazdy).filter(j => j.z?.length > 8 && j.km >= 1).map(({ z, kr, km, p, k }) => ({ z, kr, km, p, k }));
  if (!nogi.length || nogi.length !== jazdy.length || nogi.length > 6) return trasy;
  const ten = t => !!t.pr === !!pr && t.n.toLowerCase() === n.toLowerCase() && t.nogi.length === nogi.length && nogi.every((x, i) => podobienstwo(x, t.nogi[i]).s >= PROG),
    /* kilka zapisanych jazd: miejsce, którego wtedy nie znaliśmy, uzupełnia się z następnej */
    scal = (a, b) => (a.zm ? { ...b, p: b.p || a.p, k: b.k || a.k, ...(b.p && b.k ? {} : { mapa: 1 }) } : { ...a, p: (!a.mapa && a.p) || b.p || a.p, k: (!a.mapa && a.k) || b.k || a.k }), jest = trasy.find(ten);
  if (jest) return trasy.map(t => (t !== jest ? t : { ...t, at, nogi: t.nogi.map((x, i) => scal(x, nogi[i])), prz: [...t.prz.filter(x => x.id !== wpis?.id), ...(wpis ? [wpis] : [])].slice(-20) }));
  return [...trasy, { id, n, ...(pr ? { pr: 1 } : {}), at, nogi, prz: wpis ? [wpis] : [] }].sort((a, b) => b.at - a.at).slice(0, 80);
}
