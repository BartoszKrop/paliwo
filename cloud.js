/* Zapis w bazie (Supabase, docs/supabase.sql). Telefon jest zawsze pierwszy: apka działa z kopii w telefonie, baza dogania ją w tle. */
import { merge, same } from "./merge.js";
import { readBackup } from "./calc.js";
import { t as _ } from "./jezyk.js";
const URL_ = "https://njlchhakwujlnazihoxh.supabase.co/rest/v1/rpc/paliwo_",
  KLUCZ = "sb_publishable_hpgqwudCuHB-EBddtS453g_2zuFAJIP",
  KEY = "paliwo.baza";
const TXT = { zly_kod: _("Zły kod"), pelny: _("W bazie nie ma już miejsca na nowy kod"), siec: _("Brak połączenia z bazą"), brak: _("Baza nie jest jeszcze przygotowana"), inne: _("Baza zgłosiła błąd") };
let C = null, get, put, busyUI, onState, running = null, again = false, tm;
try { C = JSON.parse(localStorage.getItem(KEY)); } catch {}
const keep = () => { try { C ? localStorage.setItem(KEY, JSON.stringify(C)) : localStorage.removeItem(KEY); } catch {} };
export let state = C ? "wait" : "off";
const set = s => { state = s; onState(); };

async function rpc(f, args) {
  let r, j;
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    r = await fetch(URL_ + f, { method: "POST", headers: { apikey: KLUCZ, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: c.signal });
    j = await r.json().catch(() => null);
  } catch { throw Object.assign(new Error(TXT.siec), { kod: "siec" }); }
  finally { clearTimeout(t); }
  if (r.ok) return j;
  const k = j && TXT[j.message] ? j.message : r.status === 404 ? "brak" : r.status >= 500 ? "siec" : "inne";
  throw Object.assign(new Error(TXT[k]), { kod: k });
}
const pull = async (kod, znana) => {
  const [x] = await rpc("wczytaj", { kod, znana });
  return x.data ? { rev: x.rev, data: { app: "paliwo", ...readBackup(JSON.stringify(x.data)) } } : { rev: x.rev };
};

async function round() {
  const me = C;
  const r = await pull(me.kod, me.rev);
  if (C !== me) return;
  if (busyUI()) { again = false; return "ui"; } /* otwarte okno: nie podmieniaj danych pod palcami */
  if (r.data) {
    const m = merge(me.base, get(), r.data);
    if (!same(m, get())) put(m);
    me.base = r.data;
    me.rev = r.rev;
    keep();
  }
  for (let k = 0; k < 5; k++) {
    const now = get();
    if (same(now, me.base)) return;
    const rev = await rpc("zapisz", { kod: me.kod, dane: now, znana: me.rev });
    if (C !== me) return;
    if (rev == null) return "conflict";
    me.base = now;
    me.rev = rev;
    keep();
  }
}
export function sync() {
  if (!C) return Promise.resolve();
  if (running) { again = true; return running; }
  return (running = (async () => {
    let n = 0, res;
    try {
      do { again = false; res = await round(); } while ((again || res === "conflict") && ++n < 6);
      if (C) set(same(get(), C.base) ? "ok" : "wait");
    } catch (e) { if (C) set(e.kod === "zly_kod" ? "bad" : "wait"); }
    running = null;
  })());
}
export const soon = () => {
  if (!C) return;
  if (state === "ok" && !same(get(), C.base)) set("wait");
  clearTimeout(tm);
  tm = setTimeout(sync, 800);
};
/* kod istnieje: scala; nie istnieje: rzuca zly_kod, a wtedy można go utworzyć */
export async function login(kod, create) {
  if (create) {
    const base = get();
    await rpc("nowy", { kod, dane: base });
    C = { kod, rev: 1, base };
  } else {
    const r = await pull(kod, 0);
    put(merge(null, get(), r.data));
    C = { kod, rev: r.rev, base: r.data };
  }
  keep();
  await sync();
}
export function logout() { C = null; keep(); set("off"); }
export const code = () => C && C.kod;
export const versions = () => rpc("wersje_lista", { kod: C.kod });
export const version = async rev => readBackup(JSON.stringify(await rpc("wersja", { kod: C.kod, ktora: rev })));
export function init(o) {
  ({ get, busyUI, onState } = o);
  /* pusty telefon po nieudanym odczycie to nie są skasowania: zapomnij wspólny stan i pobierz bazę od nowa */
  if (o.odNowa && C) { C = { kod: C.kod, rev: 0, base: null }; keep(); }
  /* kopia: inaczej zmiany w apce zmieniałyby też „ostatni wspólny stan” i wyglądały na już zapisane */
  put = d => o.put(JSON.parse(JSON.stringify(d)));
  addEventListener("online", sync);
  document.addEventListener("visibilitychange", () => document.hidden || sync());
  setInterval(() => state === "wait" && !document.hidden && sync(), 30000);
  sync();
}
