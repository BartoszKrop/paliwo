"""Średnie ceny paliw w krajach (EUR za litr, z podatkami) → ceny.json. Źródło: Komisja Europejska, Weekly Oil Bulletin."""
import csv, io, json, os, sys, urllib.request
URL = "https://raw.githubusercontent.com/datasets/eu-fuel-prices/main/data/fuel-prices.csv"
KRAJE = ["AT", "DE", "CZ", "PL", "SK", "IT", "SI", "HU", "HR", "FR", "NL", "BE", "LU", "DK", "SE", "ES"]
txt = open(sys.argv[1]).read() if len(sys.argv) > 1 else urllib.request.urlopen(URL, timeout=120).read().decode()
out = {}
for r in csv.DictReader(io.StringIO(txt)):
    try: p, d = float(r["petrol_with_tax"]), float(r["diesel_with_tax"])
    except ValueError: continue
    if r["country_code"] in KRAJE and 0.5 < p < 5 and 0.5 < d < 5: out[r["country_code"]] = {"od": r["date"], "p": p, "d": d}
assert len(out) >= 12, out
# Liechtenstein i Szwajcaria (CHF): OpenVan.camp, CC BY 4.0. Gdy nie odpowiada, zostają poprzednie.
stare = json.load(open("ceny.json"))["kraje"] if os.path.exists("ceny.json") else {}
for k in ("LI", "CH"):
    if k in stare: out[k] = stare[k]
if len(sys.argv) < 2:
    try:
        q = urllib.request.Request("https://openvan.camp/api/fuel/prices?source=github.com/BartoszKrop/paliwo", headers={"User-Agent": "paliwo/1.0 (+https://github.com/BartoszKrop/paliwo)"})
        dane = json.load(urllib.request.urlopen(q, timeout=120))["data"]
        for k in ("LI", "CH"):
            x = dane[k]; p, d = float(x["prices"]["gasoline"]), float(x["prices"]["diesel"])
            assert x["currency"] == "CHF" and x.get("unit", "liter").startswith("lit") and 0.8 < p < 5 and 0.8 < d < 5, x
            out[k] = {"od": x["fetched_at"][:10], "p": round(p, 3), "d": round(d, 3), "cu": "CHF"}
    except Exception as e: print("OpenVan.camp:", repr(e))
json.dump({"kraje": {k: out[k] for k in KRAJE + ["LI", "CH"] if k in out}}, open("ceny.json", "w"), separators=(",", ":"))
print(open("ceny.json").read())
