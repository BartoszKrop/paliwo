/* Google Maps w obie strony: odczyt wklejonego linku z trasą i link, który otwiera naszą trasę w nawigacji.
   Tekst z linku jest obcy: tu tylko długość i zakresy, escapowanie przy wyświetlaniu. */
export const MAX_PRZEZ = 5, MAX_G = 3, MAX_APP = 9; /* punkty pośrednie w linku: aplikacja Google Maps bierze 9, przeglądarka w telefonie tylko 3 */
const HOST = /^(www\.|maps\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;
const TU = /^(current location|my location|your location|moja lokalizacja|twoja lokalizacja|moje położenie|mein standort|aktueller standort)$/i;
const wZakresie = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
const rozkoduj = s => { try { return decodeURIComponent(s); } catch { return ""; } };
/* „47.1,9.5” albo nazwa; null = współrzędne poza zakresem albo pusto */
function miejsce(x) {
  const n = x.replace(/[\u0000-\u001f\s]+/g, " ").trim().slice(0, 120), m = n.match(/^(-?\d{1,3}(?:\.\d+)?), ?(-?\d{1,3}(?:\.\d+)?)$/);
  if (!n) return null;
  if (m) return wZakresie(+m[1], +m[2]) ? { n: "", lat: +m[1], lng: +m[2] } : null;
  return TU.test(n) ? { tu: true } : { n };
}
/* „!4m2!1d9.5!2d47.1” to drzewo: typ m mówi, ile następnych pól jest w środku */
function drzewo(s) {
  const p = s.split("!").filter(Boolean).slice(0, 600).map(x => x.match(/^(\d+)([a-z])(.*)$/s));
  if (!p.length || p.some(x => !x)) return null;
  let i = 0;
  const czytaj = kon => {
    const r = [];
    while (i < kon) {
      const [, nr, typ, w] = p[i++];
      if (typ !== "m") { r.push({ nr: +nr, w }); continue; }
      const k = i + +w;
      if (!(k <= kon)) throw 0;
      r.push({ nr: +nr, d: czytaj(k) });
    }
    return r;
  };
  try { return czytaj(p.length); } catch { return null; }
}
const wsp = d => { const x = +d?.find(f => f.nr === 1 && !f.d)?.w, y = +d?.find(f => f.nr === 2 && !f.d)?.w; return wZakresie(y, x) ? { lat: y, lng: x } : null; };
/* [{ w: współrzędne przystanku albo null, dalej: [punkty przeciągnięte za nim] }] tylko, gdy przystanków jest dokładnie tyle, co w adresie */
function zDanych(s, ile) {
  let wynik = null;
  const szukaj = d => {
    if (wynik) return;
    const p = d.filter(f => f.nr === 1 && f.d);
    if (p.length === ile) return void (wynik = p.map(f => ({ w: wsp(f.d.find(x => x.nr === 2 && x.d)?.d), dalej: f.d.filter(x => x.nr === 3 && x.d).map(x => wsp(x.d.find(y => y.nr === 1 && y.d)?.d)).filter(Boolean) })));
    d.forEach(f => f.d && szukaj(f.d));
  };
  const d = drzewo(s);
  if (d) szukaj(d);
  return wynik;
}
/* „geocode” z linku wysłanego telefonem: dla każdego miejsca base64 z polami 2 i 3 (szerokość i długość razy milion, 4 bajty) */
function zGeocode(s) {
  return s.split(";").map(x => {
    try {
      const b = Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "")), c => c.charCodeAt(0));
      if (b[0] !== 0x15 || b[5] !== 0x1d) return null;
      const d = new DataView(b.buffer), lat = d.getInt32(1, true) / 1e6, lng = d.getInt32(6, true) / 1e6;
      return wZakresie(lat, lng) ? { lat, lng } : null;
    } catch { return null; }
  });
}
/* null = to nie link Google Maps; { blad: "krotki" | "trasa" }; { punkty: [{ n, lat?, lng? } albo { tu }], za: ile nie zmieściło się w limicie, bezCiagu: true, gdy punktów przeciągniętych nie dało się odczytać } */
export function czytajLink(tekst) {
  const m = String(tekst ?? "").slice(0, 8000).match(/(?:https?:\/\/|\b(?:www\.|maps\.)?google\.|\bmaps\.app\.goo\.gl|\bgoo\.gl\/maps)\S*/i);
  if (!m) return null;
  let u;
  try { u = new URL(/^https?:/i.test(m[0]) ? m[0] : "https://" + m[0]); } catch { return null; }
  if (u.hostname === "maps.app.goo.gl" || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps"))) return { blad: "krotki", url: "https://" + u.hostname + u.pathname };
  if (!HOST.test(u.hostname) || !(u.pathname.startsWith("/maps") || u.hostname.startsWith("maps."))) return null;
  const q = u.searchParams, zle = { blad: "trasa" };
  let l, bezCiagu = false;
  if (q.get("destination")) {
    l = [q.get("origin") ? miejsce(q.get("origin")) : { tu: true }, ...(q.get("waypoints") || "").split("|").filter(x => x.trim()).map(x => miejsce(x.replace(/^via:/, ""))), miejsce(q.get("destination"))];
  } else if (q.get("daddr")) {
    /* tak wygląda rozwinięty link „Udostępnij” z telefonu; dalsze cele są w daddr po „to:” */
    const m = [...(q.get("saddr") ? [miejsce(q.get("saddr"))] : [{ tu: true }]), ...q.get("daddr").split(/ to: ?/).map(miejsce)], g = zGeocode(q.get("geocode") || "");
    l = m.map((p, i) => (g.length === m.length && g[i] && p && !p.tu && p.lat == null ? { ...p, ...g[i] } : p));
  } else {
    const cz = u.pathname.split("/"), i = cz.indexOf("dir");
    if (i < 0) return zle;
    const st = [];
    let data = "";
    for (const x of cz.slice(i + 1)) { if (x.startsWith("data=")) data = rozkoduj(x.slice(5)); else if (!data && !x.startsWith("@") && !x.startsWith("am=")) st.push(x); }
    /* „/dir//Feldkirch/”: pusty jest tylko start, reszta pustych to końcowe ukośniki */
    const pusty = st[0] === "", s = st.filter(Boolean);
    l = [...(pusty ? [{ tu: true }] : []), ...s.map(x => miejsce(rozkoduj(x.replace(/\+/g, " "))))];
    const d = data && zDanych(data, l.length);
    if (d) l = l.flatMap((p, j) => [p && !p.tu && p.lat == null && d[j].w ? { ...p, ...d[j].w } : p, ...(j < l.length - 1 ? d[j].dalej.map(w => ({ n: "", ...w, ciag: true })) : [])]);
    else bezCiagu = (data.match(/!1d-?[\d.]+!2d-?[\d.]+/g) || []).length > l.length;
  }
  if (l.length < 2 || l.some(x => !x) || l.at(-1).tu || l.slice(1).some(x => x.tu)) return zle;
  /* za dużo punktów: przystanki są ważniejsze od przeciągniętych */
  const sr = l.slice(1, -1), zost = new Set([...sr.filter(x => !x.ciag), ...sr.filter(x => x.ciag)].slice(0, MAX_PRZEZ));
  return { punkty: [l[0], ...sr.filter(x => zost.has(x)), l.at(-1)].map(({ ciag, ...x }) => x), za: sr.length - zost.size, bezCiagu };
}

/* skrócony link rozwija funkcja paliwo-link w Supabase (tools/paliwo-link): przeglądarka nie widzi celu przekierowania */
const ROZWIN = "https://njlchhakwujlnazihoxh.supabase.co/functions/v1/paliwo-link";
export async function rozwinLink(url) {
  const r = await fetch(ROZWIN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }), signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return { blad: "trasa" };
  if (!r.ok) throw new Error("rozwin");
  const lk = czytajLink((await r.json()).url);
  return !lk || lk.blad ? { blad: "trasa" } : lk;
}
/* Link do nawigacji. stacje i przez: [{ n, lat, lng, km }] z kilometrem trasy. Gdy punktów jest więcej niż MAX_G, zostają najpierw stacje (wyb: wybrane ręcznie przed resztą),
   potem punkty Przez za kilometrem `od` (najbliższe pierwsze), na końcu te przed nim. bezStartu: rusza z aktualnego położenia. */
export function linkGoogle({ skad, cel, przez = [], stacje = [], od = 0, bezStartu = false, max = MAX_G, rusz = false }) {
  const g = x => (+(+x.lat).toFixed(5)) + "," + (+(+x.lng).toFixed(5)), wg = (a, b) => a.km - b.km, p = [...przez].map((x, i) => ({ ...x, i })).sort((a, b) => a.km - b.km || a.i - b.i);
  const kol = [...[...stacje].sort((a, b) => !!b.wyb - !!a.wyb || wg(a, b)), ...p.filter(x => x.km >= od), ...p.filter(x => x.km < od).reverse()], wez = new Set(kol.slice(0, max));
  /* punkt na tym samym kilometrze co stacja idzie pierwszy */
  const trasa = [...p, ...stacje.length ? kol.filter(x => !p.includes(x)) : []].sort(wg), punkty = trasa.filter(x => wez.has(x)), pominiete = trasa.filter(x => !wez.has(x));
  const q = [["api", 1], ...(bezStartu ? [] : [["origin", g(skad)]]), ["destination", g(cel)], ...(punkty.length ? [["waypoints", punkty.map(g).join("|")]] : []), ["travelmode", "driving"], ...(rusz ? [["dir_action", "navigate"]] : [])];
  return { url: "https://www.google.com/maps/dir/?" + q.map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&"), punkty, pominiete };
}
/* Cała trasa bez pomijania czegokolwiek: [{ od, do, url, punkty }]. Do `max` punktów jeden etap; dalej etap kończy się na najdalszym tankowaniu,
   przed którym mieszczą się pozostałe punkty, a następny od niego rusza. Gdy na tyle punktów nie ma tankowania, kończy się na punkcie Przez. */
export function etapyGoogle({ skad, cel, przez = [], stacje = [], bezStartu = false, max = MAX_G }) {
  const l = [...przez.map((x, i) => ({ ...x, i, st: 0 })), ...stacje.map((x, i) => ({ ...x, i, st: 1, wyb: false }))].sort((a, b) => a.km - b.km || a.st - b.st || a.i - b.i), out = [];
  let od = skad, i = 0;
  const etap = (n, do_) => { out.push({ od, do: do_, ...linkGoogle({ skad: od, cel: do_, stacje: l.slice(i, i + n), max, bezStartu: bezStartu && !out.length }) }); od = do_; i += n + 1; };
  while (l.length - i > max) {
    let n = max;
    while (n > 0 && !l[i + n].st) n--;
    if (!l[i + n].st) n = max;
    etap(n, l[i + n]);
  }
  etap(l.length - i, cel);
  return out;
}
