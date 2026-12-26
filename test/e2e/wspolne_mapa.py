# Wspólna część testów mapy (mapa.py): zmyślony świat (stacje, trasy, tło mapy, dane), atrapy wszystkich usług sieciowych, przeglądarka i pomocnicy.
# telefon() daje (kontekst, strona, stan atrap); otworz(q, rodzaj=, cel=) otwiera mapę; cisza() czeka na koniec pytań; st["zle"] = usługi, które mają zawieść.
from playwright.sync_api import sync_playwright as P
import atexit, json, math, random, re, os, sys, subprocess, time, urllib.request, urllib.parse, datetime
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")); PORT = os.environ.get("PORT", "8125"); B = f"http://localhost:{PORT}/"; SH = os.environ.get("ZRZUTY", "/tmp/shots8/"); os.makedirs(SH, exist_ok=True)
serwer = None
try: urllib.request.urlopen(B + "mapa/mapa.js", timeout=2)
except Exception:
    serwer = subprocess.Popen([sys.executable, "-m", "http.server", PORT], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); atexit.register(serwer.terminate); time.sleep(1)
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

# ---------- przeglądarka i pomocnicy ----------
b = None; errs = []
def telefon(w=390, h=844, dpr=2, jez="pl-PL", **k):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, locale=jez, timezone_id="Europe/Berlin", has_touch=True, service_workers="block", **k); st = swiat(c); q = c.new_page(); q.set_default_timeout(9000)
    q.on("pageerror", lambda e: errs.append(str(e))); q.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errs.append(m.text)); q.goto(B + "proba.html"); st["c"] = c; return c, q, st
def otworz(q, **k):
    # zamknięcie cofa historię chwilę po zniknięciu okna; otwarcie w tej chwili zamknęłoby nową mapę
    q.wait_for_function("!document.querySelector('#mapa')&&!history.state?.mapa")
    q.evaluate("""async k=>{const {mapa}=await import('./mapa/mapa.js');document.querySelector('#o').focus();window.uzyte=null;window.lista=0;await mapa({dom:{n:'Vaduz',lat:47.141,lng:9.5209},uzyj:(...a)=>window.uzyte=a,lista:()=>window.lista++,...k})}""", k)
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
        b_ = q.evaluate("(()=>{const a=document.querySelector('#m-ark'),r=a.getBoundingClientRect();return Math.round(Math.min(r.height,a.parentNode.getBoundingClientRect().bottom-r.top))})()")
        if b_ == a and b_ == q.evaluate("parseFloat(document.querySelector('#m-ark').style.getPropertyValue('--h'))"): return b_
        a = b_; q.wait_for_timeout(120)
    return a
foto = lambda q, n: (q.wait_for_timeout(500), q.screenshot(path=f"{SH}{n}.png"))

SO = {"n": "Sölden", "lat": 46.9655, "lng": 11.0076, "kraj": "AT"}; LA = {"n": "Laax", "lat": 46.8208, "lng": 9.265, "kraj": "CH"}; WA = {"n": "Warszawa", "lat": 52.2297, "lng": 21.0122, "kraj": "PL"}; MD = {"n": "Mediolan", "lat": 45.4642, "lng": 9.19, "kraj": "IT"}; PR = {"n": "Praga", "lat": 50.0755, "lng": 14.4378, "kraj": "CZ"}

def uruchom(przypadki):
    """przypadki = {nazwa: funkcja}; bez argumentów wszystkie, inaczej te, których nazwy podano"""
    global b
    wyb = sys.argv[1:] or list(przypadki); zle = [n for n in wyb if n not in przypadki]
    if zle: sys.exit(f"nie ma: {', '.join(zle)}; są: {', '.join(przypadki)}")
    with P() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for n in wyb:
            t0 = time.time(); przypadki[n]()
            for c in b.contexts: c.close()
            print(f"{n} ok, {time.time() - t0:.0f} s", flush=True)
        print("errs", errs); assert not errs; b.close()
