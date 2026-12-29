/* Historia jazd z Pleos → krótkie opisy, bez próbek co sekundę. Czyste funkcje: używa ich index.ts i test/jazdy.test.mjs.
   Jazda = { s, ms, od, do, km, z, kr, pas, tyl, stoi, obr }: start, czas, licznik na początku i końcu, kierunek auta co kr km (stopnie, start = 0),
   pasażer z przodu, otwierane tylne drzwi, sekundy postoju, typowe obroty w ruchu; null = auto tego nie podało. */
const W_KM = { km: 1, "": 1, mile: 1.609344, miles: 1.609344, mi: 1.609344 };
const tab = x => (Array.isArray(x) ? x : []);
const liczba = x => (typeof x === "number" && isFinite(x) ? x : null);
const mediana = l => { const s = l.filter(x => x !== null).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
const r1 = x => Math.round(x * 10) / 10;

/* -40,95 to dolny kraniec skali: czujnik jeszcze nie wstał */
const skret = x => (liczba(x) === null || Math.abs(x) >= 40.9 ? null : x);

/* droga w km w każdej sekundzie: z prędkości, dociągnięta do licznika; bez niej licznik (skacze co 0,1 km) wygładzony między skokami */
export function droga(lic, pred, n) {
  const d = new Array(n).fill(0), cel = lic.length > 1 ? lic[lic.length - 1] - lic[0] : 0;
  if (pred.length > n / 2) {
    for (let i = 1; i < n; i++) d[i] = d[i - 1] + (liczba(pred[Math.min(pred.length - 1, Math.round((i * pred.length) / n))]) || 0) / 3600;
    const suma = d[n - 1];
    if (suma > 0.1 && Math.abs(suma - cel) < Math.max(0.3, cel * 0.15)) { const k = cel > 1 ? cel / suma : 1; return d.map(x => x * k); }
  }
  const skoki = [[0, 0]];
  for (let i = 1; i < n; i++) if (lic[i] > lic[i - 1]) skoki.push([i, lic[i] - lic[0]]);
  if (skoki[skoki.length - 1][0] < n - 1) skoki.push([n - 1, cel]);
  for (let k = 1; k < skoki.length; k++) {
    const [a, x] = skoki[k - 1], [b, y] = skoki[k];
    for (let i = a; i <= b; i++) d[i] = x + ((y - x) * (i - a)) / (b - a);
  }
  return d;
}
/* kierunek auta co kr km. Czujnik ma stały błąd zera: na postoju pokazuje to, co trzeba odjąć */
export function kierunek(yaw, d, pred, kr) {
  const y = yaw.map(skret), n = y.length, stoi = pred.length === n ? y.filter((x, i) => pred[i] === 0) : [],
    zero = (stoi.filter(x => x !== null).length > 5 ? mediana(stoi) : mediana(y)) || 0, z = [0];
  let h = 0, cel = kr;
  for (let i = 1; i < n; i++) {
    /* w miejscu auto nie skręca, a sam błąd by się sumował */
    if (d[i] > d[i - 1] && y[i] !== null) h += y[i] - zero;
    while (d[i] >= cel - 1e-9) { z.push(Math.round(h)); cel += kr; }
  }
  return z;
}
export function jazda(t, x = {}) {
  const s = Date.parse(t?.triggerStartTime), kmh = x.speed?.location, w = W_KM[t?.odometer?.unit ?? ""] || 1;
  let lic = tab(t?.odometer?.value).map(liczba);
  if (!s || lic.filter(v => v > 0).length < 2) return null;
  /* dziury w liczniku: ostatnia znana wartość, a przed nią pierwsza */
  let ost = lic.find(v => v > 0);
  lic = lic.map(v => (ost = v > 0 && v >= ost ? v : ost) * w);
  const n = lic.length, mph = /mph/i.test(String(tab(kmh?.speedUnit)[0] ?? kmh?.speedUnit ?? "")),
    pred = tab(kmh?.speed).map(v => (liczba(v) === null || v > 254 ? null : v * (mph ? 1.609344 : 1))),
    od = r1(lic[0]), doo = r1(lic[n - 1]), km = r1(doo - od);
  if (!(km > 0)) return null;
  const d = droga(lic, pred, n), kr = km > 100 ? 0.5 : 0.1, yaw = tab(t.angularVelocity?.yaw),
    rusza = i => (pred.length === n ? pred[i] > 0 : true),
    pasy = tab(t.seatbelt?.assistance).filter((v, i) => (v === "belted" || v === "unbelted") && rusza(i)),
    drzwi = [x.status?.doors?.openRearLeft, x.status?.doors?.openRearRight].map(tab).filter(l => l.some(v => v === "open" || v === "close")),
    rpm = tab(x.powertrains?.engine?.rpm).map(liczba).filter((v, i) => v > 0 && v < 9000 && rusza(i));
  return {
    s, ms: liczba(t.tripLength) || n * 1000, od, do: doo, km, kr, z: yaw.length === n ? kierunek(yaw, d, pred, kr) : [],
    pas: pasy.length > 10 ? pasy.filter(v => v === "belted").length > pasy.length / 2 : null,
    tyl: drzwi.length ? drzwi.some(l => l.includes("open")) : null,
    stoi: pred.length > n / 2 ? pred.filter(v => v === 0).length : null,
    obr: rpm.length > 30 ? Math.round(mediana(rpm)) : null
  };
}
/* cztery historie tej samej jazdy łączy chwila uruchomienia silnika; zegary mogą się różnić o kilka sekund */
export function jazdy(dane) {
  const z = n => tab(dane[n]?.trips), para = (n, s) => z(n).find(t => Math.abs(Date.parse(t?.triggerStartTime) - s) < 5000);
  return z("driving/data").map(t => {
    const s = Date.parse(t?.triggerStartTime);
    return jazda(t, { speed: para("speed", s), status: para("status/data", s), powertrains: para("powertrains/data", s) });
  }).filter(Boolean).sort((a, b) => a.s - b.s);
}
/* surowe dane do pokazania: próbki co sekundę to jeden wiersz („0–92” albo „p, r, d”), długa lista obiektów trzy pierwsze; VIN nie wraca */
export function skroc(x, g = 0) {
  if (g > 8) return "…";
  if (Array.isArray(x)) {
    if (x.length > 12 && x.every(v => v === null || typeof v !== "object")) {
      const l = x.filter(v => v !== null);
      if (!l.length) return null;
      if (l.every(v => typeof v === "number")) { const [a, b] = l.reduce(([p, q], v) => [Math.min(p, v), Math.max(q, v)], [Infinity, -Infinity]).map(r1); return a === b ? a : `${a} – ${b}`; }
      return [...new Set(l.map(String))].slice(0, 8).join(", ").slice(0, 200);
    }
    return x.length > 40 ? [...x.slice(0, 3).map(y => skroc(y, g + 1)), `… (${x.length})`] : x.map(y => skroc(y, g + 1));
  }
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).filter(([k]) => k !== "vin").map(([k, v]) => [k, skroc(v, g + 1)]));
  return typeof x === "string" ? x.slice(0, 200) : x;
}
