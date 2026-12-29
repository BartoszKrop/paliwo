/* Paliwo: czyta stan licznika z Pleos Vehicle Data API (Kia, Hyundai, Genesis w Europie) kluczem właściciela auta.
   Pośrednik, bo przeglądarka nie powinna pytać Pleos wprost. Historię jazd skraca od razu (skrot.js): do telefonu idą opisy, nie próbki. Niczego nie zapisuje (w dzienniku tylko błąd Pleos bez klucza i VIN), nie ma dostępu do bazy;
   klucz przychodzi z telefonu przy każdym pytaniu. Pyta wyłącznie api.pleos.ai. Wgrywana ręcznie, bez JWT. */
import { jazdy, skroc } from "./skrot.js";

const STRONY = ["https://bartoszkrop.github.io", "http://localhost:8123", "http://localhost:8125"];
const API = "https://api.pleos.ai/v1";
const W_KM: Record<string, number> = { km: 1, "": 1, mile: 1.609344, miles: 1.609344, meter: 0.001, feet: 0.0003048 };

Deno.serve(async req => {
  const skad = req.headers.get("origin") ?? "", h = {
    "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin",
    "Access-Control-Allow-Origin": STRONY.includes(skad) ? skad : STRONY[0],
    "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  const odp = (status: number, x: unknown) => new Response(JSON.stringify(x), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return odp(405, { blad: "metoda" });
  let marka = "", id = "", secret = "", vin = "", wszystko = false, historia: { od: number; km: number; do: number } | null = null;
  try {
    const x = JSON.parse((await req.text()).slice(0, 2000));
    marka = String(x.marka); id = String(x.id); secret = String(x.secret); vin = String(x.vin ?? ""); wszystko = x.wszystko === true;
    if (x.jazdy) historia = { od: Number(x.jazdy.od) || 0, km: Number(x.jazdy.km) || 0, do: Number(x.jazdy.do) || 0 };
  } catch { return odp(400, { blad: "klucz" }); }
  if (!["kia", "hyundai", "genesis"].includes(marka) || !id || !secret) return odp(400, { blad: "klucz" });

  const pytaj = async (sciezka: string, init: RequestInit) => {
    const r = await fetch(API + sciezka, { ...init, redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!r.ok) {
      /* do diagnozy: etap, kod i treść błędu z wyciętym kluczem i VIN, a z klucza sama długość */
      let tresc = (await r.text().catch(() => "")).slice(0, 2000);
      for (const x of [id, secret, vin]) if (x) tresc = tresc.replaceAll(x, "***");
      tresc = tresc.replace(/[A-HJ-NPR-Z0-9]{17}/g, "***").slice(0, 400);
      console.log("pleos", sciezka.replace(/vehicles\/[^/]+\/driving/, "driving"), r.status, marka, `id:${id.length} secret:${secret.length} te same:${id === secret}`, tresc);
      throw r.status;
    }
    return (await r.json()).data;
  };
  try {
    const t = await pytaj("/auth/personal-token", {
      method: "POST", headers: { "Content-Type": "application/json", Brand: marka },
      body: JSON.stringify({ clientId: id, clientSecret: secret })
    });
    const naglowki = { Authorization: "Bearer " + t.accessToken, Brand: marka };
    const lista = (await pytaj("/vehicles/consent", { headers: naglowki }))?.vehicles ?? [];
    const auta = lista.map((a: Record<string, string>) => ({ vin: a.vin, nazwa: a.nickname || a.sellname || a.name || "" }));
    const auto = auta.find((a: { vin: string }) => a.vin === vin) ?? auta[0];
    if (!auto) return odp(404, { blad: "auto" });
    const d = await pytaj(`/vehicles/${encodeURIComponent(auto.vin)}/driving`, { headers: naglowki });
    const km = Number(d?.odometer?.value) * W_KM[d?.odometer?.unit ?? ""];
    if (!(km > 0)) return odp(404, { blad: "licznik" });
    const dzien = (ms: number) => new Date(ms).toISOString().slice(0, 10).replaceAll("-", ""), teraz = Date.now(), DZIEN = 864e5;
    /* historia: od ostatniej znanej jazdy, najwyżej tydzień; gdy licznik stoi tam, gdzie ona się skończyła, nic nowego nie ma */
    const noweJazdy = historia !== null && !historia.do && Math.abs(km - historia.km) > 0.15;
    let odKiedy = Math.min(teraz - DZIEN, noweJazdy ? Math.max(historia!.od, teraz - 6 * DZIEN) : teraz);
    let doKiedy = teraz;
    /* starsze jazdy, tydzień na raz: telefon sam cofa się tydzień po tygodniu */
    const starsze = historia !== null && historia.do > 0 && historia.do <= teraz;
    if (starsze) { doKiedy = historia!.do; odKiedy = Math.max(historia!.od, doKiedy - 6 * DZIEN); }
    const wez = async (n: string, od?: number): Promise<{ data?: unknown; brak?: string; kod?: number }> => {
      try {
        const r = await fetch(`${API}/vehicles/${encodeURIComponent(auto.vin)}/${n}${od ? `?startDate=${dzien(od)}&endDate=${dzien(doKiedy)}&zoneId=UTC` : ""}`,
          { headers: naglowki, redirect: "error", signal: AbortSignal.timeout(20000) });
        const x = await r.json().catch(() => null);
        return r.ok && x?.data ? { data: x.data } : { brak: String(x?.error?.code ?? r.status).slice(0, 12), kod: r.status };
      } catch { return { brak: "czas" }; }
    };
    const HISTORIA = ["driving/data", "status/data", "powertrains/data", "speed"], stany = [...(wszystko ? ["powertrains", "status", "batteries"] : []), ...(wszystko || (historia && !starsze) ? ["locations"] : [])];
    const w: Record<string, { data?: unknown; brak?: string; kod?: number }> = {};
    const [pierwsza] = await Promise.all([noweJazdy || starsze || wszystko ? wez(HISTORIA[0], odKiedy) : null, ...stany.map(async n => { w[n] = await wez(n); })]);
    if (pierwsza) {
      w[HISTORIA[0]] = pierwsza;
      /* najdłuższy zakres nie jest opisany: gdy tydzień nie przejdzie, wystarczą dwa dni */
      if (pierwsza.kod && pierwsza.brak !== "4045" && [400, 422].includes(pierwsza.kod) && odKiedy < doKiedy - DZIEN) { odKiedy = doKiedy - DZIEN; w[HISTORIA[0]] = await wez(HISTORIA[0], odKiedy); }
      if (w[HISTORIA[0]].data || wszystko) await Promise.all(HISTORIA.slice(1).map(async n => { w[n] = await wez(n, odKiedy); }));
    }
    /* „nic starszego nie ma” tylko wtedy, gdy auto tak powiedziało, a nie gdy zawiodła sieć albo limit */
    const pusto = w[HISTORIA[0]];
    if (starsze && !pusto.data && (!pusto.kod || pusto.kod === 429 || pusto.kod >= 500)) throw pusto.kod ?? 504;
    const m = w.locations?.data as { location?: { latitude?: unknown; longitude?: unknown }; timestamp?: string } | undefined, sz = m?.location?.latitude, dl = m?.location?.longitude,
      /* miejsce parkowania: tylko przy zgaszonym silniku i z tej samej chwili co licznik */
      postoj = historia && d?.ignition?.status === "off" && typeof sz === "number" && typeof dl === "number" && (sz || dl)
        && Math.abs(Date.parse(m?.timestamp ?? "") - Date.parse(d.timestamp)) < 3e5 ? { sz, dl, km: Math.round(km * 10) / 10, at: Date.parse(d.timestamp) } : undefined;
    const dane = wszystko ? { driving: skroc(d), ...Object.fromEntries(["powertrains", "locations", "status", "batteries", ...HISTORIA].map(n => [n, w[n]?.data ? skroc(w[n].data) : { brak: w[n]?.brak ?? "brak" }])) } : undefined;
    return odp(200, {
      auta, vin: auto.vin, km: Math.floor(km), at: Date.parse(d.timestamp) || null, dane, postoj,
      jazdy: historia ? jazdy(Object.fromEntries(HISTORIA.map(n => [n, w[n]?.data]))) : undefined, odkad: starsze ? odKiedy : undefined
    });
  } catch (e) {
    if (e === 429) return odp(429, { blad: "limit" });
    return e === 400 || e === 401 || e === 403 ? odp(401, { blad: "klucz" }) : odp(502, { blad: "siec" });
  }
});
