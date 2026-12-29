/* Ceny konkretnych stacji z Google (Places API New): tylko o stacje, które wybrała aplikacja. Klucz wpisuje właściciel w Ustawieniach: zostaje tylko w telefonie.
   Znalezienie stacji (samo id) jest bezpłatne, cena to jedno płatne sprawdzenie; darmowe jest LIMIT na miesiąc, więc po nim nie pytamy wcale.
   Zasady Google: cen nie zapisujemy w telefonie, przy cenie musi być „Google Maps”, a na mapie innej niż ich nie wolno ich pokazać. */
import { t as _ } from "./jezyk.js";
import { odl } from "./droga.js";
const KEY = "paliwo.goog", ILE = "paliwo.goog.ile", URL_ = "https://places.googleapis.com/v1/", SWIEZE = 3 * 36e5, WAZNA = 7 * 864e5, NARAZ = 5, BOK = 0.15, DALEKO = 0.3;
export const LIMIT = 1000;
/* klucz stacji -> { at, ceny: { p, d }, url, otwarte }; tylko do zamknięcia aplikacji */
const pamiec = new Map(), wToku = new Map();
let wersja = 0, zapas = null;
export const wersjaG = () => wersja;
export const klucz = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export function zapiszKlucz(k) {
  const v = String(k || "").trim().slice(0, 100);
  try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {}
  pamiec.clear(); wersja++;
}
/* darmowe sprawdzenia odnawiają się 1. dnia miesiąca czasu pacyficznego */
const miesiac = () => { const c = new Intl.DateTimeFormat("en", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit" }).formatToParts(new Date()), x = k => c.find(p => p.type === k).value; return x("year") + "-" + x("month"); };
export function zuzyte() {
  let x = zapas;
  try { x = JSON.parse(localStorage.getItem(ILE)) || x; } catch {}
  return x && x.m === miesiac() && x.n > 0 ? +x.n : 0;
}
/* liczymy przed wysłaniem: lepiej policzyć za dużo niż zapłacić */
function dolicz() {
  zapas = { m: miesiac(), n: zuzyte() + 1 };
  try { localStorage.setItem(ILE, JSON.stringify(zapas)); } catch {}
}
const OD = { EUR: [0.5, 5], CHF: [0.5, 5], PLN: [2, 20], CZK: [15, 90], HUF: [200, 1500], DKK: [5, 30], SEK: [8, 40] };
const TYPY = { p: ["SP95", "SP95_E10", "REGULAR_UNLEADED"], d: ["DIESEL"] };
export function czytajG(j, teraz = Date.now()) {
  const l = j?.fuelOptions?.fuelPrices, ceny = {};
  for (const r in TYPY) for (const typ of TYPY[r]) {
    const x = (Array.isArray(l) ? l : []).find(y => y?.type === typ), cu = x?.price?.currencyCode, at = Date.parse(x?.updateTime),
      c = Math.round((+(x?.price?.units || 0) + (x?.price?.nanos || 0) / 1e9) * 1000) / 1000, z = OD[cu];
    if (!ceny[r] && z && c >= z[0] && c <= z[1] && teraz - at < WAZNA) ceny[r] = { cena: c, cu, at };
  }
  const url = String(j?.googleMapsUri || "");
  /* surowe: co Google naprawdę przysłał, do próby w Ustawieniach */
  const surowe = (Array.isArray(l) ? l : []).map(y => [y?.type, y?.price?.currencyCode, String(y?.updateTime || "").slice(0, 10)].filter(Boolean).join(" "));
  return { ceny, surowe, url: /^https:\/\/(maps|www)\.google\.com\//.test(url) ? url : "", otwarte: j?.currentOpeningHours?.openNow ?? null };
}
const swiezy = key => { const x = pamiec.get(key); return x && Date.now() - x.at < SWIEZE ? x : null; };
/* cena dla stacji bez innej ceny, w kształcie jak własna cena; null = nie ma */
export function cenaG(key, rodzaj) {
  const x = swiezy(key), c = x?.ceny[rodzaj];
  return c ? { ...c, goog: true, zr: "Google Maps", otwarte: x.otwarte } : null;
}
export const pytanaG = key => !!swiezy(key);
export const linkG = key => swiezy(key)?.url || "";
class Koniec extends Error {} /* dalsze pytania nie mają sensu */
async function pytaj(sciezka, maska, tresc) {
  let r, j;
  try {
    r = await fetch(URL_ + sciezka, { method: tresc ? "POST" : "GET", signal: AbortSignal.timeout(10000), ...(tresc && { body: JSON.stringify(tresc) }),
      headers: { "X-Goog-Api-Key": klucz(), "X-Goog-FieldMask": maska, ...(tresc && { "Content-Type": "application/json" }) } });
    j = await r.json();
  } catch { throw new Error(_("Nie udało się pobrać cen z Google")); }
  if (r.ok) return j;
  const powod = String(j?.error?.message || r.status).replace(/\s+/g, " ").slice(0, 300);
  if ([400, 401, 403, 429].includes(r.status)) throw new Koniec(_("Google odmówił cen. Odpowiedź: {powod}", { powod }));
  throw new Error(_("Nie udało się pobrać cen z Google"));
}
async function znajdz(s) {
  const dy = BOK / 111, dx = dy / Math.cos((s.lat * Math.PI) / 180), szukaj = async q => ((await pytaj("places:searchText", "places.id", {
    textQuery: q, includedType: "gas_station", strictTypeFiltering: true, pageSize: 5,
    locationRestriction: { rectangle: { low: { latitude: s.lat - dy, longitude: s.lng - dx }, high: { latitude: s.lat + dy, longitude: s.lng + dx } } }
  })).places || []).map(p => p.id).filter(x => typeof x === "string" && /^[\w-]+$/.test(x));
  const l = await szukaj("gas station");
  if (l.length < 2) return l[0];
  /* dwie stacje obok siebie: rozstrzyga marka */
  return (await szukaj(s.n)).find(x => l.includes(x)) || l[0];
}
async function sprawdz(s) {
  const id = await znajdz(s);
  let x = czytajG(null), znaleziona = !!id;
  if (id) {
    if (zuzyte() >= LIMIT) throw new Koniec(limitT());
    dolicz();
    const j = await pytaj("places/" + id, "location,googleMapsUri,currentOpeningHours.openNow,fuelOptions"), p = j.location;
    if (p && odl([p.longitude, p.latitude], [s.lng, s.lat]) < DALEKO) x = czytajG(j); else znaleziona = false;
  }
  pamiec.set(s.key, { ...x, znaleziona, at: Date.now() }); wersja++;
}
/* do próby: { znaleziona, surowe } albo null */
export const surowaG = key => swiezy(key);
/* próba kontrolna w Houston, gdzie Google na pewno ma ceny: jedno płatne pytanie; zwraca [stacje z ceną, wszystkie] */
export async function kontrolaG() {
  if (zuzyte() >= LIMIT) throw new Error(limitT());
  dolicz();
  const l = (await pytaj("places:searchText", "places.id,places.fuelOptions", { textQuery: "gas station", includedType: "gas_station", strictTypeFiltering: true, pageSize: 10,
    locationRestriction: { rectangle: { low: { latitude: 29.7, longitude: -95.45 }, high: { latitude: 29.8, longitude: -95.3 } } } })).places || [];
  return [l.filter(p => p.fuelOptions?.fuelPrices?.length).length, l.length];
}
const limitT = () => _("Miesięczny limit {n} sprawdzeń cen w Google. Nic nie pobrano, żeby nie płacić. Wykorzystane: {ile}.", { n: LIMIT, ile: zuzyte() });
/* pyta o stacje [{ key, n, lat, lng }], których jeszcze nie sprawdzono; zwraca "" albo opis kłopotu. Gdy całość przekroczyłaby limit, nie pyta o żadną */
export async function pobierzG(st) {
  if (!klucz()) return "";
  const l = st.filter((s, i) => !swiezy(s.key) && st.findIndex(x => x.key === s.key) === i), nowe = l.filter(s => !wToku.has(s.key));
  if (nowe.length && zuzyte() + wToku.size + nowe.length > LIMIT) return limitT();
  let blad = "", stop = false;
  const kolejka = [...nowe], robota = nowe.map(s => { let ok; const p = new Promise(r => (ok = r)); wToku.set(s.key, p); return [s.key, ok]; }), koniec = new Map(robota);
  const praca = async () => {
    for (let s; (s = kolejka.shift());) {
      if (!stop) try { await sprawdz(s); } catch (e) { blad ||= e.message; if (e instanceof Koniec) { stop = true; blad = e.message; } }
      wToku.delete(s.key); koniec.get(s.key)();
    }
  };
  const obce = l.filter(s => !nowe.includes(s)).map(s => wToku.get(s.key));
  await Promise.all([...Array.from({ length: NARAZ }, praca), ...obce]);
  return blad;
}
