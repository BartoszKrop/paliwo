/* Paliwo: rozwija skrócony link Google Maps (przeglądarka nie widzi, dokąd prowadzi przekierowanie).
   Pyta wyłącznie maps.app.goo.gl i goo.gl/maps, niczego nie zapisuje i nie ma dostępu do bazy.
   Bez logowania, bo aplikacja jest publiczna; oddaje tylko adresy map Google, więc nie działa jako pośrednik do innych stron. */
const STRONY = ["https://bartoszkrop.github.io", "http://localhost:8123", "http://localhost:8125"];
const krotki = (u: URL) => u.protocol === "https:" && !u.port && !u.username &&
  ((u.hostname === "maps.app.goo.gl" && /^\/[\w-]{4,64}$/.test(u.pathname)) || (u.hostname === "goo.gl" && /^\/maps\/[\w-]{4,64}$/.test(u.pathname)));
const mapy = (u: URL) => /^(www\.|maps\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(u.hostname) && (u.pathname.startsWith("/maps") || u.hostname.startsWith("maps."));

Deno.serve(async req => {
  const skad = req.headers.get("origin") ?? "", h = {
    "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin",
    "Access-Control-Allow-Origin": STRONY.includes(skad) ? skad : STRONY[0],
    "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  const odp = (status: number, x: unknown) => new Response(JSON.stringify(x), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return odp(405, { blad: "metoda" });
  let u: URL;
  try { u = new URL(String(JSON.parse((await req.text()).slice(0, 600)).url)); } catch { return odp(400, { blad: "link" }); }
  if (!krotki(u)) return odp(400, { blad: "link" });
  try {
    for (let i = 0; i < 3; i++) {
      const r = await fetch(u.origin + u.pathname, { redirect: "manual", signal: AbortSignal.timeout(8000) });
      await r.body?.cancel();
      const cel = r.headers.get("location");
      if (!cel) return odp(404, { blad: "trasa" });
      u = new URL(cel, u);
      if (mapy(u)) return odp(200, { url: u.href.slice(0, 8000) });
      if (!krotki(u)) return odp(404, { blad: "trasa" });
    }
    return odp(404, { blad: "trasa" });
  } catch { return odp(502, { blad: "siec" }); }
});
