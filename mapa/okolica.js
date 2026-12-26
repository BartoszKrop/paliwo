/* Zakładka „W okolicy”: dopytaj(M) i obszar(M) pobierają ceny i stacje po ruchu mapy, okolica(M) zwraca listę. */
import { klucze, daneObszar } from "../dane.js";
import { stacjeDE, klucz as kluczDE } from "../de.js";
import { stacjeNK, klucz as kluczNK, NK } from "../nk.js";
import { krajPunktu, osmObszar, odl } from "../droga.js";
import { t, ile } from "../jezyk.js";
import { stacje } from "../stacje.js";
import { esc } from "../ui.js";
import { rysujListe, odswiez } from "./arkusz.js";
import { kmT, euro } from "./format.js";
import {
  sredniaE, wierszS, zrodlo, ILE, grupa, wierszB, ocenaOd, naglowek, offline, klopot, klopoty, panelKrajow, zrodla
} from "./kawalki.js";
import { KOMORKI, SWIEZE, poznaj, MIEDZY, kurs } from "./pamiec.js";
import { widac, daleko, obejmij, wPolu } from "./podklad.js";
import { zyje } from "./stan.js";
import { wszystkie, najt, maDane } from "./zbior.js";

export const blisko = (M, a, b, r = 0.36) =>
  !M.gr || [[0, 0], [r, 0], [-r, 0], [0, r * 1.4], [0, -r * 1.4], [r * 0.7, r], [r * 0.7, -r], [-r * 0.7, r], [-r * 0.7, -r]].some(([y, x]) =>
    krajPunktu(M.gr, [b + x, a + y]) === "AT");
const okr = x => Math.round(x * 20) / 20;
/* zwraca true, gdy odpowiedź jest (świeża albo z pamięci) */
export async function komorka(M, lat, lng) {
  const a = okr(lat), b = okr(lng), r = M.rodzaj, k = r + a + "," + b, x = KOMORKI.get(k);
  const kraj = M.gr ? krajPunktu(M.gr, [lng, lat]) : "", de = kraj === "DE" && kluczDE(), nk = !de && NK[kraj] && kluczNK();
  if (!de && !nk && !blisko(M, a, b)) return true;
  if (x && (x.p || Date.now() - x.at < (x.zle ? 3e4 : SWIEZE))) return x.p || !x.zle;
  const pytaj = de ? stacjeDE(lat, lng, r) : nk ? kurs(NK[kraj][0]).then(() => stacjeNK(lat, lng, r, kraj)) : stacje(a, b, r);
  const p = pytaj.then(({ l, kiedy }) => { poznaj(r, l, de || nk ? kiedy : Date.now(), de || nk ? kraj : "AT"); KOMORKI.set(k, { at: Date.now() }); return true; },
    () => { KOMORKI.set(k, { at: Date.now(), zle: true }); return false; });
  KOMORKI.set(k, { p });
  return p;
}
export async function dopytaj(M) {
  if (!zyje(M) || !M.rodzaj || M.tryb !== "okolica") return;
  const v = widac(M);
  if (M.ec.trwa) obszar(M);
  if (!M.ec.trwa) {
    M.ec.trwa = true;
    obszar(M);
    rysujListe(M);
    const ok = await komorka(M, v.lat, v.lng);
    M.ec = { trwa: false, blad: !ok };
    if (!zyje(M)) return;
    if (M.tryb === "okolica") {
      if (!M.ruszyl && !M.dopas) pokazNajblizsze(M);
      odswiez(M);
      /* w trakcie pytania mapa pojechała dalej */
      const n = widac(M);
      if (ok && (okr(n.lat) !== okr(v.lat) || okr(n.lng) !== okr(v.lng))) poRuchu(M);
    }
  }
}
export async function obszar(M) {
  const v = widac(M), O = MIEDZY.obszar;
  if (!zyje(M) || M.tryb !== "okolica" || !M.rodzaj || daleko(v) || M.om.trwa) return;
  if (O && O.s <= v.s && O.n >= v.n && O.w <= v.w && O.e >= v.e && Date.now() - O.at < (O.zapas ? 6e4 : 36e5)) return;
  if (M.om.blad && Date.now() - M.om.at < 6e4) return; /* oba źródła milczą: minuta przerwy, chyba że „Spróbuj ponownie” */
  M.om.trwa = true;
  const m = klucze(v.s - (v.n - v.s) * 0.3, v.w - (v.e - v.w) * 0.3, v.n + (v.n - v.s) * 0.3, v.e + (v.e - v.w) * 0.3).length > 12 ? 0 : 0.3,
    dy = (v.n - v.s) * m, dx = (v.e - v.w) * m, o = { s: v.s - dy, n: v.n + dy, w: v.w - dx, e: v.e + dx, at: Date.now() };
  try {
    try { o.l = await daneObszar(o.s, o.w, o.n, o.e); }
    catch (e) { if (v.z < 9.2) throw e; o.l = await osmObszar(o.s, o.w, o.n, o.e); o.zapas = true; }
    MIEDZY.obszar = o;
    M.om = { trwa: false, blad: false };
  } catch { M.om = { trwa: false, blad: true, at: Date.now() }; }
  if (!zyje(M) || M.tryb !== "okolica") return;
  odswiez(M);
  if (!M.ruszyl && !M.dopas && !M.ec.trwa) pokazNajblizsze(M);
  if (!M.om.blad) poRuchu(M); /* mapa mogła w tym czasie pojechać dalej */
}
export const poRuchu = (M) => { clearTimeout(M.tm); M.tm = setTimeout(() => dopytaj(M), 450); };
/* pierwszy widok: miejsce startu i trzy najtańsze w pobliżu */
function pokazNajblizsze(M) {
  M.pam = null; /* ceny przyszły przed chwilą, przed odswiez() */
  const c = M.ja || M.dom, l = wszystkie(M).filter(s => s.eur > 0 && odl([c.lng, c.lat], [s.lng, s.lat]) < 30).sort((a, b) => a.eur - b.eur).slice(0, 3);
  if (l.length) M.dopas = true, obejmij(M, [[c.lng, c.lat], ...l.map(s => [s.lng, s.lat])], 12.5);
}
export function okolica(M) {
  const v = widac(M), c = M.ja || M.dom, z = wszystkie(M).map(s => ({ ...s, od: odl([c.lng, c.lat], [s.lng, s.lat]) })),
    tu = z.filter(s => s.cena > 0 && wPolu(s, v)).sort((a, b) => (a.eur || 99) - (b.eur || 99)),
    blisk = tu.length ? tu
      : z.filter(s => s.cena > 0 && odl([v.lng, v.lat], [s.lng, s.lat]) < 40).sort((a, b) =>
      odl([v.lng, v.lat], [a.lng, a.lat]) - odl([v.lng, v.lat], [b.lng, b.lat])).slice(0, 5),
    naj = tu.length ? najt(tu) : null, l = naj ? [naj, ...tu.filter(s => s !== naj)] : blisk, limit = M.wiecej ? 40 : 8,
    dy = (v.n - v.s) / 4, dx = (v.e - v.w) / 4,
      bez = z.filter(s => s.poz != null && !(s.cena > 0) && wPolu(s, { s: v.s - dy, n: v.n + dy, w: v.w - dx, e: v.e + dx })).sort((a, b) => a.od - b.od),
    kr = M.gr ? [...new Set([...(wPolu(c, v) ? [krajPunktu(M.gr, [c.lng, c.lat])] : []),
      ...[0.02, 0.25, 0.5, 0.75, 0.98].flatMap(x =>
        [0.02, 0.25, 0.5, 0.75, 0.98].map(y => krajPunktu(M.gr, [v.w + (v.e - v.w) * x, v.s + (v.n - v.s) * y])))].filter(Boolean))].sort((a, b) =>
      sredniaE(M, a) - sredniaE(M, b)) : [];
  const srodek = l.length
    ? `<div class="pylon">${l.slice(0, limit).map(s => wierszS(s, s === naj, [esc(s.m), kmT(s.od), ...zrodlo(s)])).join("")}</div>${
    l.length > limit ? `<button type="button" class="btn m-wiecej" data-wiecej>${t("Pokaż wszystkie ({n})", { n: l.length })}</button>` : ""}`
    : M.ec.trwa || M.om.trwa ? `<div class="m-szukam"><p class="pusto">${t("Szukam cen…")}</p></div>`
    : M.ec.blad ? "" : `<p class="pusto">${
    daleko(v) ? t("Przybliż mapę, żeby zobaczyć stacje.") : t("Nie ma tu stacji z ceną. Mają je Austria, Francja, Włochy, Słowenia i Chorwacja.")}</p>`;
  /* bez cen na żywo: od zwykle tanich do drogich, w grupie od najbliższej */
  const same = !l.length && bez.length > 0 && !(M.ec.trwa || M.om.trwa),
    po = [[-1, "t", t("Zwykle tanio")], [0, "p", t("Przeciętnie")], [1, "z", t("Zwykle drogo")]].map(([p, k, tyt]) => {
      const g = bez.filter(s => s.poz === p), n = ILE[M.wiecejG[k] || 0];
      return grupa(k, tyt, g, g.slice(0, n), s => wierszB(s, [esc(s.m), kmT(s.od), s.mop ? t("przy autostradzie") : ""]));
    }).join(""),
    bezH = po ? `<section class="m-bez">${same ? "" : `<h3>${t("Bez cen na żywo")}</h3>`}${ocenaOd()}${po}</section>` : "";
  return {
    nag: naglowek(same ? t("Bez cen na żywo") : l.length && !tu.length ? t("Najbliżej z ceną") : t("Najtaniej w okolicy"),
      M.ec.trwa && l.length ? t("Odświeżam ceny…") : ""),
    tresc: `${offline() || (M.ec.blad && !M.ec.trwa ? klopot(l.length ? t("Nie udało się odświeżyć cen.") : t("Nie udało się pobrać cen stacji."), "ceny") : "")
    }${same ? "" : srodek}${klopoty(M)}${bezH}${panelKrajow(M, kr.map(k => [k]))}${
      M.om.blad ? klopot(t("Nie udało się pobrać listy stacji."), "osm")
        : MIEDZY.obszar?.zapas && kr.some(maDane) ? klopot(t("Nie udało się pobrać cen stacji."), "osm")
        : daleko(v) && l.length ? `<p class="od m-pod">${t("Przybliż mapę, żeby zobaczyć stacje.")}</p>` : ""
      }${zrodla(c === M.ja ? t("Twoje położenie") : c.n)}`,
    stan: M.ec.trwa ? "" : l.length
      ? `${ile(l.length, "stacja z ceną", "stacje z ceną", "stacji z ceną")}, ${t("najtaniej {c}", { c: euro(l[0].eur) })}` : t("Brak stacji z ceną")
  };
}
