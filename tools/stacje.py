"""Stacje i ich ceny z otwartych danych państwowych (FR, IT, ES, SI, HR) oraz same stacje z OpenStreetMap
(tam, gdzie państwo cen nie udostępnia). Wynik: kafelki 1 x 1 stopień w katalogu z argumentu.
Stacja: [lat, lng, nazwa, miejscowość, benzyna 95, diesel, dzień ceny] ; brak ceny = 0."""
import csv, io, json, math, os, sys, time, urllib.parse, urllib.request
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
UA = {"User-Agent": "paliwo/1.0 (https://github.com/BartoszKrop/paliwo)", "Accept": "*/*"}
def get(u, data=None, t=240):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, data=data, headers=UA), timeout=t) as r: return r.read()
        except Exception as e:
            err = e; time.sleep(15 * (i + 1))
    raise err
def f(x):
    try: v = float(str(x).replace(",", ".")); return v if math.isfinite(v) else 0
    except Exception: return 0
def c(x): v = f(x); return round(v, 3) if .6 < v < 4 else 0
def t(x): return " ".join(str(x or "").split())[:48]
def ladnie(x): x = t(x); return x.title() if x.isupper() else x

def fr():
    q = urllib.parse.urlencode({"select": "geom,ville,sp95_prix,e10_prix,gazole_prix,sp95_maj,e10_maj,gazole_maj"})
    for s in json.loads(get("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/exports/json?" + q)):
        g = s.get("geom") or {}
        yield g.get("lat"), g.get("lon"), "", ladnie(s.get("ville")), c(s.get("e10_prix")) or c(s.get("sp95_prix")), c(s.get("gazole_prix")), str(max(s.get(k) or "" for k in ("sp95_maj", "e10_maj", "gazole_maj")))[:10]
def it():
    def tab(n):
        s = get("https://www.mimit.gov.it/images/exportCSV/" + n).decode("utf-8", "replace").split("\n", 1)[1]
        return csv.DictReader(io.StringIO(s), delimiter="|" if s.split("\n", 1)[0].count("|") > 3 else ";", quoting=csv.QUOTE_NONE)
    p = {}
    for r in tab("prezzo_alle_8.csv"):
        k = {"Benzina": 0, "Gasolio": 1}.get((r.get("descCarburante") or "").strip()); v = c(r.get("prezzo"))
        if k is None or not v: continue
        d = (r.get("dtComu") or "").strip()[:10]; d = "-".join(reversed(d.split("/")))
        x = p.setdefault(r["idImpianto"], [0, 0, ""]); x[k] = min(x[k] or 9, v); x[2] = max(x[2], d)
    for r in tab("anagrafica_impianti_attivi.csv"):
        x = p.get(r["idImpianto"])
        if x: yield r.get("Latitudine"), r.get("Longitudine"), t(r.get("Bandiera")), ladnie(r.get("Comune")), *x
def es():
    j = json.loads(get("https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/"))
    d = "-".join(reversed(j["Fecha"][:10].split("/")))
    for s in j["ListaEESSPrecio"]:
        yield s["Latitud"], s["Longitud (WGS84)"], ladnie(s["Rótulo"]), ladnie(s["Municipio"]), c(s["Precio Gasolina 95 E5"]), c(s["Precio Gasoleo A"]), d
def si():
    u = "https://goriva.si/api/v1/search/?position=46.12,14.82&radius=200000&format=json"; dzis = time.strftime("%Y-%m-%d")
    while u:
        j = json.loads(get(u)); u = j.get("next")
        for s in j["results"]: yield s["lat"], s["lng"], t(s["name"]), "", c(s["prices"].get("95")), c(s["prices"].get("dizel")), dzis
def hr():
    j = json.loads(get("https://mzoe-gor.hr/data.json")); dzis = time.strftime("%Y-%m-%d")
    vrsta = {g["id"]: g.get("vrsta_goriva_id") for g in j["gorivos"]}; firma = {o["id"]: o["naziv"] for o in j["obvezniks"]}
    for s in j["postajas"]:
        x = [0, 0]
        for z in s.get("cjenici") or []:
            k = {1: 0, 2: 0, 7: 1, 8: 1}.get(vrsta.get(z["gorivo_id"])); v = c(z["cijena"])
            if k is not None and v: x[k] = min(x[k] or 9, v)
        a, b = f(s["lat"]), f(s["long"])
        if a < b: a, b = b, a # tam szerokość i długość bywają zamienione
        yield a, b, t(firma.get(s["obveznik_id"])).split(" d.")[0], ladnie(s.get("mjesto")), *x, dzis
def osm(k):
    if k == "DE": # cały kraj naraz przekracza limit czasu
        for land in "BW BY BE BB HB HH HE MV NI NW RP SL SN ST SH TH".split(): yield from osm("DE-" + land); time.sleep(5)
        return
    q = f'[out:json][timeout:200];area["{"ISO3166-2" if "-" in k else "ISO3166-1"}"="{k}"]["boundary"="administrative"]->.a;nwr["amenity"="fuel"]["access"!~"private|no"](area.a)->.f;nwr["highway"="services"](area.a)->.s;(nwr.f(around.s:120);nwr.f(area.a)(if:t["motorway"]=="yes"););out ids;.f out center tags;'
    for h in ("https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"):
        try: j = json.loads(get(h, urllib.parse.urlencode({"data": q}).encode())); assert len(j["elements"]) > 5; break
        except Exception as e: err = e
    else: raise err
    przy = {(e["type"], e["id"]) for e in j["elements"] if "tags" not in e}
    for e in j["elements"]:
        if "tags" not in e: continue
        g = e.get("center") or e; m = e.get("tags", {})
        yield g.get("lat"), g.get("lon"), t(m.get("brand") or m.get("name") or m.get("operator")), t(m.get("addr:city")), 0, 0, "", *([1] if (e["type"], e["id"]) in przy else [])

stan, kafle = {}, {}
stary = os.path.join(out, "stan.json"); stary = json.load(open(stary)) if os.path.exists(stary) else {}
for kraj, zrodlo in [("FR", fr), ("IT", it), ("ES", es), ("SI", si), ("HR", hr)] + [(k, lambda k=k: osm(k)) for k in ("LI", "CH", "AT", "DE", "CZ", "PL", "SK", "HU", "LU", "BE", "NL")]:
    p, byl = os.path.join(out, "kraj-" + kraj + ".json"), stary.get(kraj, {})
    try:
        if not byl.get("ceny") and byl.get("n") and byl.get("v") == 2 and not byl.get("blad") and byl["at"] > time.strftime("%Y-%m-%d", time.gmtime(time.time() - 7 * 86400)):
            stan[kraj] = byl; raise StopIteration # same stacje z mapy: raz na tydzień wystarczy
        w = [[round(f(a), 5), round(f(b), 5), *r] for a, b, *r in zrodlo()]
        w = [s for s in w if 27 < s[0] < 72 and -19 < s[1] < 35 and (s[4] or s[5] or not s[6])]
        if len(w) < (3 if kraj == "LI" else 60): raise ValueError(f"tylko {len(w)}")
        stan[kraj] = {"v": 2, "mop": sum(1 for s in w if len(s) > 7), "n": len(w), "ceny": sum(1 for s in w if s[4] or s[5]), "at": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "np": w[len(w) // 2]}
    except Exception as e: # źródło padło: zostają stacje z poprzedniego razu
        w = json.load(open(p)) if os.path.exists(p) else []
        if not isinstance(e, StopIteration): stan[kraj] = {**stary.get(kraj, {}), "n": len(w), "blad": f"{type(e).__name__}: {e}"[:200]}
    json.dump(w, open(os.path.join(out, "kraj-" + kraj + ".json"), "w"), ensure_ascii=False, separators=(",", ":"))
    for s in w: kafle.setdefault(f"{math.floor(s[0])}_{math.floor(s[1])}", []).append([*s[:7], kraj, *s[7:]])
for n in os.listdir(out):
    if n.startswith("k") and not n.startswith("kraj-"): os.remove(os.path.join(out, n))
for k, w in kafle.items(): json.dump(w, open(os.path.join(out, "k" + k + ".json"), "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(stan, open(os.path.join(out, "stan.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(stan, ensure_ascii=False, indent=1))
