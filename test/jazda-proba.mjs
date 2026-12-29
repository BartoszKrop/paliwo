/* Udawane jazdy do testów: droga() losuje trasę, surowa() robi z niej to, co przysyła auto co sekundę (błąd zera czujnika, szum, licznik co 0,1 km, korki). */
export function los(z = 11) { return () => (z = (z * 1664525 + 1013904223) >>> 0) / 2 ** 32; }
export function kostka(z) {
  const R = los(z), G = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(6.2832 * R()), E = m => -m * Math.log(R() + 1e-12);
  const droga = (km, typ = "miasto") => {
    const s = [];
    for (let d = 0; d < km;) {
      let L, a, v;
      if (typ === "miasto") { L = E(0.4) + 0.06; a = [-90, 90, -45, 45, -15, 15, 0][Math.floor(R() * 7)] * (0.85 + 0.3 * R()); v = [30, 50, 50, 70][Math.floor(R() * 4)]; }
      else { L = E(1.6) + 0.2; a = R() < 0.25 ? [-90, 90][Math.floor(R() * 2)] : G() * 28; v = [70, 90, 90, 120][Math.floor(R() * 4)]; }
      L = Math.min(L, km - d + 0.02);
      s.push([L, a, v]);
      d += L;
    }
    return s;
  };
  const surowa = (r, { korek = 1, start = "2026-12-28T08:00:00.000Z", licznik = 1000, pas = false, obr = 1800 } = {}) => {
    const y = [], d = [], v = [], zero = -0.86 + G() * 0.06, sk = 1 + G() * 0.003;
    let x = 0;
    const sek = (yy, vv) => { x += vv / 3600; y.push(Math.max(-40.94, Math.min(40.94, Math.round((yy + zero + G() * 0.35) * 50) / 50))); d.push(x); v.push(Math.round(vv)); };
    for (let i = 0; i < 8 + R() * 30; i++) sek(0, 0);
    for (const [L, a, vm] of r) {
      const e = x + L * sk * (1 + G() * 0.003), t = Math.max(3, Math.ceil(Math.abs(a) / (12 + 8 * R())));
      if (R() < 0.3 * korek) for (let i = 0, w = E(20 * korek); i < w; i++) sek(0, 0);
      for (let i = 0; i < t; i++) sek(a / t, vm > 80 && Math.abs(a) < 40 ? vm * 0.8 : 20);
      const vv = (vm / korek) * (1 + G() * 0.08);
      while (x < e) { let u = Math.max(5, vv * (1 + G() * 0.08)); if ((e - x) * 3600 < u) u = Math.max(3, (e - x) * 3600); sek(G() * 0.4, u); }
    }
    for (let i = 0; i < 5; i++) sek(0, 0);
    y[0] = -40.95;
    const n = y.length, t = { triggerStartTime: start, tripLength: n * 1000 };
    return {
      "driving/data": { ...t, odometer: { value: d.map(q => Math.floor((licznik + q) * 10) / 10) }, angularVelocity: { yaw: y }, seatbelt: { assistance: d.map((q, i) => (pas && i > 6 ? "belted" : "unbelted")) } },
      speed: { ...t, location: { speed: v, speedUnit: v.map(() => "kph") } }, "powertrains/data": { ...t, engine: { rpm: v.map(q => (q ? obr : 800)) } },
      "status/data": { ...t, doors: { openRearLeft: v.map(() => "close"), openRearRight: v.map((q, i) => (pas && i < 3 ? "open" : "close")) } }
    };
  };
  /* ta sama droga jako linia z mapy [[lng, lat]]: łuki na zakrętach, punkty z błędem do 5 m */
  const linia = r => {
    const p = [[0, 0]], sz = (R() - 0.5) * 0.02 + 1, idz = (h, l) => { const [x, y] = p.at(-1); p.push([x + Math.cos(h * Math.PI / 180) * l * sz, y + Math.sin(h * Math.PI / 180) * l * sz]); };
    let h = 0;
    for (const [L, a] of r) {
      const k = Math.abs(a) > 20 ? 4 : 1, reszta = Math.max(0.01, L - (k > 1 ? 0.048 : 0)), n = Math.max(1, Math.round(reszta / 0.15));
      for (let i = 0; i < k; i++) { h += a / k; if (k > 1) idz(h, 0.012); }
      for (let i = 0; i < n; i++) idz(h, reszta / n);
    }
    return p.map(([x, y]) => [+(9.5 + (x + (R() - 0.5) * 0.01) / (111.32 * Math.cos(47 * Math.PI / 180))).toFixed(6), +(47 + (y + (R() - 0.5) * 0.01) / 111.2).toFixed(6)]);
  };
  const wstecz = r => r.map((x, k) => [r[r.length - 1 - k][0], k ? -r[r.length - k][1] : 0, r[r.length - 1 - k][2]]);
  return { R, droga, surowa, wstecz, linia };
}
/* kilka jazd jako jedna odpowiedź auta */
export const razem = l => Object.fromEntries(["driving/data", "speed", "powertrains/data", "status/data"].map(n => [n, { trips: l.map(x => x[n]) }]));
