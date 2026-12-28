/* Dane aplikacji: S (cały stan z localStorage „paliwo.v1”), zapis i wyszukiwanie wyjazdu. Po każdej zmianie S wołaj save(): zapis w telefonie, nowy ekran, baza i Mountained. */
import * as cloud from "./cloud.js";
import { render } from "./ekrany/widok.js";
import { t as _ } from "./jezyk.js";
import * as mt from "./mountained.js";
import { toast, osoby, uid } from "./ui.js";

export const KEY = "paliwo.v1";
export let S = { app: "paliwo", ppl: [], trips: [], fuel: {}, rates: {} };
export let uszkodzone = false; /* zapisu w telefonie nie dało się odczytać: apka startuje pusta */
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); }
catch {
  uszkodzone = true;
  try { localStorage.setItem(KEY + ".uszkodzone", localStorage.getItem(KEY)); } catch {}
}
export const ustawS = x => { S = x; }; /* podmiana całości: druga karta, wczytana kopia */
export let trwale = true; /* czy ostatni stan jest zapisany w telefonie */
export function utrwal() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); trwale = true; }
  catch { trwale = false; toast(_("Nie udało się zapisać danych w telefonie")); }
  return trwale;
}
export function save() {
  utrwal();
  render();
  cloud.soon();
  mt.soon();
}
export const data = () => JSON.parse(JSON.stringify({ app: "paliwo", ppl: S.ppl, trips: S.trips }));
/* osoby dopisane w otwartym oknie: do wyjazdu trafiają dopiero z zapisanym wpisem */
export let nowi = [];
export const ustawNowych = l => { nowi = l; };
osoby(() => (nowi.length ? [...S.ppl, ...nowi] : S.ppl));
/* adres: #wyjazd albo #pobyt/krótki */
const adres = () => location.hash.slice(1).split("/");
export const trip = () => S.trips.find(t => t.id === adres()[0]);
export const krotki = () => (trip()?.wyc || []).find(w => w.id === adres()[1]);
/* synchronizacja podmienia obiekty, dlatego zapis i „Cofnij” szukają wyjazdu po id */
export const T = id => S.trips.find(t => t.id === id);
/* ta sama osoba w kolejnym wyjeździe to ten sam wpis */
export function person(name) {
  const n = name.trim().slice(0, 24);
  let p = S.ppl.find(x => x.n.toLowerCase() === n.toLowerCase());
  if (!p) S.ppl.push((p = { id: uid(), n }));
  return p.id;
}
