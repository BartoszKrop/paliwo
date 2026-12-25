/* Rozliczenie do wysłania: tekst do komunikatora i paragon jako obraz. */
import { SYM, baseCents, balances, przelewy, shares, fuelCost } from "./calc.js";

const fmt = (cents, cu) => (cents / 100).toLocaleString("pl-PL", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0" + (SYM[cu] || cu),
  kurs = x => x.toLocaleString("pl-PL", { maximumFractionDigits: 4 }),
  czysty = s => String(s ?? "").replace(/\s+/g, " ").trim(),
  dzien = (dt, rok) => new Date(typeof dt === "string" ? dt + "T12:00" : dt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", ...(rok ? { year: "numeric" } : {}) }),
  ile = (n, jeden, kilka, wiele) => n + " " + (n === 1 ? jeden : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? kilka : wiele),
  osoby = n => ile(n, "osoba", "osoby", "osób"),
  ln = (x, min = 0, max = 2) => x.toLocaleString("pl-PL", { minimumFractionDigits: min, maximumFractionDigits: max }),
  miesiac = m => { const s = new Date(m + "-01T12:00").toLocaleDateString("pl-PL", { month: "long" }); return s[0].toUpperCase() + s.slice(1) + " " + m.slice(0, 4); },
  /* „48 km × 7,2 l/100 km × 1,82 €”; po ręcznej zmianie kwoty same kilometry, bo wzór dawałby co innego */
  zgodne = c => Math.abs(c.a - fuelCost(c.fu.km, c.fu.l, c.fu.p)) < 0.011,
  trasa = c => `${ln(c.fu.km)}\u00a0km` + (zgodne(c) ? ` × ${ln(c.fu.l)}\u00a0l/100\u00a0km × ${ln(c.fu.p, 2, 3)}\u00a0${SYM[c.cu] || c.cu}` : ""),
  kto = c => (c.sh ? Object.keys(c.sh) : c.sp) || [];

/* wspólne dane dla tekstu i obrazu */
function dane(t, nm, p) {
  const im = id => czysty(nm(id)) || "?",
    koszty = [...t.costs].sort((a, b) => (a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : (a.at || 0) - (b.at || 0))),
    placi = c => (c.by === "me" ? "płacę " : "płaci ") + im(c.by),
    /* na kogo: w zwykłym wyjeździe tylko gdy nie po równo na wszystkich, w pobycie zawsze z imienia */
    udzial = c => {
      const w = kto(c), rowno = !c.sh || new Set(Object.values(c.sh)).size < 2;
      if (t.mies || (c.fu && w.length !== t.ppl.length))
        return (!c.fu ? "udział: " : w.length > 1 ? "jadą: " : w[0] === "me" ? "jadę " : "jedzie ") + w.map(im).join(", ") + (rowno ? "" : ", nierówno");
      if (w.length === t.ppl.length) return rowno ? "" : "nierówny podział";
      return "udział: " + (w.length > 3 ? osoby(w.length) : w.map(im).join(", ")) + (rowno ? "" : ", nierówno");
    },
    bez = koszty.filter(c => baseCents(t, c) == null && (!p || c.by === p || kto(c).includes(p))),
    b = balances(t),
    s = p ? shares(t, p) : null,
    xs = p ? s.xs : przelewy(t),
    suma = l => l.reduce((a, x) => a + Math.round(x.a * 100), 0),
    oddal = p ? suma(t.settle.filter(x => x.from === p)) : 0,
    dostal = p ? suma(t.settle.filter(x => x.to === p)) : 0,
    udzialy = p ? new Map(s.items.map(i => [i.c, i.v])) : null,
    lista = koszty.filter(c => (p ? udzialy.has(c) : !bez.includes(c))),
    jazdy = lista.filter(c => c.fu),
    mies = t.mies && t.m ? miesiac(t.m) : "",
    /* w miesiącu jeden płacący: wystarczy powiedzieć raz */
    jeden = t.mies && lista.length && new Set([...lista, ...bez].map(c => c.by)).size === 1 ? placi(lista[0]) : "",
    /* pasażer widzi najpierw swoje przejazdy, potem resztę */
    grupy = (p && t.mies ? [["Przejazdy", jazdy], ["Inne wydatki", lista.filter(c => !c.fu)]] : [[p ? "Udział w wydatkach" : "Wydatki", lista]]).filter(x => x[1].length),
    ruch = p ? s.items.length || s.paid || oddal || dostal : koszty.length || t.settle.length;
  return {
    lista, grupy, mies, jeden,
    jazdy: t.mies && jazdy.length ? `${ile(jazdy.length, "przejazd", "przejazdy", "przejazdów")}, ${ln(jazdy.reduce((a, c) => a + c.fu.km, 0))}\u00a0km` : "",
    zaplacone: t.mies ? "Zapłacone w tym miesiącu" : "Zapłacone za wyjazd",
    im, koszty, placi, udzial, bez, xs, oddal, dostal, udzialy, razem: b.total, zaplacil: p ? s.paid : 0,
    nalezy: p ? s.items.reduce((a, i) => a + i.v, 0) : 0,
    tytul: czysty(t.name) || "Wyjazd",
    kogo: p ? (p === "me" ? "Moje rozliczenie" : "Rozliczenie: " + im(p)) : "",
    naglowek: xs.length ? (xs.length > 1 || !p ? "Kto komu oddaje" : "Do oddania") + (mies ? " za " + mies.toLowerCase() : "") : "",
    pusto: !ruch && !bez.length,
    koniec: !xs.length && !bez.length && !!ruch,
    stan: p ? "Wszystko rozliczone" : "Wszyscy rozliczeni"
  };
}

export function tekst(t, nm, p) {
  const d = dane(t, nm, p), cu = t.cur, out = [d.tytul];
  if (d.mies) out.push(d.mies);
  if (d.kogo) out.push(d.kogo);
  const kwota = c => fmt(Math.round(c.a * 100), c.cu) + (c.cu !== cu && baseCents(t, c) != null ? " = " + fmt(baseCents(t, c), cu) : ""),
    /* wzór, a za nim kwota, gdy nie stoi już obok */
    droga = c => (c.fu ? trasa(c) + (p ? (zgodne(c) ? " = " : ", razem ") + kwota(c) : "") : p ? "z " + kwota(c) : "");
  if (d.pusto) return [...out, "", "Brak wydatków"].join("\n");
  for (const [n, l] of d.grupy) {
    out.push("", n + (d.jeden ? ` (${d.jeden})` : "") + ":");
    for (const c of l)
      out.push(`• ${dzien(c.dt)}, ${czysty(c.w)}: ${p ? fmt(d.udzialy.get(c), cu) : kwota(c)} (${[droga(c), d.jeden ? "" : d.placi(c), p && !t.mies ? "" : d.udzial(c)].filter(Boolean).join("; ")})`);
  }
  if (d.lista.length) out.push(...(d.grupy.length > 1 ? [""] : []), `Razem: ${fmt(p ? d.nalezy : d.razem, cu)}` + (d.jazdy ? ` (${d.jazdy})` : ""));
  if (d.bez.length) out.push("", "Bez kursu, nie wliczone:", ...d.bez.map(c => `• ${dzien(c.dt)}, ${czysty(c.w)}: ${kwota(c)} (${d.placi(c)})`));
  if (p) {
    const w = [[d.zaplacone, d.zaplacil], ["Już oddane", d.oddal], ["Już zwrócone przez innych", d.dostal]].filter(x => x[1]);
    if (w.length) out.push("", ...w.map(([n, v]) => `${n}: ${fmt(v, cu)}`));
  } else if (t.settle.length) out.push("", "Już oddane:", ...t.settle.map(s => `${d.im(s.from)} → ${d.im(s.to)}: ${fmt(Math.round(s.a * 100), cu)}`));
  if (d.xs.length) out.push("", d.naglowek + ":", ...d.xs.map(x => `${d.im(x.from)} → ${d.im(x.to)}: ${fmt(x.v, cu)}`));
  else if (d.koniec) out.push("", d.stan);
  return out.join("\n");
}

/* ---------- obraz ---------- */
const S = 720, M = 24, L = 66, R = S - L, SZ = R - L, ZAB = 14,
  TUSZ = "#1B2023", BLADY = "#59636A", PAPIER = "#FFFFFF", TLO = "#E6EAEB", CZERWONY = "#CC1220",
  FONT = '"Overpass Mono Variable", "Overpass Mono", ui-monospace, monospace',
  f = (w, px) => `${w} ${px}px ${FONT}`;

/* łamie po słowach, za długie słowo po łączniku albo znakach */
function lam(g, s, max) {
  const out = [];
  let l = "";
  for (let w of s.split(" ")) {
    if (l && g.measureText(l + " " + w).width <= max) { l += " " + w; continue; }
    if (l) out.push(l);
    while (g.measureText(w).width > max) {
      const zn = [...w];
      let n = zn.length;
      while (n > 1 && g.measureText(zn.slice(0, n).join("")).width > max) n--;
      const m = zn.lastIndexOf("-", n - 1) + 1;
      if (m > 3) n = m;
      out.push(zn.slice(0, n).join(""));
      w = zn.slice(n).join("");
      if (!w) break;
    }
    l = w;
  }
  if (l) out.push(l);
  return out.length ? out : [""];
}

/* znak z ikony: jeden pas dzieli się na dwa */
function logo(g, x, y, b) {
  g.save();
  g.translate(x, y);
  g.scale(b / 512, b / 512);
  g.fillStyle = TUSZ;
  g.beginPath(); g.roundRect(0, 0, 512, 512, 92); g.fill();
  g.strokeStyle = PAPIER;
  g.lineWidth = 18;
  g.beginPath(); g.roundRect(32, 32, 448, 448, 66); g.stroke();
  g.lineWidth = 58;
  g.stroke(new Path2D("M227 432V346C227 268 146 284 146 208V176M285 432V346C285 268 366 284 366 208V176"));
  g.fillStyle = PAPIER;
  g.fill(new Path2D("M146 80 218 192H74zM366 80 438 192H294z"));
  g.strokeStyle = TUSZ;
  g.lineWidth = 14;
  g.stroke(new Path2D("M256 432v-26M256 384v-34"));
  g.restore();
}

/* zwraca <canvas> 720 px szerokości */
export async function paragon(t, nm, p) {
  const d = dane(t, nm, p), cu = t.cur,
    litery = tekst(t, nm, p) + tekst(t, nm) + "aąćęłńóśźż€£ČčKRozliczone0123456789→×…";
  try { await Promise.all([400, 600, 700].map(w => document.fonts.load(f(w, 24), litery))); } catch { /* zostaje pismo zastępcze */ }

  const el = document.createElement("canvas");
  el.width = S;
  const g = el.getContext("2d"), op = [];
  let y = M + ZAB + 34;
  const szer = (s, font) => ((g.font = font), g.measureText(s).width),
    pisz = (s, x, by, font, kol = TUSZ, al = "left") => op.push(() => { g.font = font; g.fillStyle = kol; g.textAlign = al; g.fillText(s, x, by); }),
    srodek = (s, w, px, lh, kol) => { g.font = f(w, px); for (const l of lam(g, s, SZ)) { y += lh; pisz(l, S / 2, y - lh * 0.24, f(w, px), kol, "center"); } },
    ciecie = (nad = 24, pod = 14) => {
      y += nad;
      const yy = y;
      op.push(() => { g.strokeStyle = TUSZ; g.lineWidth = 2.5; g.setLineDash([11, 7]); g.beginPath(); g.moveTo(L, yy); g.lineTo(R, yy); g.stroke(); g.setLineDash([]); });
      y += pod;
    },
    /* nazwa ..... kwota; długa nazwa łamie się, kropki w ostatnim wierszu */
    wiersz = (n, kw, { w = 600, px = 25, lh = 34, wk = 700 } = {}) => {
      const ks = szer(kw, f(wk, px));
      g.font = f(w, px);
      const ls = lam(g, n, SZ - ks - 40);
      ls.forEach((l, i) => {
        y += lh;
        const by = y - lh * 0.26;
        pisz(l, L, by, f(w, px));
        if (i < ls.length - 1) return;
        const od = L + szer(l, f(w, px)) + 12, ile = R - ks - 10;
        op.push(() => { g.fillStyle = "#8C969C"; for (let x = R - 5 - Math.floor((R - od) / 10) * 10; x < ile; x += 10) if (x >= od) g.fillRect(x, by - 3, 3, 3); });
        pisz(kw, R, by, f(wk, px), TUSZ, "right");
      });
    },
    drobne = s => { g.font = f(400, 20); for (const l of lam(g, s, SZ)) { y += 27; pisz(l, L, y - 7, f(400, 20), BLADY); } },
    /* nagłówek części, z prawej mały dopisek */
    dzial = (s, obok) => {
      y += 36;
      pisz(s, L, y - 9, f(700, 22));
      const ok = obok && szer(s, f(700, 22)) + szer(obok, f(400, 20)) + 24 <= SZ;
      if (ok) pisz(obok, R, y - 9, f(400, 20), BLADY, "right");
      y += 4;
      if (obok && !ok) { drobne(obok); y += 6; }
    };

  /* nagłówek */
  const ly = y;
  op.push(() => logo(g, S / 2 - 40, ly, 80));
  y += 98;
  srodek(d.tytul, 700, d.tytul.length > 26 ? 32 : 44, d.tytul.length > 26 ? 42 : 56);
  if (d.mies) { srodek(d.mies, 600, 28, 38); y += d.kogo ? 6 : 0; }
  if (d.kogo) srodek(d.kogo, 600, 26, 36);
  if (d.koszty.length && !d.mies) {
    const a = d.koszty[0].dt, b = d.koszty.at(-1).dt;
    srodek(a === b ? dzien(a, 1) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${dzien(b, 1)}` : `${dzien(a, a.slice(0, 4) !== b.slice(0, 4))} – ${dzien(b, 1)}`, 400, 22, 32, BLADY);
  }
  ciecie();

  const pod = (c, z) => {
      const v = baseCents(t, c), ob = c.cu !== cu, ca = z && !ob ? fmt(v, cu) : "";
      drobne([dzien(c.dt), d.jeden ? (c.fu ? "" : ca && "z " + ca) : d.placi(c) + (ca && !c.fu ? " " + ca : ""), z && !t.mies ? "" : d.udzial(c)].filter(Boolean).join(", "));
      if (c.fu) drobne(trasa(c) + (ca ? (zgodne(c) ? " = " : ", razem ") + ca : ""));
      if (ob && v != null) drobne(`${fmt(Math.round(c.a * 100), c.cu)} × ${kurs(c.fr)}${z ? " = " + fmt(v, cu) : ""}`);
      y += 9;
    };
  if (d.pusto) { y += 20; srodek("Brak wydatków", 600, 26, 40, BLADY); y += 20; }
  if (d.lista.length) {
    d.grupy.forEach(([n, l], i) => {
      if (i) y += 14;
      if (p || t.mies) dzial(n, i ? "" : d.jeden);
      for (const c of l) { wiersz(czysty(c.w), fmt(p ? d.udzialy.get(c) : baseCents(t, c), cu)); pod(c, p); }
    });
    ciecie(12, 8);
    wiersz("Razem", fmt(p ? d.nalezy : d.razem, cu), { w: 700, px: 34, lh: 48 });
    if (d.jazdy) { drobne(d.jazdy); y += 4; }
  }
  if (d.bez.length) {
    if (d.lista.length) ciecie(12, 6);
    dzial("Bez kursu, nie wliczone");
    for (const c of d.bez) { wiersz(czysty(c.w), fmt(Math.round(c.a * 100), c.cu)); drobne(`${dzien(c.dt)}, ${d.placi(c)}`); y += 9; }
  }
  if (p) {
    y += 6;
    if (d.zaplacil) wiersz(d.zaplacone, fmt(d.zaplacil, cu));
    if (d.oddal) wiersz("Już oddane", fmt(d.oddal, cu));
    if (d.dostal) wiersz("Już zwrócone przez innych", fmt(d.dostal, cu));
  } else if (t.settle.length) {
    ciecie(14, 6);
    dzial("Już oddane");
    for (const s of t.settle) wiersz(`${d.im(s.from)} → ${d.im(s.to)}`, fmt(Math.round(s.a * 100), cu));
  }

  /* najważniejsze: czarny blok z przelewami */
  if (d.xs.length) {
    y += 28;
    const gora = y, i = op.length, P = 24, x0 = L - 12, x1 = R + 12;
    op.push(null);
    y += 18 + 34;
    pisz(d.naglowek, x0 + P, y - 9, f(600, 23), PAPIER);
    const jeden = d.xs.length === 1, px = jeden ? 60 : 38, lp = jeden ? 34 : 28;
    d.xs.forEach((x, k) => {
      const kw = fmt(x.v, cu), kto = `${d.im(x.from)} → ${d.im(x.to)}`, W = x1 - x0 - 2 * P;
      let kp = px;
      while (kp > 24 && szer(kw, f(700, kp)) > W) kp -= 2;
      const ks = szer(kw, f(700, kp));
      if (k) { const yy = y + 8; op.push(() => { g.fillStyle = "#6B767D"; g.fillRect(x0 + P, yy, W, 2); }); y += 14; }
      if (szer(kto, f(600, lp)) + ks + 24 <= W) {
        y += kp * 1.42;
        pisz(kto, x0 + P, y - kp * 0.4, f(600, lp), PAPIER);
        pisz(kw, x1 - P, y - kp * 0.4, f(700, kp), PAPIER, "right");
      } else {
        g.font = f(600, 28);
        y += 4;
        for (const l of lam(g, kto, W)) { y += 37; pisz(l, x0 + P, y - 10, f(600, 28), PAPIER); }
        y += kp * 1.3;
        pisz(kw, x1 - P, y - kp * 0.32, f(700, kp), PAPIER, "right");
      }
    });
    y += 20;
    const dol = y;
    op[i] = () => { g.fillStyle = TUSZ; g.fillRect(x0, gora, x1 - x0, dol - gora); };
  } else if (d.koniec) {
    const c = y + 96;
    y += 178;
    op.push(() => {
      g.save();
      g.translate(S / 2, c);
      g.rotate(-0.115);
      g.globalAlpha = 0.9;
      g.globalCompositeOperation = "multiply";
      g.strokeStyle = g.fillStyle = CZERWONY;
      g.lineWidth = 7;
      g.beginPath(); g.roundRect(-245, -58, 490, 116, 12); g.stroke();
      g.lineWidth = 2.5;
      g.beginPath(); g.roundRect(-234, -47, 468, 94, 6); g.stroke();
      g.font = f(700, 62);
      g.textAlign = "center";
      const m = g.measureText("ROZLICZONE");
      g.fillText("ROZLICZONE", 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      g.restore();
    });
  }
  y += 22;
  srodek("Stan na " + dzien(Date.now(), 1), 400, 19, 28, BLADY);
  srodek("mountained.pl", 400, 17, 26, BLADY);
  y += 26;

  /* papier z ząbkami po oderwaniu */
  const H = Math.ceil(y + ZAB + M);
  el.height = H;
  g.fillStyle = TLO;
  g.fillRect(0, 0, S, H);
  const n = 42, k = (S - 2 * M) / n;
  g.beginPath();
  g.moveTo(M, M + ZAB);
  for (let i = 0; i < n; i++) { g.lineTo(M + (i + 0.5) * k, M); g.lineTo(M + (i + 1) * k, M + ZAB); }
  g.lineTo(S - M, H - M - ZAB);
  for (let i = n; i > 0; i--) { g.lineTo(M + (i - 0.5) * k, H - M); g.lineTo(M + (i - 1) * k, H - M - ZAB); }
  g.closePath();
  g.fillStyle = PAPIER;
  g.fill();
  g.textBaseline = "alphabetic";
  for (const o of op) o();
  return el;
}
