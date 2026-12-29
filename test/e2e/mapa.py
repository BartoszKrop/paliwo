# Mapa paliw. Wszystko: python3 test/e2e/mapa.py; jeden przypadek: python3 test/e2e/mapa.py plan (nazwy funkcji niżej, można kilka).
# Nic nie wychodzi do sieci: atrapy są w wspolne_mapa.py. Serwer na porcie 8125 test włącza sam. Zrzuty: /tmp/shots8 (zmienne PORT, ZRZUTY).
import os, re
from wspolne_mapa import *

def google(q, przez=0):
    # każdy postój z planu i każdy punkt Przez jest w linku (do 9 punktów jeden link), „Ruszam stąd” ma te same punkty bez startu
    P = lambda sel: [{k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(h).query).items()} for h in q.eval_on_selector_all(sel, "l=>l.map(e=>e.href)")]
    l = P(".m-google > a[data-etap]"); r = P("#m-rusz")[0]; assert "origin" not in r and r["dir_action"] == "navigate" and r.get("waypoints") == l[0].get("waypoints") and r["destination"] == l[0]["destination"], (r, l)
    male = P(".m-gmale a"); assert all(len(x.get("waypoints", "|||").split("|")) <= 3 for x in male if x.get("waypoints")) and all(a["destination"] == b_["origin"] for a, b_ in zip(male, male[1:]))
    w = [x.get("waypoints", "").split("|") if x.get("waypoints") else [] for x in l]; n = q.locator(".m-droga [data-p]").count()
    assert len(l) == 1 and all(len(x) <= 9 for x in w) and sum(map(len, w)) + len(l) - 1 == n + przez, (w, n, przez); assert all(a["destination"] == b_["origin"] for a, b_ in zip(l, l[1:]))
    if n: assert re.match(rf"{n}\s\w+: ", q.locator(".m-google .m-gpod").first.inner_text()), tx(q, ".m-google")
    assert q.locator(".m-gbez").count() == 0, tx(q, ".m-google"); return l

def okolica():
    # w okolicy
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

def polozenie():
    # wrogie nazwy, brak zgody i zgoda na położenie, przycisk wstecz
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); q.evaluate("()=>{let b;while(b=document.querySelector('[data-wg=p]'))b.click()}"); assert "Bez nazwy <i>" in q.text_content("#m-tresc"), tx(q); assert q.locator("#mapa b b, #m-tresc .m i, #mapa img").count() == 0
    q.click("#m-tu"); q.wait_for_selector("text=Brak zgody na lokalizację"); assert q.locator(".naj").count() == 1; c.grant_permissions(["geolocation"]); c.set_geolocation({"latitude": 47.15812, "longitude": 9.82034}); q.click("#m-tu"); q.wait_for_function("document.querySelector('.naj')?.innerText.includes('Avanti Bludenz')"); assert "Twoje położenie" in tx(q) and "Brak zgody" not in tx(q); cisza(q, st); foto(q, "390-06-tu-jestem")
    assert all(re.search(r"latitude=\d+\.\d[05]00&longitude=\d+\.\d[05]00", u) for k, u in st["url"] if k == "ceny"), "do cen idzie tylko siatka 0,05 stopnia"
    q.click(".naj button"); q.wait_for_selector(".m-cena"); q.go_back(); q.wait_for_selector(".naj"); q.go_back(); q.wait_for_selector("#mapa", state="detached"); assert q.url.endswith("proba.html")
    otworz(q, rodzaj="p"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); assert q.url.endswith("proba.html") and q.evaluate("history.state") is None; c.close()

def trasa():
    # w trasie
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
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=LA, zPrzejazdu=True); q.wait_for_selector(".m-por"); cisza(q, st); assert "drożej o" in tx(q, ".m-por") and "średnio" in tx(q, ".m-por") and q.locator(".naj").count() == 1; foto(q, "390-15-laax"); q.click("#m-uchwyt"); q.click("[data-uk=CH]"); assert q.evaluate("window.uzyte") == [1.754, "CHF", "Szwajcaria, średnia z tygodnia"]; c.close()

def punkty():
    # trasa przez punkty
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
        cisza(q, st); assert tx(q, "#m-punkty b") == "Laax, Feldkirch, Bludenz, St. Anton, Innsbruck", tx(q, "#m-punkty b"); assert not q.is_visible("#m-dodaj"); assert q.locator(".m-tablica").bounding_box()["height"] < 125; assert "pominięto" not in tx(q, ".m-google") and "Etap 2: " in q.text_content(".m-gmale") and "Innsbruck" in tx(q, ".m-google"); google(q, 5); znaki(q); boki(q, "5 punktów"); f10(q, f"{w}-4-piec")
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
        c, q, st = telefon(w, h); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.fill("#m-q", "https://maps.app.goo.gl/AbC123"); q.wait_for_selector("text=Nie udało się otworzyć skróconego linku"); f10(q, f"{w}-8-skrocony"); boki(q, "skrócony"); q.fill("#m-q", "https://www.google.com/maps/place/Praga"); q.wait_for_selector("text=nie ma trasy, którą")
        q.fill("#m-q", "Trasa: https://www.google.com/maps/dir/47.141,9.5209/Bludenz,+Austria/Praga/@47.1,9.9,9z/data=!3m1!4b1!4m17!4m16!1m5!3m4!1m2!1d9.65!2d47.22!3s0x1:0x2!1m5!1m1!1s0x3:0x4!2m2!1d9.8222!2d47.1536!1m2!1m1!1s0x5:0x6!3e0?hl=pl"); q.wait_for_selector("#m-google"); q.wait_for_function("document.querySelector('#m-punkty b').textContent==='Nenzing <i>, Bludenz'"); assert tx(q, "#m-skad") == "Vaduz" and tx(q, "#m-cel") == "Praga" and {"47.22,9.65", "47.1536,9.8222"} <= set(G(q)["waypoints"].split("|")), G(q); cisza(q, st); boki(q, "link"); f10(q, f"{w}-9-link")
        q.wait_for_selector(".m-droga"); st_ = G(q); google(q, 2); assert "Po drodze" in tx(q, ".m-google") and "Austria" not in tx(q, ".m-google"), st_; assert not st["obce"]; c.close()
    c, q, st = telefon(320, 640, jez="de-AT"); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("#m-google"); dodaj(q, "Feldkirch"); dodaj(q, "Bludenz"); cisza(q, st); assert "In Google Maps öffnen" in tx(q) and not re.search("[ąćęłńśźż]", tx(q)); boki(q, "de przez"); f10(q, "de-320-dwa"); q.click("#m-punkty"); boki(q, "de lista"); f10(q, "de-320-lista"); c.close()

def plan():
    # długa trasa: Praga i dalej Warszawa
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); q.click("[data-tryb=trasa]"); q.fill("#m-q", "Pra"); q.wait_for_selector("#m-ql .row"); assert "<img" in tx(q, "#m-ql") and q.locator("#m-ql img").count() == 0; foto(q, "390-20-szukanie"); q.press("#m-q", "Enter"); q.wait_for_selector(".m-droga"); cisza(q, st)
    L = lambda: [x.replace("\u00a0", " ") for x in q.locator(".m-droga [data-p]").all_inner_texts()]
    x = L(); assert "Rankweil, Austria, " in x[0] and "1,599 €" in x[0] and "Zatankuj przed" in x[0] and not any("Niemcy" in y for y in x), x; assert all(k in tx(q) for k in ("Liechtenstein", "Austria", "Niemcy", "Czechy"))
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
    google(q); s0 = tx(q, ".m-suma"); q.click(".m-auto summary"); q.focus("#m-jest"); q.keyboard.press("End"); q.wait_for_function("s=>document.querySelector('.m-suma').innerText.replaceAll('\u00a0',' ')!==s", arg=s0); assert tx(q, "#m-jest-o") == "50 l"; q.fill("#m-bak", "60"); q.press("#m-bak", "Tab"); q.fill("#m-l100", "6,5"); q.press("#m-l100", "Tab"); assert "bak 60 l, pali 6,5 l/100 km, zapas 7 l" in tx(q, ".m-auto summary"); assert q.locator(".m-auto details[open]").count() == 1; foto(q, "390-23-auto"); assert q.evaluate("JSON.parse(localStorage['paliwo.mapa']).bak") == 60
    q.fill("#m-bak", "12"); q.press("#m-bak", "Tab"); q.fill("#m-l100", "30"); q.press("#m-l100", "Tab"); q.wait_for_selector("text=Z tym bakiem nie "); q.click("#m-uchwyt"); q.click("#m-odwroc"); q.wait_for_function("document.querySelector('#m-skad').textContent==='Warszawa'"); assert not st["obce"]; c.close()
    c, q, st = telefon(320, 640); otworz(q, rodzaj="d", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); foto(q, "320-21-warszawa"); q.click("#m-uchwyt"); foto(q, "320-22-warszawa-plan"); boki(q, "warszawa 320"); c.close()

def wlochy():
    # Włochy: ceny z danych, 600 stacji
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
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=MD); q.wait_for_selector(".m-droga, .m-suma"); cisza(q, st); assert "MIMIT" in tx(q, ".zrodla") and "Włochy" in tx(q) and q.locator(".stacja").count() == 4 and "objazd" in tx(q, ".pylon"); print("mediolan:", tx(q, "section").replace("\n", " | ")[:260], "||", [x.replace("\n", " | ") for x in q.locator(".stacja").all_inner_texts()]); znaki(q); boki(q, "trasa mediolan"); foto(q, "390-26-mediolan-trasa"); c.close()

def jezyki():
    # de i en
    for jez, kod, Z in (("de-AT", "de", ("Günstig in der Nähe", "Am günstigsten mit Umweg", "Tankplan", "1,609 € pro Liter")), ("en-GB", "en", ("Cheapest nearby", "Cheapest including detour", "Fuel plan", "€1.609 per litre"))):
        for w, h in ((390, 844), (320, 640)):
            f = lambda n: (foto(q, f"{kod}-{w}-{n}"), boki(q, f"{kod} {n}")); c, q, st = telefon(w, h, jez=jez); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector(".naj"); cisza(q, st); assert Z[0] in tx(q, "#m-nag"); f("1-okolica"); q.click(".naj button"); q.wait_for_selector(".m-cena"); f("2-stacja"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200)
            otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); assert Z[1] in tx(q) and Z[2] in tx(q); f("3-trasa"); q.click("#m-uchwyt"); f("4-plan"); q.evaluate("document.querySelector('#m-tresc').scrollTop=9999"); f("5-dol"); q.evaluate("document.querySelector('.m-auto details').open=true;document.querySelector('.m-auto').scrollIntoView()"); f("6-auto"); q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200)
            otworz(q, rodzaj="p", dom=MD); q.wait_for_selector(".naj"); cisza(q, st); print(kod, tx(q, ".naj").replace("\n", " | ")); f("7-mediolan"); q.click("#m-uchwyt"); f("8-mediolan-lista"); assert not re.search("[ąćęłńśźż]", tx(q)), "polski tekst"; assert not st["obce"]; c.close()

def cena():
    # cena z pylonu w Vaduz
    for w, h in ((390, 844), (320, 640)):
        c, q, st = telefon(w, h); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector(".naj"); cisza(q, st); q.evaluate("document.querySelector('#m-uchwyt').click()"); q.wait_for_timeout(300); V = q.locator(".m-bez .row", has_text="Shell"); V.first.click(); q.wait_for_selector(".m-ocena"); assert "Zwykle drogo" in tx(q, ".m-ocena") and not q.is_visible("#m-cena"); q.click("#m-zm"); assert q.is_visible("#m-cena") and q.evaluate("document.activeElement.id") == "m-cena"; assert "Liechtenstein" in tx(q, "#m-nag") and q.input_value("#m-cu") == "CHF" and "średnia" in tx(q, "#m-tresc .kraj") and q.locator(".m-cena").count() == 0 and q.locator("#m-uzyj").count() == 0; foto(q, f"{w}-30-pylon"); boki(q, "pylon")
        q.fill("#m-cena", "17"); q.press("#m-cena", "Enter"); assert "np. 1,789" in tx(q, "#m-cb"); q.fill("#m-cena", "1459"); q.press("#m-cena", "Enter"); q.wait_for_selector(".m-cena.moja"); y = tx(q, ".m-cena"); assert "1,561 € za litr" in y and "Twoja cena z pylonu, dziś o" in y and "1,459 CHF" in y, y; foto(q, f"{w}-31-moja"); boki(q, "moja")
        q.click("[data-wstecz]"); assert "Shell" in tx(q, ".naj") and "Twoja cena, dziś" in tx(q, ".naj") and "1,46 CHF" in tx(q, ".naj") and q.locator(".m-znak.moja.tania").count() == 1; foto(q, f"{w}-32-moja-lista")
        # wraca po ponownym otwarciu z datą; następnego dnia mówi, że nie jest dzisiejsza
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); q.evaluate("Date.now=(f=>()=>f()+864e5*2)(Date.now)"); otworz(q, rodzaj="p", zPrzejazdu=True); q.wait_for_selector("text=Twoja cena, sprzed 2 dni"); q.wait_for_selector("text=Diskont Rankweil"); cisza(q, st); assert "Shell" not in tx(q, ".naj"), "stara cena nie wygrywa z dzisiejszą"
        q.locator(".stacja", has_text="Shell").filter(has_text="Twoja").locator("button").click(); q.click("#m-uzyj"); u = q.evaluate("window.uzyte"); assert u[0] == 1.459 and u[1] == "CHF" and "Vaduz, sprzed 2 dni" in u[2], u; otworz(q, rodzaj="p"); q.locator(".stacja", has_text="Twoja").locator("button").click(); q.click("#m-us"); q.wait_for_selector(".m-cena", state="detached"); assert q.is_visible("#m-zm") and not q.is_visible("#m-cena"); c.close()

def awarie():
    # każda usługa psuje się osobno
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
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); q.reload(); q.evaluate("history.replaceState(null,'')"); q.evaluate("Date.now=(f=>()=>f()+864e5)(Date.now)"); st["zle"] = {"ceny", "osm", "dane", "tlo", "kurs"}; q.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>!window.off,configurable:true});window.off=1"); otworz(q, rodzaj="p"); q.wait_for_selector("text=Brak internetu"); q.wait_for_selector(".pylon"); assert "cena wczoraj o" in tx(q, ".naj") and "otwarte" not in tx(q, ".pylon"); foto(q, "390-44-offline"); st["zle"] = set(); q.evaluate("window.off=0;dispatchEvent(new Event('online'))"); q.wait_for_function("document.querySelector('.naj')&&!document.querySelector('#m-tresc').innerText.includes('wczoraj')&&!document.querySelector('#m-tresc').innerText.includes('Brak internetu')"); c.close()

def ekrany():
    # tekst 200%, mniej ruchu, szeroki ekran
    c, q, st = telefon(320, 640, reduced_motion="reduce"); q.evaluate("document.documentElement.style.fontSize='200%'"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); foto(q, "320-50-200proc"); assert q.evaluate("[...document.querySelectorAll('.m-nad>button')].every(b=>getComputedStyle(b).visibility==='hidden'||b.getBoundingClientRect().top>=document.querySelector('.m-gora').getBoundingClientRect().bottom)"); boki(q, "200% trasa"); q.evaluate("document.querySelector('#m-uchwyt').click()"); foto(q, "320-51-200proc-plan"); q.click("[data-tryb=okolica]"); q.wait_for_selector(".naj"); cisza(q, st); boki(q, "200% okolica"); foto(q, "320-52-200proc-okolica"); q.click(".naj button"); foto(q, "320-53-200proc-stacja"); boki(q, "200% stacja"); q.click("[data-wstecz]"); q.click("[data-tryb=trasa]"); q.click("#m-uchwyt"); q.click("[data-szukaj=cel]"); boki(q, "200% szukanie"); assert q.evaluate("getComputedStyle(document.querySelector('#m-ark')).transitionDuration") in ("0s", "0.24s"); c.close()
    c, q, st = telefon(1280, 800, dpr=1); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); foto(q, "1280-komputer"); boki(q, "1280"); q.keyboard.press("Tab"); c.close()

def cele():
    # szybkie zmiany celu: zostaje tylko ostatni
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=SO); q.click("[data-szukaj=cel]"); q.click("text=Laax"); q.click("[data-szukaj=cel]"); q.click("text=Feldkirch >> nth=0"); q.wait_for_selector("text=Najtaniej z objazdem"); cisza(q, st); assert tx(q, "#m-cel") == "Feldkirch" and int(re.match(r"\d+", tx(q, "#m-h"))[0]) < 20; c.close()

def palec():
    # palec: przeciągnięcie listy w górę rozwija arkusz, w dół z samej góry zwija
    c, q, st = telefon(); otworz(q, rodzaj="p"); q.wait_for_selector(".naj"); cisza(q, st); cd = c.new_cdp_session(q)
    def palec(y0, y1):
        cd.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 190, "y": y0}]})
        for i in range(1, 9): cd.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 190, "y": y0 + (y1 - y0) * i / 8}]}); q.wait_for_timeout(16)
        cd.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); q.wait_for_timeout(400)
    palec(700, 330); assert wys(q) > 700 and q.locator(".m-cena").count() == 0; palec(300, 620); assert wys(q) < 500; c.close()

def ono():
    # Tank ONO w Brnie: oznaczone jako tanie mimo braku ceny, po wpisaniu ceny zwykły pylon
    c, q, st = telefon()
    q.evaluate("async()=>{const {mapa}=await import('./mapa/mapa.js');mapa({dom:{n:'Brno',lat:49.16,lng:16.62},rodzaj:'p'})}"); q.wait_for_selector(".m-znak.znana")
    cisza(q, st); assert q.locator(".m-znak.znana", has_text="Tank ONO").count() == 2 and "Brno-Slatina" in tx(q) and "Popovice, Brno" in tx(q), tx(q); assert tx(q, "#m-h") == "Bez cen na żywo" and q.locator(".m-bez h4").all_inner_texts() == ["Zwykle tanio", "Przeciętnie", "Zwykle drogo"] and "MONO" in tx(q, "[data-g4=p]") and "Shell" in tx(q, "[data-g4=z]") and "pylon" not in tx(q); znaki(q); boki(q, "brno"); q.screenshot(path="/tmp/shots10/brno.png")
    q.locator("#m-tresc .row", has_text="Brno-Slatina").click(); q.wait_for_selector(".m-ocena.tanio"); assert q.get_attribute(".m-sprawdz a", "href") == "https://www.google.com/maps/search/?api=1&query=Tank%20ONO%2049.18328%2C16.67364" and q.get_attribute(".m-sprawdz a", "rel") == "noopener noreferrer"; assert "Zwykle tanio" in tx(q, ".m-ocena") and not q.is_visible("#m-cena"); q.click("#m-zm"); q.screenshot(path="/tmp/shots10/brno2.png")
    q.fill("#m-cena", "35,90"); q.click("#m-form .pri"); q.wait_for_function("document.querySelector('.m-cena')?.innerText.includes('CZK')"); q.wait_for_timeout(700); q.screenshot(path="/tmp/shots10/brno3.png"); c.close()

def tankowanie():
    # własny wybór: inna stacja na postój, własne tankowanie, usuwanie, link Google
    G = lambda: {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(q.get_attribute("#m-google", "href")).query).items()}
    S12 = "/tmp/shots12/"; os.makedirs(S12, exist_ok=True); L = lambda: [x.replace("\u00a0", " ") for x in q.locator(".m-droga [data-p]").all_inner_texts()]
    def f(n): boki(q, n); q.wait_for_timeout(500); q.screenshot(path=f"{S12}{kod}-{w}-{n}.png")
    def duze(s): assert q.evaluate("s=>[...document.querySelectorAll(s)].every(b=>{const r=b.getBoundingClientRect();return r.width>=43.9&&r.height>=43.9})", s), s
    for kod, w, h in (("pl", 390, 844), ("pl", 320, 640), ("de", 320, 640)):
        pl = kod == "pl"; c, q, st = telefon(w, h, jez="pl-PL" if pl else "de-AT"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector("[data-zmien]"); cisza(q, st); x0 = L(); f("01-trasa"); q.click("#m-uchwyt"); q.locator(".m-droga").scroll_into_view_if_needed(); f("02-plan")
        i = next(i for i, x in enumerate(x0) if "Tank ONO" in x); n = st["ile"]["tabela"]; q.locator(".m-droga [data-p]").nth(i).click(position={"x": 90, "y": 20}); q.wait_for_selector("[data-opcja]"); cisza(q, st)
        assert st["ile"]["tabela"] <= n + 1, "jedno pytanie o objazdy na otwarcie"; o = [x.replace("\u00a0", " ") for x in q.locator("[data-opcja]").all_inner_texts()]; assert "Tank ONO" in o[0] and len(o) <= 8, o; assert q.locator(".m-pod1").count() == 1; duze("[data-opcja],[data-info]"); f("03-opcje")
        assert q.locator(".m-znak").count() >= 1; znaki(q)
        if pl: assert "Gdzie tankujesz?" in tx(q, "#m-nag") and re.search(r"Zatankuj (między \d+\. a|przed|około) \d+\. km, dolej ok\. \d+ l", tx(q, "#m-nag")) and "Najlepsza propozycja" in o[0], tx(q, "#m-nag")
        q.click("#m-uchwyt"); f("04-opcje-pelne"); q.click("#m-uchwyt"); q.click("#m-uchwyt"); n = st["ile"]["tabela"]
        # karta z opcji i powrót na listę, potem wybór innej stacji klawiaturą
        q.locator("[data-info]").nth(1).click(); q.wait_for_selector("[data-tankuj]"); f("05-karta"); q.keyboard.press("Escape"); q.wait_for_selector("[data-opcja]"); assert q.evaluate("'info' in document.activeElement.dataset")
        B_ = q.locator("[data-opcja]").nth(1); k = B_.get_attribute("data-opcja"); B_.focus(); q.keyboard.press("Enter"); q.wait_for_selector(".m-droga .wyb"); cisza(q, st); x1 = L(); assert q.evaluate("document.activeElement.dataset.zmien") == k and st["ile"]["tabela"] == n
        assert q.locator(".m-droga .wyb").count() == 1 and q.locator(".m-postoj.wybor").count() == 1 and not any(x == x0[i] for x in x1) and ("Twój wybór" if pl else "Deine Wahl") in " ".join(x1), x1; duze("[data-bezt]"); f("06-plan-wybor"); g = ",".join(str(round(float(v), 5)) for v in k.split(",")); la, ln = map(float, k.split(",")); W = lambda: [tuple(map(float, p.split(","))) for p in G().get("waypoints", "").split("|") if p]; jest = lambda: any(abs(a - la) < 2e-4 and abs(b_ - ln) < 2e-4 for a, b_ in W()); assert jest(), G()
        q.evaluate("document.querySelector('#m-tresc').scrollTop=0"); q.click("#m-uchwyt"); q.click("#m-uchwyt"); f("07-trasa-wybor"); q.locator(".m-roz").scroll_into_view_if_needed(); assert q.locator(".m-roz p").count() == 0, tx(q, ".m-roz")  # tu dolewa się tylko tyle, by dojechać do tańszej: różnica poniżej 1 euro; f("07b-roznica")
        # zmiana baku przelicza plan i nie gubi wyboru
        q.evaluate("document.querySelector('.m-auto details').open=true"); q.focus("#m-jest"); q.keyboard.press("End"); q.wait_for_timeout(300); assert q.locator(".m-droga .wyb").count() == 1
        # własne tankowanie suwakiem
        q.locator("[data-dodajt]").click(); q.wait_for_selector("#m-gdzie"); q.focus("#m-gdzie"); a = tx(q, "#m-gk"); q.keyboard.press("ArrowRight"); assert tx(q, "#m-gk") != a and tx(q, "#m-gk") in q.get_attribute("#m-gdzie", "aria-valuetext").replace("\u00a0", " "); q.evaluate("()=>{const i=document.querySelector('#m-gdzie');i.value=300;i.dispatchEvent(new Event('input',{bubbles:true}))}"); assert "km 300" in tx(q, "#m-gk"); q.click("[data-krok='5']"); assert "km 305" in tx(q, "#m-gk"); f("08-suwak"); duze("[data-krok],[data-pokaz]")
        q.click("[data-pokaz]"); q.wait_for_selector("[data-opcja]"); cisza(q, st); f("09-opcje-wlasne"); q.click("[data-wstecz]"); assert "km 305" in tx(q, "#m-gk"); q.click("[data-pokaz]"); q.wait_for_selector("[data-opcja]"); q.locator("[data-opcja]").first.click(); q.wait_for_function("document.querySelectorAll('.m-droga .wyb').length===2"); cisza(q, st); assert len(W()) <= 3 and jest(); q.wait_for_timeout(300); f("10-dwie")
        # karta wybranej: „Usuń z planu”; X w planie; powrót do automatu
        q.locator("[data-bezt]").first.click(); assert q.locator(".m-droga .wyb").count() == 1 and ("Usunięto z planu" if pl else "Aus dem Plan entfernt") in q.text_content("#m-stan")
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga .wyb"); cisza(q, st); q.click("[data-autoplan]"); assert q.locator(".m-droga .wyb").count() == 0; assert not st["obce"]; c.close()
    # krótka trasa: planu nie ma, własne tankowanie jest; karta stacji, punkt Przez i nowy cel
    kod, w = "pl", 390; c, q, st = telefon(); otworz(q, rodzaj="p", cel=LA); q.wait_for_selector("[data-dodajt]"); cisza(q, st); assert "Starczy do celu" in tx(q) and q.locator(".m-droga").count() == 0; f("20-krotka"); q.click("[data-dodajt]"); f("21-krotka-suwak"); q.click("[data-pokaz]"); q.wait_for_selector("[data-opcja]"); f("22-krotka-opcje"); q.locator("[data-opcja]").nth(1).click(); q.wait_for_selector(".m-droga .wyb"); assert q.locator("[data-autoplan]").count() == 0; f("23-krotka-plan")
    # punkt Przez: stacja przy starcie zostaje w planie
    q.click("#m-dodaj"); q.locator(".m-gotowe .chip", has_text="Feldkirch").first.click(); q.wait_for_selector(".m-droga .wyb"); cisza(q, st); assert q.locator(".m-droga .wyb").count() == 1 and q.locator(".m-uwaga").count() == 0
    q.locator("[data-bezt]").click(); assert q.locator(".m-droga").count() == 0; q.evaluate("document.querySelector('.m-bez [data-s]').click()"); q.click("[data-tankuj]"); q.wait_for_selector(".m-droga .wyb"); n_ = q.locator(".m-droga .wyb b").inner_text()
    q.click("[data-szukaj=cel]"); q.click("text=Sölden"); q.wait_for_selector("text=Najtaniej z objazdem"); assert q.locator(".wyb").count() == 0, "nowy cel czyści wybór"; c.close()
    # wybrana poza zasięgiem: zostaje w planie i jest powiedziane, dlaczego
    c, q, st = telefon(); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector("[data-zmien]"); cisza(q, st); q.locator("[data-zmien]").last.click(); q.wait_for_selector("[data-opcja]"); q.locator("[data-opcja]").first.click(); q.wait_for_selector(".wyb")
    q.evaluate("document.querySelector('.m-auto details').open=true"); q.fill("#m-bak", "12"); q.press("#m-bak", "Tab"); q.fill("#m-l100", "30"); q.press("#m-l100", "Tab"); q.wait_for_selector(".m-nie"); assert q.locator(".m-droga .wyb").count() == 1 and "nie dojedziesz" in tx(q).lower(); q.click("#m-uchwyt"); f("30-nie"); q.click("#m-uchwyt"); q.click("#m-uchwyt")
    # po dodaniu punktu trasa omija wybraną: znika z informacją
    q.click("#m-dodaj"); q.locator(".m-gotowe .chip", has_text="Innsbruck").first.click(); q.wait_for_selector(".m-uwaga"); assert "za daleko od nowej trasy" in tx(q, ".m-uwaga") and q.locator(".wyb").count() == 0; c.close()

def zakres():
    # zakres tankowania, dane auta na żywo, zapas, ostrzeżenia, opcje tylko z zakresu; zrzuty w /tmp/shots14
    S14 = "/tmp/shots14/"; os.makedirs(S14, exist_ok=True)
    def ustaw(v, puść=True): q.evaluate("([v,p])=>{const i=document.querySelector('#m-jest');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));if(p)i.dispatchEvent(new Event('change',{bubbles:true}))}", [v, puść]); q.wait_for_timeout(120)
    Z = lambda: [x.replace("\u00a0", " ") for x in q.locator(".m-zk").all_inner_texts()]; licz = lambda x: list(map(int, re.findall(r"\d+", x)))
    for kod, w, h in (("pl", 390, 844), ("pl", 320, 640), ("de", 320, 640)):
        def f(n): boki(q, n); q.wait_for_timeout(500); q.screenshot(path=f"{S14}{kod}-{w}-{n}.png")
        def gora(s): q.evaluate("s=>{const t=document.querySelector('#m-tresc');t.scrollTop+=document.querySelector(s).getBoundingClientRect().top-t.getBoundingClientRect().top-6}", s)
        pl = kod == "pl"; c, q, st = telefon(w, h, jez="pl-PL" if pl else "de-AT"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector("[data-zmien]"); cisza(q, st); assert q.is_visible("#m-jest") and not q.is_visible("#m-bak"); f("01-trasa"); google(q)
        q.click("#m-uchwyt"); f("02-plan"); gora(".m-trasap"); f("03-postoje"); n = len(Z()); assert n == q.locator(".m-droga [data-p]").count() == q.locator(".m-trasap .m-zakr i").count() and n >= 2, Z(); z0 = licz(Z()[0])[-1]; g0 = [x["origin"] + x.get("waypoints", "") for x in google(q)]; s0 = tx(q, ".m-suma"); url = len(st["url"])
        # w trakcie przesuwania ten sam suwak, bez sieci; plan, zakres i link już nowe
        q.evaluate("document.querySelector('#m-jest').znak=1;document.querySelector('#m-tresc').scrollTop=0"); q.focus("#m-jest"); ustaw(12, False); assert q.evaluate("document.querySelector('#m-jest').znak===1&&document.activeElement.id==='m-jest'") and tx(q, "#m-jest-o") == "12 l" and len(st["url"]) == url; assert licz(Z()[0])[-1] < z0 and tx(q, ".m-suma") != s0, (Z(), z0); google(q)
        ustaw(12); assert q.evaluate("document.querySelector('#m-jest').znak===1") and len(st["url"]) == url; q.wait_for_timeout(1000); assert tx(q, ".m-suma b") in q.text_content("#m-stan").replace("\u00a0", " "), q.text_content("#m-stan")
        ustaw(4); assert q.locator(".m-ostrz").count() == 1 and "57 km" in tx(q, ".m-ostrz") and q.locator(".m-droga .m-nie").count() == 1; f("04-malo"); q.click(".m-ostrz [data-zmien]"); q.wait_for_selector("[data-opcja]"); cisza(q, st); f("05-malo-opcje"); q.click("[data-wstecz]")
        ustaw(0); assert q.locator(".m-ostrz").count() == 1 and q.locator(".m-droga [data-p]").count() >= 1
        ustaw(50); assert q.locator(".m-ostrz").count() == 0; q.evaluate("document.querySelector('#m-tresc').scrollTop=0"); f("06-pelny"); google(q); ustaw(25); assert tx(q, ".m-suma") == s0 and [x["origin"] + x.get("waypoints", "") for x in google(q)] == g0
        # zapas: większy przybliża zakres; stary zapis bez pola ma 7
        assert q.evaluate("JSON.parse(localStorage['paliwo.mapa']).zapas") is None and q.input_value("#m-zapas") == "7"; q.click(".m-auto summary"); q.focus("#m-zapas"); q.fill("#m-zapas", "15"); q.wait_for_timeout(120); assert licz(Z()[0])[-1] < z0 and q.evaluate("document.activeElement.id") == "m-zapas"; assert "214" in tx(q, "#m-zapas-o"); f("07-pola"); q.fill("#m-zapas", "99"); q.press("#m-zapas", "Tab"); assert q.input_value("#m-zapas") == "15"; q.fill("#m-zapas", "7"); q.press("#m-zapas", "Tab"); assert tx(q, ".m-suma") == s0
        # opcje: cały zakres i tylko on; po wyborze zmiana paliwa nie gubi stacji
        i = max(range(n), key=lambda j: (lambda v: v[-1] - v[0] if len(v) > 1 else 0)(licz(Z()[j]))); v = licz(Z()[i]); a, b_ = (v[0], v[-1]) if len(v) > 1 else (0, v[0]); q.locator("[data-zmien]").nth(i).click(); q.wait_for_selector("[data-opcja]"); cisza(q, st); f("08-opcje")
        while q.locator("[data-wiecejo]").count(): q.click("[data-wiecejo]")
        k = [int(re.search(r"km\s(\d+)", x)[1]) for x in q.locator("[data-opcja]").all_inner_texts()]; assert all(a - 3 <= x <= b_ + 3 for x in k), (a, b_, k)
        if b_ - a > 200: assert max(k) - min(k) > 80, k
        q.locator("[data-opcja]").nth(min(2, len(k) - 1)).click(); q.wait_for_selector(".wyb"); ustaw(35); assert q.locator(".m-droga .wyb").count() == 1; q.evaluate("document.querySelector('#m-tresc').scrollTop=0"); gora(".m-trasap"); f("09-wybor"); google(q)
        q.locator("[data-dodajt]").click(); q.wait_for_selector("#m-gdzie"); assert q.locator(".m-podsuw .m-zakr i").count() >= 1; f("10-suwak"); q.click("[data-wstecz]"); q.click("[data-autoplan]"); ustaw(25)
        # krótka trasa: plan na początku, a gdy nie starcza, zwykły plan
        q.click("#m-x"); q.wait_for_selector("#mapa", state="detached"); q.wait_for_timeout(200); otworz(q, rodzaj="p", cel=SO); q.wait_for_selector("[data-dodajt]"); cisza(q, st); assert ("Starczy do celu" if pl else "Reicht bis ans Ziel") in tx(q, "section") or not pl; assert q.evaluate("document.querySelector('.m-suma').getBoundingClientRect().top<document.querySelector('.stacja').getBoundingClientRect().top"); f("11-krotka"); ustaw(9); assert q.locator(".m-droga [data-p]").count() >= 1; f("12-krotka-malo"); google(q); assert not st["obce"]; c.close()
    # odcinek bez stacji dłuższy niż zasięg
    kod, w = "pl", 390; c, q, st = telefon(); q.evaluate("localStorage['paliwo.mapa']=JSON.stringify({bak:12,l100:30,jest:12})"); otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-ostrz"); cisza(q, st); assert re.search(r"Między \d+\. a \d+\. km nie ma stacji", tx(q, "section").replace(" ", " ")), tx(q, "section"); q.screenshot(path=S14 + "pl-390-13-luka.png"); c.close()
    # 200 % tekstu i stacje bez nazwy na całej drodze: każda jest w linku
    c, q, st = telefon(320, 640); q.evaluate("document.documentElement.style.fontSize='200%'"); stare = dict(KAFLE)
    try:
        for k in KAFLE: KAFLE[k] = [[*x[:2], "", "", 0, 0, *x[6:]] for x in KAFLE[k]]
        otworz(q, rodzaj="p", cel=WA); q.wait_for_selector("[data-zmien]"); cisza(q, st); assert "Stacja" in tx(q, ".m-google"); google(q); boki(q, "200%"); q.evaluate("document.querySelector('#m-uchwyt').click()"); q.wait_for_timeout(500); q.screenshot(path=S14 + "200-plan.png"); q.evaluate("document.querySelector('.m-trasap').scrollIntoView()"); q.screenshot(path=S14 + "200-pasek.png")
    finally: KAFLE.update(stare)
    c.close()

def goog():
    # ceny z Google: tylko wybrane stacje, najwyżej 50; w planie i na liście, nigdy na mapie; brak ceny ma link; limit nie wypuszcza pytań
    MIES_ = "new Intl.DateTimeFormat('sv',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).format(new Date())"
    for w, h, uzyte in ((390, 844, 0), (320, 640, 0), (390, 844, 995)):
        c, q, st = telefon(w, h); pyt = {"id": 0, "cena": 0}; gdzie = {}
        def g(r):
            if r.request.method == "OPTIONS": return r.fulfill(status=204, headers={**H, "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
            if r.request.url.endswith(":searchText"):
                pyt["id"] += 1; x = json.loads(r.request.post_data)["locationRestriction"]["rectangle"]; i = f"p{pyt['id']}"
                gdzie[i] = {"latitude": (x["low"]["latitude"] + x["high"]["latitude"]) / 2, "longitude": (x["low"]["longitude"] + x["high"]["longitude"]) / 2}; return r.fulfill(json={"places": [{"id": i}]}, headers=H)
            pyt["cena"] += 1; i = r.request.url.split("/")[-1]; ma = pyt["cena"] % 2
            r.fulfill(json={"location": gdzie[i], "googleMapsUri": "https://maps.google.com/?cid=7", **({"fuelOptions": {"fuelPrices": [{"type": "SP95", "price": {"currencyCode": "EUR", "units": "1", "nanos": 234000000}, "updateTime": datetime.datetime.now(datetime.timezone.utc).isoformat()}]}} if ma else {})}, headers=H)
        c.route("https://places.googleapis.com/**", g)
        q.evaluate(f"n=>{{localStorage['paliwo.goog']='k';localStorage['paliwo.goog.ile']=JSON.stringify({{m:{MIES_},n}})}}", uzyte)
        otworz(q, rodzaj="p", cel=WA); q.wait_for_selector(".m-droga"); cisza(q, st); q.wait_for_timeout(1500)
        if uzyte:
            assert "Miesięczny limit 1000" in tx(q) and pyt == {"id": 0, "cena": 0}, (pyt, tx(q)[:400]); foto(q, "390-goog-limit"); c.close(); continue
        assert 0 < pyt["cena"] <= 50, pyt; assert "Google Maps" in tx(q, ".m-droga") or "1,234" in tx(q), tx(q); assert "1,23" not in " ".join(q.locator(".m-znak").all_inner_texts()).replace("\n", "")
        boki(q, "goog plan"); q.click("#m-uchwyt"); foto(q, f"{w}-goog-plan"); q.locator("[data-zmien]").first.click(); q.wait_for_selector("[data-opcja]"); q.wait_for_timeout(1500)
        assert "Google Maps" in tx(q); foto(q, f"{w}-goog-opcje-gora")
        while q.locator("[data-wiecejo]").count(): q.click("[data-wiecejo]")
        assert q.locator(".m-opcje .m-gl").count() >= 1 and "https://" in q.locator(".m-opcje .m-gl").first.get_attribute("href"); boki(q, "goog opcje"); foto(q, f"{w}-goog-opcje")
        q.evaluate("document.querySelector('#m-tresc').scrollTop=9999"); foto(q, f"{w}-goog-opcje-dol"); print(w, pyt, st["obce"]); c.close()

if __name__ == "__main__":
    uruchom({f.__name__: f for f in (okolica, polozenie, trasa, punkty, plan, wlochy, jezyki, cena, awarie, ekrany, cele, palec, ono, tankowanie, zakres, goog)})
