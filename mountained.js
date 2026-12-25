/* Połączenie z Mountained: koszty wspólnych wyjazdów (tabela shared_trips) w obie strony, na koncie właściciela apki.
   Stąd zmieniają się tam tylko data.costs i data.settle; reszta wyjazdu przechodzi nietknięta. */
import { trip as mergeTrip, same } from "./merge.js";
import { CUR, readBackup, r2 } from "./calc.js";
import { t as _ } from "./jezyk.js";
const BASE = "https://vzneaibmofguejivjfjw.supabase.co", KLUCZ = "sb_publishable_hCwKWGsd0GTuBVAE85G3qw_C2kJM8gk", KEY = "paliwo.mt";
const low = s => String(s || "").trim().toLowerCase(), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- przekład (czyste funkcje) ---------- */
const cu = (c, cur) => { const x = String(c || cur || "PLN").trim(); return x === "zł" ? "PLN" : x === "€" ? "EUR" : x === "$" ? "USD" : x.toUpperCase().slice(0, 6); };
const day = c => { if (/^\d{4}-\d\d-\d\d/.test(c.dt || "")) return c.dt.slice(0, 10); const d = new Date(+c.at || 0); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const OKID = /^[a-z0-9]{1,24}$/;
/* trasa w tej samej postaci co po readBackup; inaczej wyglądałaby na zmienioną tutaj */
const fu = c => { const f = c.fu, ok = x => typeof x === "number" && isFinite(x) && x > 0; return f && [f.km, f.l, f.p].every(ok) ? { km: f.km, l: f.l, p: f.p, ...(f.r ? { r: 1 } : {}) } : null; };
/* stałe id: dwa telefony, które same dodadzą ten sam wyjazd albo osobę, nie zrobią dubli po scaleniu */
export const idMt = mt => "mt" + mt.replace(/[^0-9a-f]/g, "").slice(0, 22);
export const idOsoby = nick => { let a = 5381, b = 52711; for (const z of nick) { const k = z.codePointAt(0); a = (Math.imul(a, 33) ^ k) >>> 0; b = (Math.imul(b, 31) + k) >>> 0; } return "u" + a.toString(36) + b.toString(36); };
/* wiersz z Mountained → wyjazd tutaj; os(nick) daje id osoby. Pozycje, których nie da się pokazać, są pomijane (tam zostają) */
export function zMt(row, os) {
  const d = row.data || {}, cur = cu(d.cur), all = [...new Set([row.owner_name, ...(row.members || [])].map(low).filter(Boolean))].map(os);
  if (!CUR.includes(cur)) return null;
  const costs = [], settle = [], pos = x => typeof x === "number" && isFinite(x) && x > 0;
  for (const c of d.costs || []) {
    if (!c || !OKID.test(c.id) || !pos(+c.a) || !c.by) continue;
    let k = cu(c.cu, cur), a = r2(+c.a), fr = k === cur ? null : pos(+c.fr) ? +c.fr : pos(+(d.rt || {})[k]) ? +d.rt[k] : null;
    if (!CUR.includes(k)) { if (!fr) continue; a = r2(a * fr); k = cur; fr = null; }
    if (!(a > 0)) continue;
    const o = { id: c.id, w: String(c.w || "Wydatek").slice(0, 60), a, cu: k, dt: day(c), by: os(low(c.by)), at: +c.at || Date.parse(c.dt) || 0 };
    if (fr) o.fr = fr;
    const sh = c.sh && Object.entries(c.sh).filter(x => pos(r2(+x[1])));
    if (sh && sh.length) { o.sh = {}; for (const [n, v] of sh) o.sh[os(low(n))] = r2(+v); }
    else o.sp = c.sp && c.sp.length ? [...new Set(c.sp.map(n => os(low(n))))] : [...all];
    const ad = os(low(c.ad || c.by));
    if (ad !== "me") o.ad = ad;
    if (fu(c)) o.fu = fu(c);
    costs.push(o);
  }
  for (const s of d.settle || []) if (s && OKID.test(s.id) && pos(r2(+s.a)) && s.from && s.to) settle.push({ id: s.id, from: os(low(s.from)), to: os(low(s.to)), a: r2(+s.a), at: +s.at || 0 });
  const ppl = new Set(["me", ...all]);
  costs.forEach(c => [c.by, c.ad, ...(c.sh ? Object.keys(c.sh) : c.sp)].forEach(p => p && ppl.add(p)));
  settle.forEach(s => ppl.add(s.from).add(s.to));
  return { name: String(d.name || "Wyjazd").slice(0, 60), cur, ppl: [...ppl], all, costs, settle };
}
/* zmiany stąd nałożone na surowe dane stamtąd; nick(id) → nazwa w Mountained. Nieruszone pozycje zostają co do znaku */
export function naMt(data, theirs, mine, nick) {
  const one = (raw, was, now, build) => {
    const W = new Map(was.map(x => [x.id, x])), N = new Map(now.map(x => [x.id, x])), out = [];
    for (const r of raw || []) {
      const w = r && W.get(r.id), n = r && N.get(r.id);
      if (!w) out.push(r);
      else if (n) out.push(sameSet([w], [n]) ? r : build(n, w, r));
      if (r) N.delete(r.id);
    }
    return out.concat([...N.values()].map(n => build(n, null, null)));
  };
  const me = nick("me"), al = [...theirs.all].sort();
  const cost = (n, w, r) => {
    const o = { ...(r || { id: n.id, at: n.at || Date.now(), ad: me }) };
    if (!w || w.w !== n.w) o.w = n.w;
    if (!w || w.a !== n.a || w.cu !== n.cu) { o.a = n.a; o.cu = n.cu; }
    if (!w || w.cu !== n.cu || w.fr !== n.fr) { if (n.fr) o.fr = n.fr; else delete o.fr; delete o.fd; }
    if (!w || w.dt !== n.dt) { const t = new Date(n.at || Date.now()); o.dt = n.dt + "T" + (r ? "12:00" : String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0")); }
    if (!w || w.by !== n.by) o.by = nick(n.by);
    if (!w || !same([...(w.sp || [])].sort(), [...(n.sp || [])].sort()) || !same(w.sh, n.sh)) {
      if (n.sh) { o.sh = Object.fromEntries(Object.entries(n.sh).map(([p, v]) => [nick(p), v])); o.sp = Object.keys(o.sh); }
      else { delete o.sh; o.sp = same([...n.sp].sort(), al) ? null : n.sp.map(nick); }
    }
    if (!w || !same(w.fu, n.fu)) { if (n.fu) o.fu = n.fu; else delete o.fu; }
    return o;
  };
  const pay = (n, w, r) => ({ ...(r || {}), id: n.id, from: nick(n.from), to: nick(n.to), a: n.a, by: (r && r.by) || me, at: n.at });
  return { ...data, costs: one(data.costs, theirs.costs, mine.costs, cost), settle: one(data.settle, theirs.settle, mine.settle, pay), ed: me };
}
/* wspólny stan, gdy ten telefon go nie zna (np. nowy): pozycje, o których wiadomo, że były po obu stronach */
export const zPamieci = t => { const k = new Set(t.mtb || []); return { ...t, costs: t.costs.filter(c => k.has(c.id)), settle: t.settle.filter(s => k.has(s.id)) }; };
export const ids = t => [...t.costs, ...t.settle].map(x => x.id).sort();
const naked = t => ({ costs: t.costs, settle: t.settle });
/* jeden krok scalania: { t: nowy stan tutaj, wyslij: bool, znikly: [wydatki skasowane tam] } */
export function krok(base, t0, theirs0) {
  /* kolejność osób w podziale i znacznik ręcznego kursu (tam go nie ma) nie są zmianą */
  const kan = x => ({ ...x, costs: x.costs.map(({ fm, ...c }) => (c.sp ? { ...c, sp: [...c.sp].sort() } : c)) }), t = kan(t0), theirs = kan(theirs0), b = kan(base || zPamieci(t0)), m = mergeTrip({ ...b, ppl: theirs.ppl }, { ...t, ppl: theirs.ppl }, { ...t, ...theirs, mies: undefined });
  const costs = m.costs, settle = m.settle, ppl = new Set(theirs.ppl), have = new Set(costs.map(c => c.id));
  costs.forEach(c => [c.by, c.ad, ...(c.sh ? Object.keys(c.sh) : c.sp)].forEach(p => p && ppl.add(p)));
  settle.forEach(s => ppl.add(s.from).add(s.to));
  const n = { ...t, name: theirs.name, cur: theirs.cur, ppl: [...ppl], costs, settle };
  return { t: n, wyslij: !sameSet(costs, theirs.costs) || !sameSet(settle, theirs.settle), znikly: t.costs.filter(c => !have.has(c.id)) };
}
const sameSet = (a, b) => { const s = x => x.map(y => (y.sp ? { ...y, sp: [...y.sp].sort() } : y)).sort((p, q) => (p.id < q.id ? -1 : 1)); return same(s(a), s(b)); };

/* ---------- konto ---------- */
let C = null, U = [], app, running = null, again = false, tm;
if (typeof localStorage !== "undefined") try { C = JSON.parse(localStorage.getItem(KEY)); } catch {}
/* wyjazdy usunięte albo odłączone tutaj; osobno od konta, więc przeżywają wylogowanie */
if (typeof localStorage !== "undefined") try { U = JSON.parse(localStorage.getItem(KEY + ".ukryte")) || []; } catch {}
const keepU = () => { try { localStorage.setItem(KEY + ".ukryte", JSON.stringify(U)); } catch {} };
const keep = () => { try { C ? localStorage.setItem(KEY, JSON.stringify(C)) : localStorage.removeItem(KEY); } catch {} };
export const konto = () => (C ? { nick: C.nick, stan } : null);
export let stan = C ? (C.s ? "wait" : "login") : "off"; /* off | ok | wait | login (trzeba zalogować ponownie) */
const set = s => { stan = s; app && app.onState(); };
const err = (m, kod) => Object.assign(new Error(m), { kod });
async function req(path, o = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  let r, j;
  try {
    r = await fetch(BASE + path, { ...o, signal: c.signal, headers: { apikey: KLUCZ, "Content-Type": "application/json", ...(o.headers || {}) } });
    j = await r.json().catch(() => null);
  } catch { throw err(_("Brak połączenia z Mountained"), "siec"); }
  finally { clearTimeout(t); }
  if (r.ok) return j;
  if (r.status === 401) throw err(_("Zaloguj się ponownie"), "login");
  throw err(r.status === 400 && path.includes("grant_type=password") ? _("Zły e-mail albo hasło") : r.status === 403 ? _("Mountained nie pozwala tego zmienić") : r.status === 429 ? _("Za dużo prób, odczekaj chwilę") : _("Mountained zgłosiło błąd"), r.status >= 500 || r.status === 429 ? "siec" : "zle");
}
const sesja = j => ({ a: j.access_token, r: j.refresh_token, e: Date.now() + (j.expires_in || 3600) * 1000 });
let odnawia = null;
/* jedno odświeżenie naraz: token odświeżania jest jednorazowy */
const odnow = me => (odnawia ||= (async () => {
  try { me.s = sesja(await req("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: me.s.r }) })); }
  catch (e) { if (e.kod === "siec") throw e; me.s = null; throw err(_("Zaloguj się ponownie"), "login"); }
  finally { odnawia = null; if (C === me) keep(); }
})());
async function auth(path, o = {}) {
  const me = C, go = () => { if (C !== me || !me || !me.s) throw err(_("Zaloguj się ponownie"), "login"); return req(path, { ...o, headers: { ...(o.headers || {}), Authorization: "Bearer " + me.s.a } }); };
  if (me && me.s && Date.now() > me.s.e - 60000) await odnow(me);
  try { return await go(); }
  catch (e) { if (e.kod !== "login" || C !== me || !me || !me.s) throw e; await odnow(me); return go(); } /* token odrzucony przed czasem: raz odśwież */
}
async function wejdz(s) {
  const n = low(await req("/rest/v1/rpc/my_username", { method: "POST", body: "{}", headers: { Authorization: "Bearer " + s.a } }));
  if (!n) throw err(_("Ustaw najpierw nazwę użytkownika w Mountained"), "zle");
  const ten = C && C.nick === n;
  C = { s, nick: n, base: (ten && C.base) || {}, chce: (ten && C.chce) || [] };
  keep();
  await sync();
}
export const zaloguj = async (email, haslo) => wejdz(sesja(await req("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email: email.trim(), password: haslo }) })));
export const google = () => { location.href = BASE + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(location.origin + location.pathname); };
/* powrót z Google: sesja jest w adresie po # */
export async function powrot() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get("access_token") && !h.get("error_description")) return false;
  history.replaceState(null, "", location.pathname);
  if (!h.get("access_token")) throw err(_("Logowanie przez Google nie powiodło się"), "zle");
  await wejdz(sesja({ access_token: h.get("access_token"), refresh_token: h.get("refresh_token"), expires_in: +h.get("expires_in") }));
  return true;
}
/* wylogowanie i odłączenie: wyjazdy zostają tutaj jako zwykłe */
export function wyloguj() {
  if (C && C.s) req("/auth/v1/logout?scope=local", { method: "POST", headers: { Authorization: "Bearer " + C.s.a } }).catch(() => {});
  C = null; keep(); set("off");
}

/* ---------- synchronizacja ---------- */
const POLA = "id,owner_name,members,data,updated_at";
const nickOf = p => (p === "me" ? C.nick : low((app.osoby().find(x => x.id === p) || {}).u));
const os = n => (n === C.nick ? "me" : app.osoba(n));
export async function lista() {
  const rows = await auth(`/rest/v1/shared_trips?select=${POLA}&order=updated_at.desc`), mam = new Set(app.wyjazdy().map(t => t.mt).filter(Boolean));
  return rows.map(r => ({ mt: r.id, name: String((r.data || {}).name || "Wyjazd").slice(0, 60), od: (r.data || {}).from || "", osoby: [r.owner_name, ...(r.members || [])].filter(Boolean).length, polaczony: mam.has(r.id) }));
}
export function polacz(mt) { U = U.filter(x => x !== mt); keepU(); C.chce = [...new Set([...(C.chce || []), mt])]; keep(); return sync(); }
/* po wczytaniu starszej kopii: jej braki to nie skasowania, więc nie wolno ich wysłać */
export function zapomnij() { if (C) { C.base = {}; keep(); } }
/* usunięty tutaj wyjazd nie wraca sam */
export function ukryj(mt) { if (!U.includes(mt)) { U.push(mt); keepU(); } if (C) { C.chce = (C.chce || []).filter(x => x !== mt); delete C.base[mt]; keep(); } }
const swieze = r => { const d = r.data || {}, k = d.to || d.from; return !d.ar && [r.owner_name, ...(r.members || [])].length > 1 && (!k || Date.parse(k) > Date.now() - 60 * 864e5); };

async function jeden(row) {
  for (let i = 0; i < 4; i++) {
    const t = app.wyjazdy().find(x => x.mt === row.id), theirs = zMt(row, os);
    if (!theirs) return;
    /* wyjazdu tu nie ma: to nie skasowanie, tylko pierwszy raz (albo utracone dane), więc bez wspólnego stanu */
    const b = t ? C.base[row.id] : null, start = t || { id: app.wyjazdy().some(x => x.id === idMt(row.id)) ? uid() : idMt(row.id), at: Date.parse(row.updated_at) || Date.now(), mt: row.id, mtb: [], name: theirs.name, cur: theirs.cur, ppl: theirs.ppl, costs: [], settle: [] };
    const k = krok(b, start, theirs);
    k.t.mtb = ids(theirs);
    k.t = readBackup(JSON.stringify({ app: "paliwo", ppl: app.osoby(), trips: [k.t] })).trips[0]; /* nic zepsutego nie wchodzi do danych */
    if (!t || !same(k.t, t)) app.wstaw(k.t, k.znikly);
    C.base[row.id] = JSON.parse(JSON.stringify(naked(theirs)));
    keep();
    if (!k.wyslij) return;
    if ([...k.t.costs, ...k.t.settle].some(x => [x.by, x.from, x.to, ...(x.sp || []), ...Object.keys(x.sh || {})].some(p => p && !nickOf(p)))) throw err(_("Osoba bez konta w Mountained: {n}", { n: k.t.name }), "zle");
    const dane = naMt(row.data || {}, theirs, k.t, nickOf);
    if (same(dane.costs, (row.data || {}).costs || []) && same(dane.settle, (row.data || {}).settle || [])) return;
    const me = C, out = await auth(`/rest/v1/shared_trips?id=eq.${row.id}&updated_at=eq.${encodeURIComponent(row.updated_at)}&select=${POLA}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ data: dane }) });
    if (C !== me || app.busyUI()) return; /* otwarte okno: resztę dokończy następna runda */
    if (out && out[0]) { row = out[0]; continue; } /* zapisane: jeszcze raz przez krok, żeby zapamiętać wspólny stan */
    const nowy = await auth(`/rest/v1/shared_trips?id=eq.${row.id}&select=${POLA}`);
    if (!nowy[0] || C !== me || app.busyUI()) return;
    row = nowy[0];
  }
}
async function round() {
  const me = C, rows = await auth(`/rest/v1/shared_trips?select=${POLA}`);
  if (C !== me || app.busyUI()) return;
  const po = new Map(rows.map(r => [r.id, r]));
  for (const t of app.wyjazdy()) if (t.mt && !po.has(t.mt)) { delete C.base[t.mt]; keep(); app.odlacz(t.id); }
  let blad = null;
  for (const r of rows) {
    const mam = app.wyjazdy().some(t => t.mt === r.id);
    if (!mam && (U.includes(r.id) || !(swieze(r) || (C.chce || []).includes(r.id)))) continue;
    if (app.busyUI()) return;
    try { await jeden(r); } catch (e) { if (e.kod === "siec" || e.kod === "login") throw e; blad = e; }
    if (C !== me) return;
  }
  if (blad) throw blad;
}
const czyste = () => app.wyjazdy().every(t => !t.mt || (C.base[t.mt] && sameSet(t.costs, C.base[t.mt].costs) && sameSet(t.settle, C.base[t.mt].settle)));
export let blad = "";
export function sync() {
  if (!C || !C.s) return Promise.resolve();
  if (running) { again = true; return running; }
  return (running = (async () => {
    let n = 0;
    try { do { again = false; await round(); } while (again && ++n < 4); blad = ""; if (C) set(czyste() ? "ok" : "wait"); }
    catch (e) { blad = e.kod === "siec" ? "" : e.message || _("Błąd"); if (C) set(e.kod === "login" ? "login" : "wait"); }
    running = null;
  })());
}
export const soon = () => { if (!C) return; if (stan === "ok" && !czyste()) set("wait"); clearTimeout(tm); tm = setTimeout(sync, 900); };
/* app: { wyjazdy(), osoby(), osoba(nick) → id (tworzy z polem u), wstaw(trip, znikly), odlacz(id), busyUI(), onState() } */
export function init(o) {
  app = o;
  addEventListener("online", sync);
  /* druga karta odświeżyła token albo wspólny stan */
  addEventListener("storage", e => { if (e.key === KEY + ".ukryte") try { U = JSON.parse(e.newValue) || []; } catch {} if (e.key !== KEY) return; try { C = JSON.parse(e.newValue); } catch { return; } set(C ? (C.s ? "wait" : "login") : "off"); });
  document.addEventListener("visibilitychange", () => document.hidden || sync());
  setInterval(() => !document.hidden && sync(), 30000);
  sync();
}
