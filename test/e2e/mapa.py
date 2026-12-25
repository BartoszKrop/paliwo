# Mapa paliw. Uruchom: python3 test/e2e/mapa.py (serwer: python3 -m http.server 8125 w katalogu repo; bez niego test włącza własny).
# Nic nie wychodzi do sieci: stacje, trasy i tło mapy są zmyślone. Zrzuty: /tmp/shots8
from playwright.sync_api import sync_playwright as P
import atexit, json, math, random, re, os, sys, subprocess, time, urllib.request, urllib.parse, datetime
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")); B = "http://localhost:8125/"; SH = "/tmp/shots8/"; os.makedirs(SH, exist_ok=True)
serwer = None
try: urllib.request.urlopen(B + "mapa.js", timeout=2)
except Exception:
    serwer = subprocess.Popen([sys.executable, "-m", "http.server", "8125"], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); atexit.register(serwer.terminate); time.sleep(1)
GR = json.load(open(REPO + "/granice.json")); H = {"access-control-allow-origin": "*"}

# ---------- zmyślony świat ----------
def km(a, b): x = math.radians(b[0] - a[0]) * math.cos(math.radians((a[1] + b[1]) / 2)); return math.hypot(x, math.radians(b[1] - a[1])) * 6371
M = {"vaduz": (9.5209, 47.141), "feld": (9.598, 47.2372), "soelden": (11.0076, 46.9655), "praha": (14.4378, 50.0755), "waw": (21.0122, 52.2297), "laax": (9.265, 46.8208), "mil": (9.19, 45.4642)}
W1 = [M["vaduz"], (9.51, 47.17), (9.53, 47.2), (9.58, 47.225), M["feld"], (9.65, 47.22), (9.72, 47.19), (9.82, 47.155), (9.93, 47.13), (10.06, 47.14), (10.2, 47.13), (10.27, 47.128), (10.4, 47.135), (10.57, 47.14), (10.66, 47.18), (10.74, 47.24), (10.86, 47.23), (10.93, 47.2), (10.93, 47.13), (10.96, 47.06), M["soelden"]]
W2 = [M["vaduz"], (9.53, 47.2), M["feld"], (9.7, 47.36), (9.73, 47.5), (9.75, 47.58), (10.1, 47.75), (10.18, 47.98), (10.6, 48.05), (11.4, 48.15), (11.6, 48.35), (11.9, 48.7), (12.1, 49.0), (12.2, 49.45), (12.53, 49.68), (13.38, 49.74), (13.9, 49.93), M["praha"]]
W3 = W2 + [(15.2, 50.1), (15.8, 50.25), (16.15, 50.45), (16.6, 50.8), (17.0, 51.05), (18.2, 51.3), (19.4, 51.75), M["waw"]]
W4 = [M["vaduz"], (9.5, 47.1), (9.45, 47.05), (9.5, 46.98), (9.55, 46.88), (9.42, 46.83), (9.3, 46.81), M["laax"]]
W5 = [M["vaduz"], (9.5, 47.1), (9.45, 47.05), (9.53, 46.85), (9.43, 46.7), (9.17, 46.5), (9.17, 46.45), (9.02, 46.2), (8.95, 46.0), (9.03, 45.83), (9.1, 45.7), M["mil"]]
def krete(w, n=14):
    o = []
    for a, b in zip(w, w[1:]):
        for i in range(n): t = i / n; f = math.sin(math.pi * t); o.append([round(a[0] + (b[0] - a[0]) * t + math.sin(9 * t + a[0] * 50) * .006 * f, 5), round(a[1] + (b[1] - a[1]) * t + math.cos(7 * t + a[1] * 70) * .005 * f, 5)])
    return o + [list(w[-1])]
def trasa_dla(a, b):
    for w in (W1, W2, W3, W4, W5):
        for x in (w, w[::-1]):
            if km(a, x[0]) < 8 and km(b, x[-1]) < 8: return krete(x)
    return krete([a, b])
AT = [("JET Feldkirch", "FELDKIRCH", 9.612, 47.243, 1.619, 1), ("Diskont Rankweil", "RANKWEIL", 9.642, 47.274, 1.599, 1), ("Shell Levis", "FELDKIRCH", 9.603, 47.231, 1.639, 1), ("OMV", "FELDKIRCH", 9.583, 47.247, 1.649, 0), ("eni <b>Nenzing", "NENZING", 9.705, 47.188, 1.644, 1), ("Avanti Bludenz", "BLUDENZ", 9.815, 47.158, 1.629, 1), ("BP St. Anton", "ST. ANTON AM ARLBERG", 10.268, 47.13, 1.789, 1), ("Turmöl Landeck", "LANDECK", 10.57, 47.143, 1.654, 1), ("Gutmann Imst", "IMST", 10.745, 47.236, 1.609, 1), ("Shell Ötztal", "OETZ", 10.9, 47.21, 1.669, 1), ("Tankstelle Längenfeld", "LÄNGENFELD", 10.965, 47.07, 1.729, 1), ("Jet Lauterach", "LAUTERACH", 9.735, 47.475, 1.614, 1)]
OSMS = [("BP", "Schaan", 9.509, 47.168), ("Shell", "Vaduz", 9.5196, 47.1335), ("Coop Pronto", "Buchs", 9.4755, 47.169), ("Avia", "Sevelen", 9.487, 47.121), ("Migrol", "Haag", 9.489, 47.209), ("OMV", "Triesen", 9.527, 47.112), ("JET", "Feldkirch", 9.6123, 47.2432), ("Agrola", "Sargans", 9.443, 47.049), ("Ruedi Rüssel", "Trübbach", 9.478, 47.071), ("Tamoil", "Gams", 9.445, 47.205), ("Bez nazwy <i>", "", 9.465, 47.15), ("Avia", "Lustenau", 9.66, 47.43)]
for i in range(26): OSMS.append((["OMV", "Shell", "Avia", "BP"][i % 4], "Wieś " + str(i), 9.62 + i * .052, 47.2 + math.sin(i) * .02 - (.1 if i > 4 and i < 15 else 0)))
for w, n in ((W2[7:], ["Aral", "Shell", "MOL", "Benzina"]), (W3[18:], ["Orlen", "BP", "Moya"])):
    for j, x in enumerate(krete(w, 3)): OSMS.append((n[j % len(n)], "", x[0] + .002, x[1] + .001))

def wsrod(k, x, y):
    for r in GR.get(k, []):
        w = False
        for a, b in zip(r, r[-1:] + r[:-1]):
            if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: w = not w
        if w: return True
    return False
kraj = lambda x, y: next((k for k in ["LI", *GR] if wsrod(k, x, y)), "")
# gałąź „dane”: kafelki 1 x 1 stopień; Włochy z cenami i 600 stacjami koło Mediolanu, reszta bez cen
DZIS = datetime.date.today(); przed = lambda n: str(DZIS - datetime.timedelta(n)); los = random.Random(7); MIES = "stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia".split()
WL = [[45.4851, 9.1702, "Q8", "Milano", 1.609, 1.719, przed(3), "IT"], [45.4702, 9.2104, "Eni Vecchia", "Milano", 1.399, 1.449, przed(12), "IT"], [45.4702, 9.1604, "Shell", "Milano", 1.619, 1.729, przed(0), "IT"], [45.4704, 9.1606, "Shell", "Milano", 1.619, 1.729, przed(0), "IT"], [45.699, 9.101, "", "Cermenate", 1.629, 1.739, przed(1), "IT"]]
for i in range(600): a = los.random() * 6.283; r = los.random() * .3; WL.append([round(45.4642 + r * math.sin(a), 5), round(9.19 + 1.4 * r * math.cos(a), 5), los.choice(["Eni", "Q8", "IP", "Tamoil", "Esso", "Pompe Bianche"]), los.choice(["Milano", "Monza", "Rho", "Sesto San Giovanni"]), round(1.66 + los.random() * .3, 3), round(1.77 + los.random() * .3, 3), przed(los.randrange(3)), "IT"])
KAFLE = {}
CZ_ = [[49.18328, 16.67364, "Tank Ono", "", 0, 0, "", "CZ"], [49.10284, 16.60328, "Tank Ono", "", 0, 0, "", "CZ"], [49.2, 16.62, "MONO", "Brno", 0, 0, "", "CZ"], [49.17, 16.6, "Shell", "Brno", 0, 0, "", "CZ", 1], [49.15, 16.61, "Globus", "Brno", 0, 0, "", "CZ"], [49.18, 16.6, "Orlen", "Brno", 0, 0, "", "CZ"]]
# po drodze do Warszawy: tanie (także 4,5 km od trasy), autostradowe; pięć tanich w jednym mieście
CZ_ += [[49.70, 12.85, "Tank Ono", "Stříbro", 0, 0, "", "CZ"], [50.60, 16.36, "Auchan", "Kłodzko", 0, 0, "", "PL"], [50.045, 14.36, "Tank Ono", "Praha", 0, 0, "", "CZ"], [50.21, 15.8, "Globus", "Hradec Králové", 0, 0, "", "CZ"], [49.84, 13.64, "Shell", "Rudná", 0, 0, "", "CZ", 1], [51.06, 17.01, "Auchan", "Wrocław", 0, 0, "", "PL"], [51.768, 19.42, "Carrefour", "Łódź", 0, 0, "", "PL"], [51.52, 18.8, "BP", "", 0, 0, "", "PL", 1]] + [[51.045 + i * .004, 17.0 + i * .004, "Auchan", "Wrocław", 0, 0, "", "PL"] for i in range(4)]
for x in WL + CZ_ + [[x[3], x[2], x[0], x[1], 0, 0, "", kraj(x[2], x[3])] for x in OSMS]: KAFLE.setdefault(f"k{math.floor(x[0])}_{math.floor(x[1])}.json", []).append(x)

def tlo():
    f = lambda g, **p: {"type": "Feature", "properties": p, "geometry": g}; G = lambda *a: {"type": "geojson", "data": {"type": "FeatureCollection", "features": list(a)}}
    bod = [[9.03, 47.8], [9.2, 47.67], [9.45, 47.55], [9.56, 47.49], [9.68, 47.49], [9.75, 47.51], [9.7, 47.55], [9.55, 47.6], [9.35, 47.68], [9.2, 47.76], [9.08, 47.83], [9.03, 47.8]]
    wal = [[9.11, 47.13], [9.2, 47.115], [9.31, 47.115], [9.32, 47.125], [9.22, 47.13], [9.12, 47.14], [9.11, 47.13]]
    ren = krete([(9.44, 46.85), (9.53, 46.9), (9.49, 47.0), (9.48, 47.07), (9.5, 47.14), (9.49, 47.18), (9.52, 47.23), (9.57, 47.27), (9.6, 47.34), (9.65, 47.42), (9.63, 47.49)], 6)
    dr = [krete(w, 8) for w in ([(9.44, 47.0), (9.45, 47.1), (9.47, 47.17), (9.53, 47.26), (9.61, 47.38), (9.62, 47.46)], [(9.7, 47.52), (9.71, 47.4), (9.63, 47.27), (9.72, 47.19), (9.95, 47.12), (10.3, 47.13), (10.7, 47.23), (11.4, 47.27), (12.1, 47.5)], [(8.5, 47.38), (8.9, 47.22), (9.3, 47.11), (9.44, 47.05), (9.55, 46.85), (9.4, 46.5)], [(9.1, 47.45), (9.4, 47.43), (9.6, 47.48)], [(9.47, 47.17), (9.52, 47.17), (9.52, 47.12), (9.48, 47.07)])]
    las = [[[x + r * math.cos(k / 9 * 6.283) * (1 + .3 * math.sin(k * 2.7 + x * 40)), y + .6 * r * math.sin(k / 9 * 6.283) * (1 + .3 * math.cos(k * 1.9 + y * 30))] for k in range(10)] for x, y, r in ((9.58, 47.1, .05), (9.36, 47.17, .06), (9.62, 47.16, .04), (9.8, 47.24, .09), (9.4, 47.3, .05), (10.1, 47.05, .12), (10.5, 47.2, .1), (11.0, 47.15, .08), (9.35, 46.97, .07), (10.75, 47.08, .09))]
    for l in las: l[-1] = l[0]
    kr = [f({"type": "MultiLineString", "coordinates": v}) for v in GR.values()]
    linia = lambda i, s, c, w, **x: {"id": i, "type": "line", "source": s, "layout": {"line-join": "round", "line-cap": "round"}, "paint": {"line-color": c, "line-width": w, **x}}
    return {"version": 8, "sources": {"las": G(*[f({"type": "Polygon", "coordinates": [l]}) for l in las]), "woda": G(f({"type": "Polygon", "coordinates": [bod]}), f({"type": "Polygon", "coordinates": [wal]})), "rzeki": G(f({"type": "LineString", "coordinates": ren})), "drogi": G(*[f({"type": "LineString", "coordinates": x}) for x in dr]), "kraje": G(*kr)},
        "layers": [{"id": "background", "type": "background", "paint": {"background-color": "#f2f3f0"}}, {"id": "las", "type": "fill", "source": "las", "paint": {"fill-color": "#DFE6DF"}}, linia("rzeki", "rzeki", "#B9CDD8", 4), {"id": "water", "type": "fill", "source": "woda", "paint": {"fill-color": "#c2c8ca"}}, linia("drogi0", "drogi", "#CDD4D6", 5), linia("drogi", "drogi", "#fff", 3), linia("kraje", "kraje", "#8E999E", 1.4, **{"line-dasharray": [3, 2]})]}

def swiat(c):
    st = {"zle": set(), "ile": {}, "url": [], "obce": [], "naraz": 0, "podwyzka": 0}
    def licz(k, r): st["ile"][k] = st["ile"].get(k, 0) + 1; st["url"].append((k, r.request.url)); return k in st["zle"]
    zle = lambda r: r.fulfill(status=503, json={}, headers=H)
    def obce(r):
        if r.request.url.startswith(B) or r.request.url.startswith("blob:") or r.request.url.startswith("data:"): return r.fallback()
        st["obce"].append(r.request.url); r.abort()
    c.route("**/*", obce)
    c.route("https://tiles.openfreemap.org/**", lambda r: zle(r) if licz("tlo", r) else r.fulfill(json=tlo(), headers=H))
    def osrm(r):
        if "/table/" in r.request.url:
            if licz("tabela", r): return zle(r)
            p = [tuple(map(float, x.split(","))) for x in r.request.url.split("/driving/")[1].split("?")[0].split(";")]
            if len(p) > 2 and st.get("prosto"): return r.fulfill(json={"distances": [[km(a, b) * 1000 for b in p] for a in p]}, headers=H)
            w = trasa_dla(p[0], p[-1]); bok = lambda q: min(km(q, x) for x in w)
            nak = lambda q: sum(km(a, b) for a, b in zip(w, w[1:min(range(len(w)), key=lambda i: km(q, w[i])) + 1]))
            NB = [(nak(x), bok(x)) for x in p] # raz na punkt: przy 70 punktach liczenie dla każdej pary trwało dłużej niż limit czasu apki
            return r.fulfill(json={"distances": [[(abs(a[0] - b[0]) + a[1] + b[1]) * 1000 for b in NB] for a in NB]}, headers=H)
        if licz("trasa", r): return zle(r)
        P_ = [tuple(map(float, x.split(","))) for x in r.request.url.split("/driving/")[1].split("?")[0].split(";")]; cz = [trasa_dla(a, b) for a, b in zip(P_, P_[1:])]; w = cz[0] + [x for y in cz[1:] for x in y[1:]]; od = [sum(km(x, y) for x, y in zip(c_, c_[1:])) * 1040 for c_ in cz]; d = sum(od) / 1000
        r.fulfill(json={"routes": [{"distance": d * 1000, "duration": d / 78 * 3600, "legs": [{"distance": x} for x in od], "geometry": {"type": "LineString", "coordinates": w}}]}, headers=H)
    c.route("https://router.project-osrm.org/**", osrm); c.route("https://routing.openstreetmap.de/**", osrm)
    def ec(r):
        if licz("ceny", r): return zle(r)
        q = urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query); p = (float(q["longitude"][0]), float(q["latitude"][0])); d = .24 if q["fuelType"][0] == "DIE" else 0
        l = sorted(AT, key=lambda s: km(p, s[2:4]))[:10]; naj = sorted(l, key=lambda s: s[4])[:6]
        r.fulfill(json=[{"name": s[0], "location": {"city": s[1], "address": "Hauptstraße 12", "latitude": s[3], "longitude": s[2]}, "distance": km(p, s[2:4]), "open": bool(s[5]), "prices": [{"amount": round(s[4] + d + st["podwyzka"], 3)}] if s in naj else []} for s in l], headers=H)
    c.route("https://api.e-control.at/**", ec)
    def over(r):
        if licz("osm", r): return zle(r)
        q = urllib.parse.parse_qs(r.request.post_data)["data"][0]
        if "around:" in q: v = list(map(float, re.search(r"around:([\d.,-]+)\)", q)[1].split(",")[1:])); l = [(v[i + 1], v[i]) for i in range(0, len(v), 2)]; g = [(a[0] + (b[0] - a[0]) * t / 12, a[1] + (b[1] - a[1]) * t / 12) for a, b in zip(l, l[1:]) for t in range(13)]; z = [s for s in OSMS if min(km(s[2:4], x) for x in g) < 2.5]
        else: s, w, n, e = map(float, re.search(r"\(([\d.,-]+)\);out", q)[1].split(",")); z = [x for x in OSMS if s < x[3] < n and w < x[2] < e]
        r.fulfill(json={"elements": [{"type": "node", "id": OSMS.index(x) + 1, "lat": x[3], "lon": x[2], "tags": {"brand": x[0], "addr:city": x[1]}} for x in z]}, headers=H)
    for u in ("overpass-api.de", "overpass.kumi.systems"): c.route(f"https://{u}/**", over)
    def dane(r):
        if licz("dane", r): return zle(r)
        k = KAFLE.get(r.request.url.rsplit("/", 1)[1]); r.fulfill(json=k, headers=H) if k else r.fulfill(status=404, body="404", headers=H)
    c.route("https://raw.githubusercontent.com/BartoszKrop/paliwo/dane/**", dane)
    c.route("https://photon.komoot.io/**", lambda r: zle(r) if licz("photon", r) else r.fulfill(json={"features": [{"geometry": {"coordinates": [9.7, 47.2]}, "properties": {"city": "Nenzing <i>"}}] if "/reverse" in r.request.url else []}, headers=H))
    MI = [("Praga", "CZ", "Praga", M["praha"]), ("Warszawa", "PL", "Mazowieckie", M["waw"]), ("Mediolan", "IT", "Lombardia", M["mil"]), ("Praga <img src=x onerror=alert(1)>", "XX", "x", (14, 50))]
    c.route("https://geocoding-api.open-meteo.com/**", lambda r: zle(r) if licz("meteo", r) else r.fulfill(json={"results": [{"name": n, "country_code": k, "admin1": a, "latitude": p[1], "longitude": p[0]} for n, k, a, p in MI if urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query)["name"][0][:3].lower() == n[:3].lower()]}, headers=H))
    c.route("https://nominatim.openstreetmap.org/**", lambda r: r.fulfill(status=503, json={}, headers=H))
    c.route("https://api.frankfurter.dev/**", lambda r: zle(r) if licz("kurs", r) else r.fulfill(json={"rates": {"EUR": 1.07 if "base=CHF" in r.request.url else .04}}, headers=H))
    c.route(re.compile(r"^https://[\w-]+\.supabase\.co/"), lambda r: r.abort())
    c.route(B + "proba.html", lambda r: r.fulfill(content_type="text/html", body='<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="app.css"></head><body><main id="app"><button id="o">Otwórz</button></main><dialog id="dlg"></dialog><div id="toast" role="status"></div></body></html>'))
    return st

if __name__ == "__main__":
  with P() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); errs = []
    def telefon(w=390, h=844, dpr=2, jez="pl-PL", **k):
        c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, locale=jez, timezone_id="Europe/Berlin", has_touch=True, service_workers="block", **k); st = swiat(c); q = c.new_page(); q.set_default_timeout(9000)
        q.on("pageerror", lambda e: errs.append(str(e))); q.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errs.append(m.text)); q.goto(B + "proba.html"); st["c"] = c; return c, q, st
    def otworz(q, **k):
        # zamknięcie cofa historię chwilę po zniknięciu okna; otwarcie w tej chwili zamknęłoby nową mapę
        q.wait_for_function("!document.querySelector('#mapa')&&!history.state?.mapa")
        q.evaluate("""async k=>{const {mapa}=await import('./mapa.js');document.querySelector('#o').focus();window.uzyte=null;window.lista=0;await mapa({dom:{n:'Vaduz',lat:47.141,lng:9.5209},uzyj:(...a)=>window.uzyte=a,lista:()=>window.lista++,...k})}""", k)
    tx = lambda q, s="#m-tresc": q.inner_text(s).replace("\u00a0", " ")
    def cisza(q, st):
        n = -1
        while n != len(st["url"]): n = len(st["url"]); q.wait_for_timeout(1100)
    def boki(q, gdzie):
        z = q.evaluate("""()=>[...document.querySelectorAll('#mapa .m-gora *,#mapa .m-ark *')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return !e.closest('.sr')&&!e.closest('svg')&&r.width&&s.visibility!=='hidden'&&(r.right>innerWidth+.5||r.left<-.5)}).map(e=>e.tagName+'.'+e.className+' '+e.textContent.slice(0,30))""")
        assert not z, (gdzie, z); assert q.evaluate("document.querySelector('#m-tresc').scrollWidth<=document.querySelector('#m-tresc').clientWidth"), gdzie
    def znaki(q):
        # znaki na mapie nie zachodzą na siebie i jest ich najwyżej 60
        r = q.evaluate("[...document.querySelectorAll('.m-znak>span')].map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})"); assert len(r) <= 60
        for i, a in enumerate(r):
            for c in r[i + 1:]: assert not (a[0] < c[2] and a[2] > c[0] and a[1] < c[3] and a[3] > c[1]), (a, c)
        return len(r)
    def wys(q):
        # po ustaniu animacji arkusza
        a = -1
        for _ in range(40):
            b_ = q.locator("#m-ark").bounding_box()["height"]
            if b_ == a and b_ == q.evaluate("parseFloat(document.querySelector('#m-ark').style.getPropertyValue('--h'))"): return b_
            a = b_; q.wait_for_timeout(120)
        return a
    foto = lambda q, n: (q.wait_for_timeout(500), q.screenshot(path=f"{SH}{n}.png"))

    SO = {"n": "Sölden", "lat": 46.9655, "lng": 11.0076, "kraj": "AT"}; LA = {"n": "Laax", "lat": 46.8208, "lng": 9.265, "kraj": "CH"}; WA = {"n": "Warszawa", "lat": 52.2297, "lng": 21.0122, "kraj": "PL"}; MD = {"n": "Mediolan", "lat": 45.4642, "lng": 9.19, "kraj": "IT"}; PR = {"n": "Praga", "lat": 50.0755, "lng": 14.4378, "kraj": "CZ"}
    # ---------- w okolicy ----------
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); otworz(q)
        # bez rodzaju paliwa nic nie pyta o ceny
        q.wait_for_selector("text=Co tankujesz?"); q.wait_for_timeout(700); assert not st["ile"].get("ceny") and not st["ile"].get("osm"); foto(q, f"{w}-01-paliwo"); boki(q, "paliwo")
        q.click("[data-r=p]"); q.wait_for_selector(".naj"); assert q.evaluate("JSON.parse(localStorage['paliwo.ceny']).rodzaj") == "p"; cisza(q, st)
        assert "Diskont Rankweil" in tx(q, ".naj") and "1,599 € za litr" in tx(q, ".naj") and "Rankweil, 17 km" in tx(q); assert "Szwajcaria" in tx(q) and "1,877 € za litr" in tx(q) and "1,75 CHF, tydzień od 20 grudnia" in tx(q)
        a = q.inner_text(".m-atr"); assert "OpenStreetMap" in a and "OpenFreeMap" in a and q.is_visible(".m-atr"); assert "E-Control" in tx(q, ".zrodla") and "Komisja Europejska" in tx(q, ".zrodla") and "OpenVan.camp" in tx(q, ".zrodla")
        assert st["ile"]["ceny"] <= 3 and st["ile"].get("osm", 0) <= 2, st["ile"]; assert znaki(q) >= 2 and q.locator(".m-znak.tania").count() == 1 and "1,599" in q.inner_text(".m-znak.tania").replace("\n", ""); boki(q, "okolica"); foto(q, f"{w}-02-okolica")
        # przesunięcie mapy: nowa komórka siatki, jedno pytanie; ponowne otwarcie bierze ceny z pamięci
        n = st["ile"]["ceny"]; x = [w / 2, 170]
        q.mouse.move(w - 60, x[1]); q.mouse.down(); q.mouse.move(60, x[1], steps=5); q.wait_for_timeout(300); q.mouse.up() # postój przed puszczeniem: bez rozpędu
        cisza(q, st); m = st["ile"]["ceny"]; assert n < m <= n + 3, (n, m); assert "Bludenz" in tx(q, ".pylon") and "Rankweil" not in tx(q, ".pylon"); znaki(q)
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); otworz(q); q.wait_for_selector(".naj"); cisza(q, st); assert st["ile"]["ceny"] <= m + 2 and "Diskont Rankweil" in tx(q, ".naj")
        # arkusz: uchwyt, klawiatura, przeciąganie myszą
        H0 = wys(q); q.click("#m-uchwyt"); q.wait_for_timeout(350); H1 = wys(q); assert H1 > H0 + 100 and q.get_attribute("#m-uchwyt", "aria-label") == "Zwiń listę"; foto(q, f"{w}-03-lista"); boki(q, "lista")
        assert "Gutmann" not in tx(q, ".pylon"), "rozwinięcie listy nie zmienia jej treści"
        q.press("#m-uchwyt", "ArrowDown"); q.wait_for_timeout(350); b0 = q.locator("#m-chwyt").bounding_box(); q.mouse.move(w / 2, b0["y"] + 8); q.mouse.down(); q.mouse.move(w / 2, h - 90, steps=8); q.wait_for_timeout(120); q.mouse.up(); q.wait_for_timeout(350); H2 = wys(q); assert H2 < H0 - 60, (H0, H1, H2, b0); assert q.is_visible(".naj"); foto(q, f"{w}-04-zwiniete")
        # klawiatura: stacja z listy, powrót na ten sam wiersz
        q.click("#m-uchwyt"); q.focus(".stacja >> nth=1 >> button"); k = q.evaluate("document.activeElement.dataset.s"); q.keyboard.press("Enter"); q.wait_for_selector(".m-cena"); assert q.locator(".m-sprawdz").count() == 0 and q.evaluate("document.activeElement.id") == "m-h" and "E-Control, dziś o" in tx(q, ".m-cena") and q.locator("#m-uzyj").count() == 0
        assert re.search(r"destination=47\.\d+,9\.\d+$", q.get_attribute("#m-tresc a.btn", "href")); boki(q, "stacja"); foto(q, f"{w}-05-stacja"); q.click("[data-wstecz]"); assert q.evaluate("document.activeElement.dataset.s") == k
        # znak na mapie też otwiera stację; Esc wraca do listy, drugi zamyka i oddaje fokus
        q.locator(".m-znak.tania").click(); q.wait_for_selector(".m-cena"); assert "Diskont" in tx(q, "#m-nag"); q.keyboard.press("Escape"); q.wait_for_selector(".naj"); q.click("#m-lista"); assert q.evaluate("window.lista") == 1
        q.click("#m-pal"); q.wait_for_function("document.querySelector('.naj')?.innerText.includes('1,839')"); assert "Diesel" in q.inner_text("#m-pal"); q.keyboard.press("Escape"); q.wait_for_selector("#mapa", state="detached"); assert q.evaluate("document.activeElement.id") == "o"; assert not st["obce"], st["obce"]; c.close()
    print("okolica ok")
    # wrogie nazwy, brak zgody i zgoda na położenie, przycisk wstecz
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); q.evaluate("()=>{let b;while(b=document.querySelector('[data-wg=p]'))b.click()}"); assert "Bez nazwy <i>" in q.text_content("#m-tresc"), tx(q); assert q.locator("#mapa b b, #m-tresc .m i, #mapa img").count() == 0
    q.click("#m-tu"); q.wait_for_selector("text=Brak zgody na lokalizację"); assert q.locator(".naj").count() == 1; c.grant_permissions(["geolocation"]); c.set_geolocation({"latitude": 47.15812, "longitude": 9.82034}); q.click("#m-tu"); q.wait_for_function("document.querySelector('.naj')?.innerText.includes('Avanti Bludenz')"); assert "Twoje położenie" in tx(q) and "Brak zgody" not in tx(q); cisza(q, st); foto(q, "390-06-tu-jestem")
    assert all(re.search(r"latitude=\d+\.\d[05]00&longitude=\d+\.\d[05]00", u) for k, u in st["url"] if k == "ceny"), "do cen idzie tylko siatka 0,05 stopnia"
    q.click(".naj button"); q.wait_for_selector(".m-cena"); q.go_back(); q.wait_for_selector(".naj"); q.go_back(); q.wait_for_selector("#mapa", state="detached"); assert q.url.endswith("proba.html")
    otworz(q, rodzaj="p"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); assert q.url.endswith("proba.html") and q.evaluate("history.state") is None; c.close(); print("położenie i wstecz ok")

    # ---------- w trasie ----------
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.wait_for_selector("#m-q"); foto(q, f"{w}-10-dokad"); boki(q, "dokąd"); q.click("text=Sölden"); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st)
        assert re.match(r"1\d\d km, \d h", tx(q, "#m-h")) and tx(q, "#m-skad") == "Vaduz" and tx(q, "#m-cel") == "Sölden"
        # najtańszy litr (Rankweil 1,599) przegrywa przez objazd
        N = [x.split("\n")[0] for x in q.locator(".stacja").all_inner_texts()]; assert N[0] == "Gutmann Imst" and N.index("Diskont Rankweil") > 1, N; z = tx(q, ".naj"); assert "objazd 0,7 km" in z and "razem 48,35 €" in z and "km 117" in z, z
        assert "Liechtenstein" in tx(q) and "Austria" in tx(q) and "Bez cen na żywo" in tx(q) and "Starczy do celu" in tx(q); assert st["ile"]["trasa"] == 1 and st["ile"]["tabela"] == 2 and st["ile"]["ceny"] <= 20 and not st["ile"].get("osm") and st["ile"]["dane"] <= 14, st["ile"]; znaki(q); boki(q, "sölden"); foto(q, f"{w}-11-soelden"); q.click("#m-uchwyt"); foto(q, f"{w}-12-soelden-lista"); q.evaluate("document.querySelector('#m-tresc').scrollTop=9999"); foto(q, f"{w}-13-soelden-dol"); q.evaluate("document.querySelector('#m-tresc').scrollTop=0")
        q.click(".stacja >> nth=1 >> button"); assert "Kilometr" in tx(q) and "30 l z dojazdem" in tx(q); foto(q, f"{w}-14-stacja-trasa"); boki(q, "stacja z trasy"); q.click("#m-uzyj"); q.wait_for_selector("#mapa", state="detached"); u = q.evaluate("window.uzyte"); assert u[0] == 1.619 and u[1] == "EUR" and u[2] == "JET Feldkirch, dziś", u
        # ta sama trasa drugi raz: nic nie pyta od nowa
        n = dict(st["ile"]); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert st["ile"].get("trasa") == n["trasa"] and st["ile"]["dane"] <= n["dane"] + 6 and st["ile"]["ceny"] == n["ceny"], (n, st["ile"]); assert not st["obce"]; c.close()
    # Laax: na trasie nie ma stacji z ceną, ale zjazd do Feldkirch się opłaca względem średniej
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=LA, zPrzejazdu=True); q.wait_for_selector(".m-por"); cisza(q, st); assert "drożej o" in tx(q, ".m-por") and "średnio" in tx(q, ".m-por") and q.locator(".naj").count() == 1; foto(q, "390-15-laax"); q.click("#m-uchwyt"); q.click("[data-uk=CH]"); assert q.evaluate("window.uzyte") == [1.754, "CHF", "Szwajcaria, średnia z tygodnia"]; c.close(); print("trasa ok")

    # ---------- trasa przez punkty ----------
    S10 = "/tmp/shots10/"; os.makedirs(S10, exist_ok=True); f10 = lambda q, n: (q.wait_for_timeout(600), q.screenshot(path=f"{S10}{n}.png"))
    def dlugo(q, x, y, dy=0, ms=650):
        cd = c.new_cdp_session(q); cd.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(4 if dy else 0): q.wait_for_timeout(30); cd.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y + dy * (i + 1) / 4}]})
        q.wait_for_timeout(ms); cd.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); q.wait_for_timeout(150)
    def dodaj(q, n): q.locator("#m-dodaj").click(); q.wait_for_selector("#m-q"); q.locator(".m-gotowe .chip", has_text=n).first.click(); q.wait_for_selector("#m-google")
    G = lambda q, s="#m-google": {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(q.get_attribute(s, "href")).query).items()}
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); st["prosto"] = 1; otworz(q, rodzaj="p", cel=SO, zPrzejazdu=True); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); km0 = int(re.match(r"\d+", tx(q, "#m-h"))[0]); assert G(q) == {"api": "1", "origin": "47.141,9.5209", "destination": "46.9655,11.0076", "travelmode": "driving"}, G(q); f10(q, f"{w}-1-bez-punktow")
        q.click("#m-dodaj"); assert "Przez co jedziesz?" in tx(q, "#m-nag"); f10(q, f"{w}-2-wybor"); boki(q, "przez"); q.click("[data-wstecz]"); dodaj(q, "Laax"); cisza(q, st); assert int(re.match(r"\d+", tx(q, "#m-h"))[0]) > km0 and tx(q, "#m-punkty b") == "Laax" and G(q)["waypoints"] == "46.8208,9.265"; assert q.locator(".m-punkt").count() == 1; znaki(q); boki(q, "1 punkt"); f10(q, f"{w}-3-jeden")
        # nowy punkt trafia między właściwe miejsca, nie na koniec
        for n in ("Bludenz", "St. Anton", "Feldkirch", "Innsbruck"): dodaj(q, n)
        cisza(q, st); assert tx(q, "#m-punkty b") == "Laax, Feldkirch, Bludenz, St. Anton, Innsbruck", tx(q, "#m-punkty b"); assert not q.is_visible("#m-dodaj"); assert q.locator(".m-tablica").bounding_box()["height"] < 125; assert len(G(q)["waypoints"].split("|")) == 3 and "Google przyjmuje najwyżej 3 punkty, pominięto: " in tx(q, ".m-google") and "Innsbruck" in tx(q, ".m-google"); znaki(q); boki(q, "5 punktów"); f10(q, f"{w}-4-piec")
        # stacja: przez nią do celu, z punktami za nią
        q.evaluate("document.querySelector('.pylon [data-s]').click()"); q.wait_for_selector(".m-cena"); assert "Nawiguj przez tę stację do celu" in tx(q); g = G(q, ".acts a.btn"); assert len(g["waypoints"].split("|")) == 3 and g["destination"] == "46.9655,11.0076" and "pominięto" in tx(q); boki(q, "stacja przez"); f10(q, f"{w}-5-stacja"); q.click("[data-wstecz]")
        q.click("#m-punkty"); q.wait_for_selector("ol.m-lista"); assert q.locator("ol.m-lista li").count() == 5 and "Najwyżej 5 punktów" in tx(q); assert q.evaluate("[...document.querySelectorAll('ol.m-lista button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44})"); boki(q, "lista punktów"); f10(q, f"{w}-6-lista")
        q.click("[data-wyzej='1']"); assert q.evaluate("document.activeElement.dataset.nizej") == "0" and tx(q, "#m-punkty b").startswith("Feldkirch, Laax") and "Feldkirch: punkt 1 z 5" in q.text_content("#m-stan"); q.click("[data-usun='1']"); assert q.locator("ol.m-lista li").count() == 4 and "Usunięto punkt: Laax" in q.text_content("#m-stan"); cisza(q, st)
        # zamknięcie i ponowne otwarcie zachowuje punkty; zamiana kierunku odwraca; nowy cel czyści
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.wait_for_selector("#m-google"); assert tx(q, "#m-punkty b") == "Feldkirch, Bludenz, St. Anton, Innsbruck"; q.click("#m-odwroc"); assert tx(q, "#m-punkty b") == "Innsbruck, St. Anton, Bludenz, Feldkirch"; q.click("#m-odwroc"); cisza(q, st)
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); otworz(q, rodzaj="p", cel=SO, zPrzejazdu=True); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert "Innsbruck" in tx(q, "#m-punkty b"); q.evaluate("document.querySelector('.pylon [data-s]').click()"); q.click("#m-uzyj"); q.wait_for_selector("#mapa", state="detached"); assert q.evaluate("window.uzyte[3]") > km0
        otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); q.click("[data-szukaj=cel]"); q.click("text=Laax"); q.wait_for_selector("#m-google"); assert not q.is_visible("#m-punkty") and "waypoints" not in G(q)
        assert not st["obce"], st["obce"]; c.close()
        # przytrzymanie: przesunięcie i krótki dotyk nie otwierają wyboru
        c, q, st = telefon(w, h); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); y = q.locator(".m-gora").bounding_box(); y = int(y["y"] + y["height"]) + 70
        dlugo(q, w // 2, y, dy=40); assert q.locator(".m-tedy").count() == 0; dlugo(q, w // 2, y, ms=80); assert q.locator(".m-tedy").count() == 0
        if q.locator(".m-cena").count(): q.click("[data-wstecz]")
        q.wait_for_timeout(700); X = q.evaluate("y=>{for(let i=60;i<innerWidth-60;i+=5)if(document.elementFromPoint(i,y).tagName==='CANVAS'&&document.elementFromPoint(i-12,y).tagName==='CANVAS')return i}", y); dlugo(q, X, y); assert q.locator(".m-tedy").count() == 1; f10(q, f"{w}-7-przytrzymanie"); q.click(".m-tedy button"); q.wait_for_function("document.querySelector('#m-punkty b').textContent==='Nenzing <i>'"); assert q.locator("#mapa b i").count() == 0; cisza(q, st); assert G(q)["waypoints"].count("|") == 0; q.click("[data-tryb=okolica]"); q.wait_for_timeout(600); dlugo(q, w // 2, y); assert q.locator(".m-tedy").count() == 0; c.close()
        # wklejony link: z przeciągniętym punktem, skrócony, bez trasy
        c, q, st = telefon(w, h); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.fill("#m-q", "https://maps.app.goo.gl/AbC123"); q.wait_for_selector("text=Skróconego linku nie da się"); f10(q, f"{w}-8-skrocony"); boki(q, "skrócony"); q.fill("#m-q", "https://www.google.com/maps/place/Praga"); q.wait_for_selector("text=nie ma trasy, którą")
        q.fill("#m-q", "Trasa: https://www.google.com/maps/dir/47.141,9.5209/Bludenz,+Austria/Praga/@47.1,9.9,9z/data=!3m1!4b1!4m17!4m16!1m5!3m4!1m2!1d9.65!2d47.22!3s0x1:0x2!1m5!1m1!1s0x3:0x4!2m2!1d9.8222!2d47.1536!1m2!1m1!1s0x5:0x6!3e0?hl=pl"); q.wait_for_selector("#m-google"); q.wait_for_function("document.querySelector('#m-punkty b').textContent==='Nenzing <i>, Bludenz'"); assert tx(q, "#m-skad") == "Vaduz" and tx(q, "#m-cel") == "Praga" and {"47.22,9.65", "47.1536,9.8222"} <= set(G(q)["waypoints"].split("|")), G(q); cisza(q, st); boki(q, "link"); f10(q, f"{w}-9-link")
        q.wait_for_selector(".m-droga"); st_ = G(q); assert "Po drodze" in tx(q, ".m-google") and "Austria" not in tx(q, ".m-google"), st_; assert not st["obce"]; c.close()
    c, q, st = telefon(320, 640, jez="de-AT"); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("#m-google"); dodaj(q, "Feldkirch"); dodaj(q, "Bludenz"); cisza(q, st); assert "In Google Maps öffnen" in tx(q) and not re.search("[ąćęłńśźż]", tx(q)); boki(q, "de przez"); f10(q, "de-320-dwa"); q.click("#m-punkty"); boki(q, "de lista"); f10(q, "de-320-lista"); c.close(); print("przez punkty ok")

    # ---------- długa trasa: Praga i dalej Warszawa ----------
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.fill("#m-q", "Pra"); q.wait_for_selector("#m-ql .row"); assert "<img" in tx(q, "#m-ql") and q.locator("#m-ql img").count() == 0; foto(q, "390-20-szukanie"); q.press("#m-q", "Enter"); q.wait_for_selector(".m-droga"); cisza(q, st)
    L = lambda: [x.replace("\u00a0", " ") for x in q.locator(".m-droga [data-p]").all_inner_texts()]
    x = L(); assert "Rankweil, Austria, 1,599 €" in x[0] and not any("Niemcy" in y for y in x), x; assert all(k in tx(q) for k in ("Liechtenstein", "Austria", "Niemcy", "Czechy"))
    q.click("[data-szukaj=cel]"); q.fill("#m-q", "Warsz"); q.wait_for_selector("#m-ql .row"); q.click("#m-ql .row >> nth=0"); q.wait_for_function("document.querySelector('.m-droga')?.innerText.includes('Polska')"); cisza(q, st); x = L(); assert "Rankweil" in x[0] and "Tank ONO" in x[-2] and "Czechy, zwykle tanio, " in x[-2] and "objazd" in x[-2] and "średnia w kraju 1,54 €" in x[-2] and "ok. " in x[-2] and not any("Niemcy" in y for y in x) and "Polska" in x[-1] and "średnia w kraju 1,30 €" in x[-1] and re.search("Auchan|Carrefour", x[-1]), x
    # nawigacja prowadzi przez tanie stacje z planu; jedno zapytanie o objazdy na trasę, najwyżej 100 współrzędnych
    assert "Tank ONO" in tx(q, ".m-google") and st["ile"]["tabela"] <= 5, (tx(q, ".m-google"), st["ile"]); assert all(u.count(";") < 100 for k, u in st["url"] if k == "tabela")
    # stacje bez cen: trzy grupy w kolejności jazdy, stacja przy autostradzie nazwana, tanie nie z jednego miasta
    B4 = lambda k: [x.replace("\u00a0", " ") for x in q.locator(f"[data-g4={k}] .row").all_inner_texts()]; kmy = lambda l: [int(re.search(r"km (\d+)", x)[1]) for x in l]
    assert q.locator(".m-bez h4").all_inner_texts() == ["Lekki zjazd, zwykle tanio", "Przy samej trasie", "Lekki zjazd"][:q.locator(".m-bez h4").count()] and tx(q, ".m-bez").count("nie aktualna cena") == 1 and "pylon" not in tx(q)
    T4, P4 = B4("t"), B4("p"); assert len(T4) <= 4 and sum("Tank ONO" in x for x in T4) == 2 and sum("Wrocław" in x or "Auchan" in x for x in T4) <= 2 and all("objazd" in x or "po drodze" in x for x in T4) and not any("objazd ok." in x for x in T4), T4; assert 2 <= len(P4) <= 4 and kmy(T4) == sorted(kmy(T4)) and kmy(P4) == sorted(kmy(P4)), P4
    q.click("[data-wg=t]"); assert len(B4("t")) > len(T4) and set(T4) <= set(B4("t")) and q.evaluate("document.activeElement.matches('[data-g4=t] .row')")
    while q.locator("[data-wg=p]").count(): q.click("[data-wg=p]")
    assert any("Shell" in x and "autostrada, zwykle drogo" in x for x in B4("p")), B4("p"); q.click("[data-tt='1']"); assert q.locator("[data-g4=p]").count() == 0 and q.locator("[data-g4=t]").count() == 1 and q.evaluate("document.activeElement.dataset.tt") == "1"; q.click("[data-tt='0']")
    q.locator("[data-g4=p] .row", has_text="autostrada").first.click(); q.wait_for_selector(".m-ocena"); assert "Zwykle drogo" in tx(q, ".m-ocena") and "przy autostradzie" in tx(q, ".m-ocena") and "Kilometr" in tx(q) and not q.is_visible("#m-cena") and q.is_visible("#m-zm"); assert wys(q) > 200; boki(q, "droga"); q.click("[data-wstecz]"); q.evaluate("document.querySelector('#m-tresc').scrollTop=0"); q.click("#m-uchwyt"); q.click("#m-uchwyt"); q.wait_for_timeout(400)
    assert re.search(r"ok\. \d+ €", tx(q, ".m-suma")) and "3 postoje" in tx(q, ".m-suma"); assert q.locator(".m-postoj").count() >= 1; znaki(q); foto(q, "390-21-warszawa"); q.locator(".m-postoj").last.click(); q.wait_for_timeout(400); assert "Polska" in q.evaluate("document.activeElement.innerText") and q.locator("#m-x").bounding_box()["y"] == 10 and q.locator(".m-droga [data-p]").last.bounding_box()["y"] < 700; foto(q, "390-22-warszawa-plan"); boki(q, "warszawa")
    # auto: suwak i pola zmieniają plan i zostają w telefonie
    s0 = tx(q, ".m-suma"); q.click(".m-auto summary"); q.focus("#m-jest"); q.keyboard.press("End"); q.wait_for_function("s=>document.querySelector('.m-suma').innerText.replaceAll('\u00a0',' ')!==s", arg=s0); assert "w nim 50 l" in tx(q, ".m-auto summary"); q.fill("#m-bak", "60"); q.press("#m-bak", "Tab"); q.fill("#m-l100", "6,5"); q.press("#m-l100", "Tab"); assert "Bak 60 l, w nim 50 l, pali 6,5 l/100 km" in tx(q, ".m-auto summary"); assert q.locator(".m-auto[open]").count() == 1; foto(q, "390-23-auto"); assert q.evaluate("JSON.parse(localStorage['paliwo.mapa']).bak") == 60
    q.fill("#m-bak", "12"); q.press("#m-bak", "Tab"); q.fill("#m-l100", "30"); q.press("#m-l100", "Tab"); q.wait_for_selector("text=Z tym bakiem nie da się"); q.click("#m-uchwyt"); q.click("#m-odwroc"); q.wait_for_function("document.querySelector('#m-skad').textContent==='Warszawa'"); assert not st["obce"]; c.close(); print("plan ok")
    c, q, st = telefon(320, 640); otworz(q, rodzaj="d", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); foto(q, "320-21-warszawa"); q.click("#m-uchwyt"); foto(q, "320-22-warszawa-plan"); boki(q, "warszawa 320"); c.close()

    # ---------- Włochy: ceny z danych, 600 stacji ----------
    DATA = f"{int(przed(3)[8:])} {MIES[int(przed(3)[5:7]) - 1]}"
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); otworz(q, rodzaj="p", dom=MD); q.wait_for_selector(".naj"); cisza(q, st); z = tx(q, ".naj"); assert "Q8" in z and "1,609 € za litr" in z and "cena z " + DATA in z, z
        assert not st["ile"].get("ceny") and not st["ile"].get("osm"), st["ile"]; assert tx(q, ".pylon").count("1,619 €") == 1, "ta sama stacja dwa razy"; assert "1,399" not in tx(q); assert 8 <= znaki(q) <= 60; boki(q, "mediolan"); foto(q, f"{w}-25-mediolan")
        # płynność: przesuwanie i przybliżanie przy setkach stacji
        ms = q.evaluate("""async()=>{let naj=0,p=performance.now(),on=1;const f=()=>{const n=performance.now();naj=Math.max(naj,n-p);p=n;on&&requestAnimationFrame(f)};requestAnimationFrame(f);const m=document.querySelector('#mapa canvas');for(let i=0;i<12;i++){m.dispatchEvent(new WheelEvent('wheel',{deltaY:i<6?-120:120,clientX:180,clientY:160,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,90))}await new Promise(r=>setTimeout(r,900));on=0;return naj}"""); print("najdłuższa klatka", round(ms), "ms")
        cisza(q, st); q.click(".naj button"); q.wait_for_selector(".m-cena"); assert "MIMIT, cena z " in tx(q, ".m-cena"); boki(q, "stacja IT"); q.click("[data-wstecz]"); c.close()
    # stara cena: stacja jest, ceny nie ma
    c, q, st = telefon(); otworz(q, rodzaj="p", dom={"n": "Tu", "lat": 45.4702, "lng": 9.2104}); q.wait_for_selector(".naj"); cisza(q, st); assert "Eni Vecchia" not in tx(q) and q.locator(".m-bez").count() == 0; c.close()
    # w trasie: ranking i plan z włoskimi cenami
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=MD); q.wait_for_selector(".m-droga, .m-suma"); cisza(q, st); assert "MIMIT" in tx(q, ".zrodla") and "Włochy" in tx(q) and q.locator(".stacja").count() == 4 and "objazd" in tx(q, ".pylon"); print("mediolan:", tx(q, "section").replace("\n", " | ")[:260], "||", [x.replace("\n", " | ") for x in q.locator(".stacja").all_inner_texts()]); znaki(q); boki(q, "trasa mediolan"); foto(q, "390-26-mediolan-trasa"); c.close(); print("włochy ok")

    # ---------- de i en ----------
    for jez, kod, Z in (("de-AT", "de", ("Günstig in der Nähe", "Am günstigsten mit Umweg", "Tankplan", "1,609 € pro Liter")), ("en-GB", "en", ("Cheapest nearby", "Cheapest including detour", "Fuel plan", "€1.609 per litre"))):
        for w, h in ((390, 844), (320, 640)):
            f = lambda n: (foto(q, f"{kod}-{w}-{n}"), boki(q, f"{kod} {n}")); c, q, st = telefon(w, h, jez=jez); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector(".naj"); cisza(q, st); assert Z[0] in tx(q, "#m-nag"); f("1-okolica"); q.click(".naj button"); q.wait_for_selector(".m-cena"); f("2-stacja"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200)
            otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); assert Z[1] in tx(q) and Z[2] in tx(q); f("3-trasa"); q.click("#m-uchwyt"); f("4-plan"); q.evaluate("document.querySelector('#m-tresc').scrollTop=9999"); f("5-dol"); q.evaluate("document.querySelector('.m-auto').open=true;document.querySelector('.m-auto').scrollIntoView()"); f("6-auto"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200)
            otworz(q, rodzaj="p", dom=MD); q.wait_for_selector(".naj"); cisza(q, st); print(kod, tx(q, ".naj").replace("\n", " | ")); f("7-mediolan"); q.click("#m-uchwyt"); f("8-mediolan-lista"); assert not re.search("[ąćęłńśźż]", tx(q)), "polski tekst"; assert not st["obce"]; c.close()
    print("języki ok")

    # ---------- cena z pylonu w Vaduz ----------
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector(".naj"); cisza(q, st); q.evaluate("document.querySelector('#m-uchwyt').click()"); q.wait_for_timeout(300); V = q.locator(".m-bez .row", has_text="Shell"); V.first.click(); q.wait_for_selector(".m-ocena"); assert "Zwykle drogo" in tx(q, ".m-ocena") and not q.is_visible("#m-cena"); q.click("#m-zm"); assert q.is_visible("#m-cena") and q.evaluate("document.activeElement.id") == "m-cena"; assert "Liechtenstein" in tx(q, "#m-nag") and q.input_value("#m-cu") == "CHF" and "średnia" in tx(q, "#m-tresc .kraj") and q.locator(".m-cena").count() == 0 and q.locator("#m-uzyj").count() == 0; foto(q, f"{w}-30-pylon"); boki(q, "pylon")
        q.fill("#m-cena", "17"); q.press("#m-cena", "Enter"); assert "np. 1,789" in tx(q, "#m-cb"); q.fill("#m-cena", "1459"); q.press("#m-cena", "Enter"); q.wait_for_selector(".m-cena.moja"); y = tx(q, ".m-cena"); assert "1,561 € za litr" in y and "Twoja cena z pylonu, dziś o" in y and "1,459 CHF" in y, y; foto(q, f"{w}-31-moja"); boki(q, "moja")
        q.click("[data-wstecz]"); assert "Shell" in tx(q, ".naj") and "Twoja cena, dziś" in tx(q, ".naj") and "1,46 CHF" in tx(q, ".naj") and q.locator(".m-znak.moja.tania").count() == 1; foto(q, f"{w}-32-moja-lista")
        # wraca po ponownym otwarciu z datą; następnego dnia mówi, że nie jest dzisiejsza
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); q.evaluate("Date.now=(f=>()=>f()+864e5*2)(Date.now)"); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector("text=Twoja cena, sprzed 2 dni"); q.wait_for_selector("text=Diskont Rankweil"); cisza(q, st); assert "Shell" not in tx(q, ".naj"), "stara cena nie wygrywa z dzisiejszą"
        q.locator(".stacja", has_text="Shell").filter(has_text="Twoja").locator("button").click(); q.click("#m-uzyj"); u = q.evaluate("window.uzyte"); assert u[0] == 1.459 and u[1] == "CHF" and "Vaduz, sprzed 2 dni" in u[2], u; otworz(q, rodzaj="p"); q.locator(".stacja", has_text="Twoja").locator("button").click(); q.click("#m-us"); q.wait_for_selector(".m-cena", state="detached"); assert q.is_visible("#m-zm") and not q.is_visible("#m-cena"); c.close()
    print("własna cena ok")

    # ---------- każda usługa psuje się osobno ----------
    c, q, st = telefon(); st["zle"] = {"osm", "dane"}; otworz(q, rodzaj="p"); q.wait_for_selector("text=Nie udało się pobrać listy stacji."); q.wait_for_selector(".naj"); n = st["ile"]["osm"]; q.wait_for_timeout(1500); assert st["ile"]["osm"] == n == 2, "bez samego ponawiania"; st["zle"] = set(); q.evaluate("document.querySelector('[data-znow=osm]').click()"); q.wait_for_selector("text=Nie udało się pobrać listy stacji.", state="detached"); q.wait_for_selector(".m-bez"); c.close()
    c, q, st = telefon(); st["zle"] = {"tlo"}; otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert "Tło mapy się nie wczytało" in tx(q) and q.locator(".m-znak.tania").count() == 1; foto(q, "390-40-bez-tla"); c.close()
    c, q, st = telefon(); st["zle"] = {"ceny"}; otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Nie udało się pobrać cen stacji."); cisza(q, st); assert re.match(r"1\d\d km", tx(q, "#m-h")) and "Austria" in tx(q) and "1,635 € za litr" in tx(q) and "Bez cen na żywo" in tx(q) and q.locator(".m-znak").count() == 0; foto(q, "390-41-bez-cen"); q.click("[data-tryb=okolica]"); q.wait_for_selector("[data-znow=ceny]"); assert "średni" in tx(q).lower(); st["zle"] = set(); q.click("[data-znow=ceny]"); q.wait_for_selector(".naj"); c.close()
    c, q, st = telefon(); st["zle"] = {"trasa"}; otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Nie udało się policzyć trasy"); assert st["ile"]["trasa"] == 2 and "Austria" in tx(q); foto(q, "390-42-bez-trasy"); st["zle"] = set(); q.click("[data-znow=trasa]"); q.wait_for_selector("text=Najtaniej z objazdem"); c.close()
    c, q, st = telefon(); st["zle"] = {"tabela", "kurs"}; otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=objazd ok."); cisza(q, st); assert "1,780 CHF za litr" in tx(q) and "€ za litr" in tx(q, ".naj"); c.close()
    c, q, st = telefon(); st["zle"] = {"photon", "meteo"}; otworz(q, rodzaj="p", cel=SO); q.click("[data-szukaj=skad]"); q.fill("#m-q", "Praga"); q.wait_for_selector("text=Nie udało się wyszukać miejsca"); assert q.is_visible("text=Tu, gdzie jestem"); c.close()
    # dane z GitHuba nie odpowiadają: stacje z Overpass, w trasie też; we Włoszech uczciwie, że cen brak
    c, q, st = telefon(); st["zle"] = {"dane"}; otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert "Bez cen na żywo" in tx(q) and st["ile"]["osm"] >= 1 and "Nie udało się pobrać" not in tx(q); q.click("[data-tryb=okolica]"); q.wait_for_selector(".m-bez"); cisza(q, st); assert "Nie udało się pobrać" not in tx(q); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200)
    otworz(q, rodzaj="p", dom=MD); q.wait_for_selector("text=Nie udało się pobrać cen stacji."); cisza(q, st); assert q.locator(".naj").count() == 0 and "Włochy" in tx(q); foto(q, "390-45-mediolan-bez-danych"); st["zle"] = set(); q.evaluate("document.querySelector('[data-znow=osm]').click()"); q.wait_for_selector(".naj"); assert "Nie udało się" not in tx(q); c.close()
    # bez biblioteki mapy (albo bez WebGL) lista działa
    c, q, st = telefon(320, 640); c.route("**/lib/maplibre-gl-*.js", lambda r: r.abort()); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); assert "lista działa bez niej" in tx(q); q.click(".naj button"); q.wait_for_selector(".m-cena"); q.click("[data-wstecz]"); q.click("[data-tryb=trasa]"); q.click("text=Sölden"); q.wait_for_selector("text=Najtaniej z objazdem"); foto(q, "320-43-bez-mapy"); c.close()
    # bez internetu: ostatnie ceny z datą; po powrocie sieci świeże
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); q.reload(); q.evaluate("history.replaceState(null,'')"); q.evaluate("Date.now=(f=>()=>f()+864e5)(Date.now)"); st["zle"] = {"ceny", "osm", "dane", "tlo", "kurs"}; q.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>!window.off,configurable:true});window.off=1"); otworz(q, rodzaj="p"); q.wait_for_selector("text=Brak internetu"); q.wait_for_selector(".pylon"); assert "cena wczoraj o" in tx(q, ".naj") and "otwarte" not in tx(q, ".pylon"); foto(q, "390-44-offline"); st["zle"] = set(); q.evaluate("window.off=0;dispatchEvent(new Event('online'))"); q.wait_for_function("document.querySelector('.naj')&&!document.querySelector('#m-tresc').innerText.includes('wczoraj')&&!document.querySelector('#m-tresc').innerText.includes('Brak internetu')"); c.close(); print("awarie ok")

    # ---------- tekst 200%, mniej ruchu, szeroki ekran ----------
    c, q, st = telefon(320, 640, reduced_motion="reduce"); q.evaluate("document.documentElement.style.fontSize='200%'"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); foto(q, "320-50-200proc"); assert q.evaluate("[...document.querySelectorAll('.m-nad>button')].every(b=>getComputedStyle(b).visibility==='hidden'||b.getBoundingClientRect().top>=document.querySelector('.m-gora').getBoundingClientRect().bottom)"); boki(q, "200% trasa"); q.evaluate("document.querySelector('#m-uchwyt').click()"); foto(q, "320-51-200proc-plan"); q.click("[data-tryb=okolica]"); q.wait_for_selector(".naj"); cisza(q, st); boki(q, "200% okolica"); foto(q, "320-52-200proc-okolica"); q.click(".naj button"); foto(q, "320-53-200proc-stacja"); boki(q, "200% stacja"); q.click("[data-wstecz]"); q.click("[data-tryb=trasa]"); q.click("#m-uchwyt"); q.click("[data-szukaj=cel]"); boki(q, "200% szukanie"); assert q.evaluate("getComputedStyle(document.querySelector('#m-ark')).transitionDuration") in ("0s", "0.24s"); c.close()
    c, q, st = telefon(1280, 800, dpr=1); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); foto(q, "1280-komputer"); boki(q, "1280"); q.keyboard.press("Tab"); c.close()
    # szybkie zmiany celu: zostaje tylko ostatni
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=SO); q.click("[data-szukaj=cel]"); q.click("text=Laax"); q.click("[data-szukaj=cel]"); q.click("text=Feldkirch >> nth=0"); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert tx(q, "#m-cel") == "Feldkirch" and int(re.match(r"\d+", tx(q, "#m-h"))[0]) < 20; c.close()
    # palec: przeciągnięcie listy w górę rozwija arkusz, w dół z samej góry zwija
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); cd = c.new_cdp_session(q)
    def palec(y0, y1):
        cd.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 190, "y": y0}]})
        for i in range(1, 9): cd.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 190, "y": y0 + (y1 - y0) * i / 8}]}); q.wait_for_timeout(16)
        cd.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); q.wait_for_timeout(400)
    palec(700, 330); assert wys(q) > 700 and q.locator(".m-cena").count() == 0; palec(300, 620); assert wys(q) < 500; c.close(); print("dostępność ok")
    # Tank ONO w Brnie: oznaczone jako tanie mimo braku ceny, po wpisaniu ceny zwykły pylon
    c, q, st = telefon()
    q.evaluate("async()=>{const {mapa}=await import('./mapa.js');mapa({dom:{n:'Brno',lat:49.16,lng:16.62},rodzaj:'p'})}"); q.wait_for_selector(".m-znak.znana")
    cisza(q, st); assert q.locator(".m-znak.znana", has_text="Tank ONO").count() == 2 and "Brno-Slatina" in tx(q) and "Popovice, Brno" in tx(q), tx(q); assert tx(q, "#m-h") == "Bez cen na żywo" and q.locator(".m-bez h4").all_inner_texts() == ["Zwykle tanio", "Przeciętnie", "Zwykle drogo"] and "MONO" in tx(q, "[data-g4=p]") and "Shell" in tx(q, "[data-g4=z]") and "pylon" not in tx(q); znaki(q); boki(q, "brno"); q.screenshot(path="/tmp/shots10/brno.png")
    q.locator("#m-tresc .row", has_text="Brno-Slatina").click(); q.wait_for_selector(".m-ocena.tanio"); assert q.get_attribute(".m-sprawdz", "href") == "https://www.google.com/maps/search/?api=1&query=Tank%20ONO%2049.18328%2C16.67364" and q.get_attribute(".m-sprawdz", "rel") == "noopener noreferrer"; assert "Zwykle tanio" in tx(q, ".m-ocena") and not q.is_visible("#m-cena"); q.click("#m-zm"); q.screenshot(path="/tmp/shots10/brno2.png")
    q.fill("#m-cena", "35,90"); q.click("#m-form .pri"); q.wait_for_function("document.querySelector('.m-cena')?.innerText.includes('CZK')"); q.wait_for_timeout(700); q.screenshot(path="/tmp/shots10/brno3.png"); c.close(); print("ono ok")
    print("errs", errs); assert not errs; b.close()
