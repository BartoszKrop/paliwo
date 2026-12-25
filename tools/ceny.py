"""Średnie ceny paliw w krajach (EUR za litr, z podatkami) → ceny.json. Źródło: Komisja Europejska, Weekly Oil Bulletin."""
import csv, io, json, sys, urllib.request
URL = "https://raw.githubusercontent.com/datasets/eu-fuel-prices/main/data/fuel-prices.csv"
KRAJE = ["AT", "DE", "CZ", "PL", "SK", "IT", "SI", "HU", "HR", "FR", "NL", "BE", "LU", "DK", "SE", "ES"]
txt = open(sys.argv[1]).read() if len(sys.argv) > 1 else urllib.request.urlopen(URL, timeout=120).read().decode()
out = {}
for r in csv.DictReader(io.StringIO(txt)):
    try: p, d = float(r["petrol_with_tax"]), float(r["diesel_with_tax"])
    except ValueError: continue
    if r["country_code"] in KRAJE and 0.5 < p < 5 and 0.5 < d < 5: out[r["country_code"]] = {"od": r["date"], "p": p, "d": d}
assert len(out) >= 12, out
json.dump({"kraje": {k: out[k] for k in KRAJE if k in out}}, open("ceny.json", "w"), separators=(",", ":"))
print(open("ceny.json").read())
