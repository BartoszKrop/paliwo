/* Paliwo: czyta stan licznika z Pleos Vehicle Data API (Kia, Hyundai, Genesis w Europie) kluczem właściciela auta.
   Pośrednik, bo przeglądarka nie powinna pytać Pleos wprost. Niczego nie zapisuje (w dzienniku tylko błąd Pleos bez klucza i VIN), nie ma dostępu do bazy;
   klucz przychodzi z telefonu przy każdym pytaniu. Pyta wyłącznie api.pleos.ai. Wgrywana ręcznie, bez JWT. */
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
  let marka = "", id = "", secret = "", vin = "";
  try {
    const x = JSON.parse((await req.text()).slice(0, 2000));
    marka = String(x.marka); id = String(x.id); secret = String(x.secret); vin = String(x.vin ?? "");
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
    return odp(200, { auta, vin: auto.vin, km: Math.floor(km), at: Date.parse(d.timestamp) || null });
  } catch (e) {
    if (e === 429) return odp(429, { blad: "limit" });
    return e === 400 || e === 401 || e === 403 ? odp(401, { blad: "klucz" }) : odp(502, { blad: "siec" });
  }
});
