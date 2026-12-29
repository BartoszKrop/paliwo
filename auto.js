/* Twoje auto: profil i stan licznika (localStorage „paliwo.auto”, tylko ten telefon, bez kopii i bazy, bo jest tu klucz).
   doPrzypisania() = kilometry przejechane, a jeszcze nigdzie nie wpisane; pobierzLicznik() pyta Pleos przez funkcję paliwo-pleos. */
import { t as _ } from "./jezyk.js";
import { przyjmij, przyjmijStarsze, zbior, ostatnia, zwolnij, zajmij } from "./jazdy.js";

const KEY = "paliwo.auto", FUNKCJA = "https://njlchhakwujlnazihoxh.supabase.co/functions/v1/paliwo-pleos";
const CO_ILE = 15 * 6e4;

export const profil = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
/* pole z wartością undefined znika z zapisu */
export const zapiszProfil = zmiana => {
  const a = { ...profil(), ...zmiana };
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  return a;
};
export const doPrzypisania = a => (a && a.km > 0 && a.roz >= 0 ? Math.max(0, a.km - a.roz) : 0);
/* pierwszy odczyt nic nie zostawia do przypisania; licznik mniejszy niż przypisane to poprawka literówki */
export const zLicznikiem = (a, km) => ({ ...a, km, roz: a?.roz >= 0 ? Math.min(a.roz, km) : km });
/* wpisy = { id przejazdu: km z licznika }, żeby usunięty przejazd oddał swoje kilometry */
export const przypisane = (a, km, id) => {
  const n = Math.min(km, doPrzypisania(a)), w = { ...a.wpisy };
  if (id && n > 0) w[id] = (w[id] || 0) + n;
  return { ...a, roz: a.roz + n, ...(id ? { wpisy: Object.fromEntries(Object.entries(w).slice(-200)) } : {}) };
};
export const oddane = (a, id) => {
  const { [id]: n, ...wpisy } = a.wpisy || {};
  return n > 0 && a.roz >= 0 ? { ...a, roz: Math.max(0, a.roz - n), wpisy } : a;
};
export const licznik = (km, reszta = {}) => zapiszProfil({ ...zLicznikiem(profil(), Math.floor(km)), at: Date.now(), ...reszta });
export const przypisz = (km, id) => { const a = profil(); if (a?.roz >= 0) zapiszProfil(przypisane(a, km, id)); if (id) zajmij(id); };
/* zwraca oddane kilometry, żeby „Cofnij” mogło je znów przypisać */
export const oddaj = id => { const a = profil(), n = a?.wpisy?.[id] || 0; if (n) zapiszProfil(oddane(a, id)); zwolnij(id); return n; };

const BLEDY = () => ({
  klucz: _("Klucz nie działa, sprawdź markę, Client ID i Client Secret"),
  auto: _("Na tym koncie nie ma auta"),
  licznik: _("Auto nie podało stanu licznika"),
  limit: _("Za dużo zapytań, spróbuj później")
});
/* klucz = { marka, id, secret, vin }; zwraca odpowiedź funkcji albo rzuca tekst dla człowieka */
export async function pytajAuto(klucz) {
  let r, x;
  try {
    r = await fetch(FUNKCJA, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(klucz), signal: AbortSignal.timeout(45000) });
    x = await r.json();
  } catch { throw new Error(_("Nie udało się połączyć z autem")); }
  if (!r.ok) throw new Error(BLEDY()[x.blad] || _("Nie udało się połączyć z autem"));
  return x;
}
/* licznik i jazdy, które auto przysłało; true, gdy jest coś nowego */
const przyjete = (a, x, reszta) => {
  licznik(x.km, { ...(x.at ? { at: x.at } : {}), ...(x.postoj ? { stoi: x.postoj } : {}), ...reszta });
  return !!przyjmij(x, doPrzypisania(profil()), profil().km) || x.km !== a.km;
};
/* w tle: najwyżej raz na kwadrans; true, gdy licznik się zmienił */
export async function pobierzLicznik() {
  const a = profil();
  if (!a?.pleos || Date.now() - (a.pytane || 0) < CO_ILE) return false;
  zapiszProfil({ pytane: Date.now() });
  try {
    const x = await pytajAuto({ ...a.pleos, auta: undefined, jazdy: ostatnia() });
    /* w międzyczasie mogli odłączyć auto */
    if (profil()?.pleos?.id !== a.pleos.id) return false;
    return przyjete(a, x);
  } catch { return false; }
}
/* na prośbę: wszystko, co auto podaje; zostaje w telefonie, także położenie. true, gdy licznik się zmienił */
export async function pobierzWszystko() {
  const a = profil();
  zapiszProfil({ daneO: Date.now(), pytane: Date.now() });
  const x = await pytajAuto({ ...a.pleos, auta: undefined, wszystko: true, jazdy: ostatnia() });
  if (profil()?.pleos?.id !== a.pleos.id) return false;
  return przyjete(a, x, x.dane ? { dane: x.dane } : {});
}
/* starsze jazdy, tydzień po tygodniu wstecz, aż auto dwa razy z rzędu nic nie odda; krok(od, do) mówi, o co właśnie pyta. Zwraca liczbę nowych */
export async function pobierzStarsze(krok, tygodni = 26) {
  const a = profil(), DZIEN = 864e5;
  let ile = 0, puste = 0, do_ = (zbior().j[0]?.s || Date.now()) - DZIEN / 2;
  for (let i = 0; i < tygodni && puste < 2; i++) {
    const od = do_ - 6 * DZIEN;
    krok(od, do_);
    const x = await pytajAuto({ ...a.pleos, auta: undefined, jazdy: { od, do: do_, km: 0 } });
    if (profil()?.pleos?.id !== a.pleos.id) break;
    if (x.jazdy?.length) puste = 0; else puste++;
    ile += przyjmijStarsze(x.jazdy || []);
    /* auto mogło przyjąć krótszy zakres */
    do_ = x.odkad || od;
  }
  return ile;
}
/* { a: { b: 1 }, c: [2] } → [["a.b", 1], ["c.1", 2]] */
export function splaszcz(x, sciezka = "") {
  if (x === null || typeof x !== "object") return [[sciezka, x === undefined ? null : typeof x === "boolean" ? String(x) : x]];
  const w = Array.isArray(x) ? x.map((v, i) => [i + 1, v]) : Object.entries(x);
  if (!w.length) return [[sciezka, "[]"]];
  return w.flatMap(([k, v]) => splaszcz(v, sciezka ? `${sciezka}.${k}` : String(k)));
}
const W_KM = { km: 1, mile: 1.609344, miles: 1.609344 };
/* odpowiedzi Pleos → to, co rysuje ekran; czego auto nie podało, tego tu nie ma. Drzwi: [przód, tył], każde { left, right } */
export function stanAuta(d) {
  const drzwi = d.status?.doors || [], z = (d.powertrains?.distanceToEmpties || []).find(x => +x?.value > 0), p = d.locations?.location, o = d.status?.warnings;
  const czesci = { lp: drzwi[0]?.left, pp: drzwi[0]?.right, lt: drzwi[1]?.left, pt: drzwi[1]?.right, maska: d.status?.hood, bagaznik: d.status?.trunk };
  const znane = Object.entries(czesci).filter(([, w]) => typeof w === "string" && w !== "invalid"), sz = +p?.latitude, dl = +p?.longitude;
  const otwarte = znane.filter(([, w]) => /open/i.test(w)).map(([k]) => k), odblokowane = znane.some(([, w]) => /unlock/i.test(w));
  return {
    otwarte, odblokowane, zamkniete: !otwarte.length && znane.some(([, w]) => w === "locked") && !odblokowane,
    silnik: d.driving?.ignition?.status === "on",
    zasieg: z ? Math.round(+z.value * (W_KM[z.unit] || 1)) : null,
    paliwo: typeof d.powertrains?.engine?.fuelLevel === "number" ? d.powertrains.engine.fuelLevel : null,
    ostrzezenia: Array.isArray(o) ? o.map(x => (typeof x === "string" ? x : JSON.stringify(x))) : [],
    miejsce: p?.latitude != null && p?.longitude != null && Math.abs(sz) <= 90 && Math.abs(dl) <= 180 && (sz || dl) ? { sz, dl } : null,
    kiedy: Date.parse(d.driving?.timestamp) || null
  };
}
