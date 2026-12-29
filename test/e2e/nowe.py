# Zmiany z przeglądu; uruchamia go ekrany.py po bledy.py (korzysta z b, B, telefon, boki, errs i json stamtąd)
exec(open(__file__.replace("ekrany.py", "bledy.py")).read().split("for f in [")[0])
S_ = lambda q: q.evaluate("JSON.parse(localStorage['paliwo.v1'])")
OSOBY = [{"id": "o", "n": "Ola"}, {"id": "k", "n": "Kuba"}]
POBYT = {"app": "paliwo", "ppl": OSOBY, "trips": [{"id": "t1", "name": "Vaduz", "cur": "EUR", "at": 1, "mies": 1, "ppl": ["me", "o", "k"], "settle": [], "costs": [
    W("c1", "Zakupy", 30, "2027-03-10", sp=["me", "k"], at=5), W("c2", "Parking", 6, "2027-03-02", sp=["me", "o"], at=2)]}]}


def znaki():
    """nowy wydatek: najpierw znak, potem kwota z osobami z ostatniego razu; znaki w jednym rzędzie"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("#ad")
    assert q.is_visible("#kat") and not q.is_visible("#ca") and not q.is_visible("dialog .pri"); boki(q, "znaki"); q.click("[data-k0=Parking]")
    assert q.evaluate("document.activeElement.id") == "ca" and q.input_value("#cw") == "Parking"
    assert sorted(q.eval_on_selector_all("#cq [aria-pressed=true]", "l=>l.map(e=>e.dataset.p)")) == ["me", "o"]
    assert q.evaluate("(()=>{const r=document.querySelector('#cs'),b=r.querySelector('[aria-pressed=true]').getBoundingClientRect(),x=r.getBoundingClientRect();return r.scrollWidth>r.clientWidth&&b.left>=x.left&&b.right<=x.right&&new Set([...r.children].map(e=>e.offsetTop)).size==1})()")
    q.fill("#ca", "4"); q.click("dialog .pri"); assert S_(q)["trips"][0]["costs"][-1]["sp"] == ["me", "o"]
    q.click("[data-c=c2]"); assert q.is_visible("#ca") and q.locator("#kat").count() == 0; c.close()

def start():
    """ze startu: Przejazd i Wydatek dla ostatniego pobytu, ze zmianą; „Nowy wyjazd” na końcu listy"""
    d = json.loads(json.dumps(POBYT)); d["trips"].append({"id": "t2", "name": "Chur", "cur": "EUR", "at": 2, "mies": 1, "ppl": ["me", "o"], "settle": [], "costs": []})
    c, q = bl_telefon(d); q.goto(B); assert q.eval_on_selector(".slupki > :last-child", "e=>e.id") == "nt"; boki(q, "start z paskiem")
    q.click("#ad"); assert q.eval_on_selector("#gd", "e=>e.value") == "t2"; q.select_option("#gd", "t1"); q.click("[data-k0=Parking]"); q.fill("#ca", "7"); q.click("dialog .pri")
    assert S_(q)["trips"][0]["costs"][-1]["a"] == 7 and not S_(q)["trips"][1]["costs"]
    q.click("#ar"); assert q.is_visible("#gd") and q.is_visible("#cw"); boki(q, "przejazd ze startu"); q.click("#cx"); c.close()


def skrot():
    """uruchomienie bez adresu otwiera ostatni pobyt, „wstecz” wraca na start; po 7 dniach albo po odświeżeniu nie"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.wait_for_selector("#mm")
    n = c.new_page(); n.goto(B); n.wait_for_selector("#mm"); assert n.evaluate("location.hash") == "#t1"
    n.go_back(); n.wait_for_selector(".slupki"); assert n.evaluate("location.hash") == ""; n.reload(); n.wait_for_selector(".slupki")
    n.evaluate("localStorage['paliwo.ostatni']=JSON.stringify({id:'t1',at:Date.now()-8*864e5})"); s = c.new_page(); s.goto(B); s.wait_for_selector(".slupki"); c.close()

def powtorka_trasy():
    """„Powtórz”: trzy ostatnie pary (cel, skład) z dzisiejszą ceną; dotknięcie zapisuje i daje „Cofnij”, bez ceny wypełnia formularz"""
    J = lambda i, w, dt, sp, **k: W(i, w, 2.5, dt, sp=sp, at=int(i[1:]), fu={"km": 24, "l": 6.5, "p": 1.111, "r": 1, "c": {"lat": 46.8, "lng": 9.26, "k": "CH"}}, **k)
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] = [J("c1", "Laax", "2027-03-01", ["me", "o"]), J("c2", "Laax", "2027-03-02", ["me", "o"]),
        J("c3", "Laax", "2027-03-03", ["me", "k"]), J("c4", "Chur", "2027-03-04", ["me"], by="o"), J("c5", "Arosa", "2027-03-05", ["me", "k"])]
    moja = {"46.8000,9.2600": {"n": "BP", "lat": 46.8, "lng": 9.26, "kraj": "CH", "p": {"cena": 1.5, "cu": "EUR", "at": 1805356800000}}}
    c, q = bl_telefon(d); c.add_init_script("localStorage['paliwo.moje']=" + json.dumps(json.dumps(moja)) + ";localStorage['paliwo.ceny']=JSON.stringify({rodzaj:'p'})")
    q.goto(B + "#t1"); q.click("#ar"); q.wait_for_function("[...document.querySelectorAll('[data-pow] .v')].filter(e=>e.textContent.includes('2,34')).length==3")
    assert [t.split("\n")[0] for t in q.locator("[data-pow]").all_inner_texts()] == ["Arosa", "Chur", "Laax"] and "płaci Ola" in q.inner_text("[data-pow='1']"); boki(q, "powtórz")
    q.click("[data-pow='1']"); x = S_(q)["trips"][0]["costs"][-1]; assert (x["w"], x["by"], x["a"], x["fu"]["p"], x["sp"], x["dt"]) == ("Chur", "o", 2.34, 1.5, ["me"], "2027-03-18")
    q.click("#toast button"); assert len(S_(q)["trips"][0]["costs"]) == 5; c.close()
    c, q = bl_telefon(d); q.goto(B + "#t1"); q.click("#ar"); q.click("[data-pow='0']")
    q.wait_for_function("document.querySelector('#er').textContent!=''"); assert q.input_value("#cw") == "Arosa" and q.input_value("#fk") == "12" and len(S_(q)["trips"][0]["costs"]) == 5; c.close()

def zapis_widac():
    """po zapisie nowy wpis rozsuwa drogę, a kwota dolicza; przy ograniczonym ruchu nic się nie rusza"""
    for ruch in ("no-preference", "reduce"):
        c, q = bl_telefon(POBYT); q.emulate_media(reduced_motion=ruch); q.goto(B + "#t1"); q.click("#ad"); q.click("[data-k0=Parking]"); q.fill("#ca", "9"); q.click("dialog .pri")
        ile = q.evaluate("document.getAnimations().filter(a=>a.effect.target.closest&&a.effect.target.closest('.droga')).length"); assert (ile > 0) == (ruch != "reduce"), (ruch, ile)
        q.wait_for_function("!document.querySelector('.licz')"); c.close()

def okno_zjezdza():
    """okno po zamknięciu jeszcze przez chwilę zjeżdża; przy ograniczonym ruchu znika od razu"""
    for ruch in ("no-preference", "reduce"):
        c, q = bl_telefon(POBYT); q.emulate_media(reduced_motion=ruch); q.goto(B + "#t1"); q.click("#ad"); q.wait_for_timeout(300)
        w = q.evaluate("new Promise(ok=>{const d=document.querySelector('#dlg');d.close();requestAnimationFrame(()=>requestAnimationFrame(()=>ok(getComputedStyle(d).display)))})")
        assert (w != "none") == (ruch != "reduce"), (ruch, w); q.wait_for_function("getComputedStyle(document.querySelector('#dlg')).display=='none'"); c.close()

def rozlicz_miesiac():
    """„Rozlicz marzec”: wszystkie spłaty miesiąca jednym dotknięciem, „Cofnij” zdejmuje je razem"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("#rz"); s = S_(q)["trips"][0]["settle"]
    assert len(s) == 2 and {x["m"] for x in s} == {"2027-03"} and q.locator("#rz").count() == 0 and "Miesiąc rozliczony" in q.inner_text("#app")
    q.click("#toast button"); assert S_(q)["trips"][0]["settle"] == [] and q.is_visible("#rz"); boki(q, "rozlicz"); c.close()

def ceny_bez_sieci():
    """lista cen pamięta stacje w telefonie i bez sieci pokazuje je z godziną; Tankerkönig nie jest zapisywany"""
    c, q = bl_telefon(POBYT, sw="block"); c.add_init_script("localStorage['paliwo.ceny']=JSON.stringify({rodzaj:'p',miejsce:{n:'Feldkirch',lat:47.24,lng:9.6}})")
    stacja = [{"name": "Shell", "location": {"latitude": 47.24, "longitude": 9.6, "city": "Feldkirch", "address": "A 1"}, "distance": 1, "open": True, "prices": [{"amount": 1.619}]}]
    c.route("https://api.e-control.at/**", lambda r: r.fulfill(json=stacja)); q.goto(B); q.click("#pal"); q.wait_for_selector(".stacja")
    assert q.locator("#pw").count() == 0 and "Shell" in q.evaluate("localStorage['paliwo.lista']"); q.close()
    c.unroute("https://api.e-control.at/**"); c.route("https://api.e-control.at/**", lambda r: r.abort())
    q = c.new_page(); q.goto(B); q.click("#pal"); q.wait_for_selector(".stacja"); assert "Zapamiętane ceny, dziś o 10:00" in q.inner_text("#pw") and q.is_visible("#pj2"); boki(q, "stare ceny"); c.close()

def paliwo_miesiace():
    """„Paliwo” w pobycie: suma i słupek na miesiąc z przejazdów"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] += [W("c%d" % i, "Laax", a, dt, fu={"km": km, "l": 5, "p": 2}) for i, a, dt, km in ((7, 10, "2027-03-01", 100), (8, 5, "2027-02-03", 50), (9, 5, "2027-02-04", 50))]
    c, q = bl_telefon(d); q.goto(B + "#t1"); q.click("#pp"); t = q.inner_text("#dlg").replace("\xa0", " ")
    assert "20 €" in t and "200 km, 10 l" in t and q.locator(".slup").count() == 2; boki(q, "paliwo"); q.click("#dlg [data-m='2027-02']"); assert "Luty" in q.inner_text("#mm"); c.close()

def pasek_miesiecy():
    """miesiące w przewijanym pasku: saldo przy każdym, rozliczony przekreślony, wybrany na widoku"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] += [W("c%d" % i, "Zakupy", 8, "2027-%02d-02" % i, sp=["me", "o"]) for i in (1, 2)] + [W("c9", "Zakupy", 8, "2026-12-02", sp=["me"])]
    d["trips"][0]["settle"] = [{"id": "s1", "from": "o", "to": "me", "a": 4, "at": 1, "m": "2027-01"}]
    c, q = bl_telefon(d); q.goto(B + "#t1"); l = q.locator(".mies button"); assert l.count() == 4 and "+4 €" in l.nth(2).inner_text().replace("\xa0", " ") and l.nth(1).get_attribute("class") == "oddany"
    assert q.evaluate("(()=>{const r=document.querySelector('.mies').getBoundingClientRect(),b=document.querySelector('#mm').getBoundingClientRect();return b.left>=r.left&&b.right<=r.right+1})()")
    l.nth(1).click(); assert "Styczeń" in q.inner_text("#mm"); boki(q, "pasek miesięcy"); q.click("#mm"); assert q.is_visible("#dlg .tablica"); c.close()

def skad_kwota():
    """przejazd: rachunek w wierszach, wiersz prowadzi do pola, wynik liczy się na żywo"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] = [W("c3", "Laax", 9, "2027-03-03", sp=["me", "o"], fu={"km": 100, "l": 6, "p": 1.5})]
    c, q = bl_telefon(d); q.goto(B + "#t1"); q.click("[data-c=c3]"); txt = lambda: q.inner_text("#rach").replace("\xa0", " ")
    assert "100 km" in txt() and "6 l/100 km, 6 l" in txt() and "1,50 €" in txt() and "2 osoby, po 4,50 €" in txt(), txt()
    q.click("[data-r0=fk]"); assert q.evaluate("document.activeElement.id") == "fk"; q.keyboard.type("200"); assert "200 km" in txt() and q.input_value("#ca") == "18"
    q.click("[data-r0=fp]"); assert q.is_visible("#fp"); boki(q, "rachunek"); c.close()

def przesuniecie():
    """wpis przesunięty w lewo odsłania „Zmień” i „Usuń” (z „Cofnij”); dotknięcie bez przesunięcia otwiera jak dotąd"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); w = q.locator("[data-c=c1]"); w.scroll_into_view_if_needed()
    def przesun():
        r = w.bounding_box(); y = r["y"] + r["height"] / 2; q.mouse.move(r["x"] + 300, y); q.mouse.down(); q.mouse.move(r["x"] + 100, y + 4, steps=8); q.mouse.up()
    przesun(); q.wait_for_selector(".odsl"); assert not q.is_visible("#dlg");
    q.click(".odsl [data-a=u]"); assert [x["id"] for x in S_(q)["trips"][0]["costs"]] == ["c2"]; q.click("#toast button"); assert [x["id"] for x in S_(q)["trips"][0]["costs"]] == ["c1", "c2"]
    przesun(); q.click(".odsl [data-a=z]"); assert q.input_value("#cw") == "Zakupy"; q.click("#cx"); q.wait_for_timeout(250)
    przesun(); q.wait_for_timeout(250); w.click(position={"x": 220, "y": 20}); assert q.locator(".odsl").count() == 0 and not q.is_visible("#dlg"); w.click(); assert q.is_visible("#dlg"); c.close()

def final_rozliczenia():
    """ostatni dług: wiersze wyjeżdżają, kwota schodzi do zera, dotknięcie przerywa; przy ograniczonym ruchu nic"""
    for ruch in ("no-preference", "reduce"):
        c, q = bl_telefon(POBYT); q.emulate_media(reduced_motion=ruch); q.goto(B + "#t1"); q.click("#rz")
        assert q.locator(".duchy .para").count() == (2 if ruch != "reduce" else 0), ruch
        if ruch != "reduce": q.mouse.click(5, 300); assert q.locator(".duchy").count() == 0
        c.close()
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("#rz"); q.wait_for_function("!document.querySelector('.duchy')"); c.close()

def cele_w_rzedzie():
    """cele przejazdu w jednym przewijanym rzędzie, wszystkie"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("#ar")
    assert q.evaluate("(()=>{const r=document.querySelector('#ct');return r.children.length>8&&r.scrollWidth>r.clientWidth&&new Set([...r.children].map(e=>e.offsetTop)).size==1})()")
    boki(q, "cele w rzędzie"); q.click("#ct > :last-child"); assert q.input_value("#cw"); c.close()

def ustawienia_zwiniete():
    """Mountained i ceny w ustawieniach są zwinięte, w nagłówku widać stan"""
    c, q = bl_telefon(POBYT); q.add_init_script("window.__rozwin=false"); q.goto(B); q.click("#bk")
    assert not q.is_visible("#me") and not q.is_visible("#tk") and "niepołączone" in q.inner_text("#umt") and "bez kluczy" in q.inner_text("#ucen"); boki(q, "ustawienia")
    q.click("#ucen summary"); q.fill("#nk", "abc"); assert "nakordoni" in q.inner_text("#ucens"); q.click("#umt summary"); assert q.is_visible("#me"); c.close()

def paragon_na_gorze():
    """w oknie wysyłania podgląd jest pod tytułem, a wybór osoby i języka pod nim, widoczny bez przewijania"""
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("#sd"); q.wait_for_selector("#pg canvas")
    y = lambda s: q.locator(s).bounding_box()["y"]; assert y("#pg") < y("#so") < y("#sj") < y("#wo"); boki(q, "wysyłanie"); c.close()

MALE = "[...document.querySelectorAll('#app button,dialog[open] button')].filter(e=>{const r=e.getBoundingClientRect();return r.height&&r.height<43.5}).map(e=>e.className+' '+e.id+' '+Math.round(e.getBoundingClientRect().height))"


def zwarty():
    """zwarty układ: tekst 90%, pola co najmniej 16px, przyciski dalej po 44px"""
    c, q = bl_telefon(POBYT)
    for adres, klik in (("", None), ("#t1", None), ("#t1", "#ad"), ("#t1", "#ar")):
        q.goto(B + adres); q.reload(); q.wait_for_selector("#app button"); klik and q.click(klik); q.wait_for_timeout(250)
        assert q.evaluate(MALE) == [], (adres, klik, q.evaluate(MALE))
    assert q.evaluate("getComputedStyle(document.documentElement).fontSize") == "14.4px" and q.eval_on_selector("#cw", "e=>parseFloat(getComputedStyle(e).fontSize)") >= 16; c.close()

def podwojny_wpis():
    """ta sama kwota, waluta i dzień: pytanie z tamtym wpisem; można nie dodawać albo dodać drugi raz"""
    c, q = bl_telefon(POBYT); q.add_init_script("window.__dubel=false"); q.goto(B + "#t1"); n = lambda: len(S_(q)["trips"][0]["costs"])
    def wpisz():
        q.click("#ad"); q.click("[data-k0=Parking]"); q.fill("#ca", "30"); q.fill("#cd", "2027-03-10") if q.is_visible("#cd") else (q.click("#db"), q.fill("#cd", "2027-03-10")); q.click("#dlg .pri")
    wpisz(); assert n() == 2 and "Zakupy" in q.inner_text("#dlg2"); boki(q, "dubel"); q.click("#dd0"); q.wait_for_selector("#dlg", state="hidden"); assert n() == 2
    q.wait_for_timeout(250); wpisz(); q.click("#dd1"); q.wait_for_selector("#dlg", state="hidden"); assert n() == 3; c.close()

def dane_do_przelewu():
    """„Oddane” komuś: numer telefonu zapamiętany przy osobie, trzy „Kopiuj”; do siebie ich nie ma"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] = [W("c1", "Zakupy", 30, "2027-03-10", sp=["me", "o"], by="o")]
    c, q = bl_telefon(d); c.grant_permissions(["clipboard-read", "clipboard-write"]); q.goto(B + "#t1"); q.click("[data-pay='0']")
    assert q.is_disabled("[data-kop=n]"); q.fill("#ptel", "+43 660 123"); q.press("#ptel", "Enter"); assert q.is_visible("#ptel") and S_(q)["ppl"][0]["tel"] == "+43 660 123" and not S_(q)["trips"][0]["settle"]
    for k, v in (("n", "+43 660 123"), ("k", "15"), ("t", "Paliwo, Vaduz, marzec 2027")):
        q.click("[data-kop=%s]" % k); assert q.evaluate("navigator.clipboard.readText()") == v, k
    boki(q, "przelew"); q.reload(); assert S_(q)["ppl"][0]["tel"] == "+43 660 123"; c.close()
    c, q = bl_telefon(POBYT); q.goto(B + "#t1"); q.click("[data-pay='0']"); assert q.is_visible("#pa") and q.locator("#ptel").count() == 0; c.close()

def podsumowanie_pobytu():
    """„Podsumowanie”: kilometry, przejazdy, najczęstszy cel, paliwo i płacący, jako obraz do wysłania"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"] += [W("c%d" % i, n, 5, "2027-03-0%d" % i, by="o", fu={"km": 50, "l": 6, "p": 1.5}) for i, n in ((3, "Laax"), (4, "Laax"), (5, "Chur"))]
    c, q = bl_telefon(d); q.goto(B + "#t1"); q.click("#po0"); q.wait_for_selector("#pg canvas")
    t = q.get_attribute("#pg canvas", "aria-label").replace("\xa0", " "); assert "150 km 3 przejazdy" in t and "Laax 2 ×" in t and "15 €" in t and "Ola 3 ×" in t, t
    boki(q, "podsumowanie")
    with q.expect_download() as dl:
        q.evaluate("navigator.canShare=undefined"); q.click("#wo")
    assert dl.value.suggested_filename == "Vaduz.png"; c.close()

DANE_AUTA = {"driving": {"ignition": {"status": "off"}, "odometer": {"value": 12084.4, "unit": "km"}, "timestamp": "2026-01-02T08:25:55Z"},
    "powertrains": {"engine": {"fuelLevel": None}, "distanceToEmpties": [{"type": "ICE", "value": "139", "unit": "km"}]},
    "locations": {"location": {"latitude": 47.1, "longitude": 9.5}, "timestamp": "2026-01-02T08:25:55Z"},
    "status": {"doors": [{"left": "locked", "right": "locked"}], "hood": "closed", "trunk": "open", "warnings": ["<b>x</b>"]}, "driving/data": {"brak": "4045"}}
def auto_licznik():
    """profil i połączone auto: licznik z funkcji, kilometry do przypisania, przejazd z gotowymi km"""
    c, q = bl_telefon(POBYT); km = [12000]
    c.route("**/functions/v1/paliwo-pleos", lambda r: r.fulfill(json={"auta": [{"vin": "V1", "nazwa": "Testowe"}], "vin": "V1", "km": km[0], "at": None, **({"dane": DANE_AUTA} if "wszystko" in (r.request.post_data or "") else {})}, headers={"Access-Control-Allow-Origin": "*"}))
    a = lambda: q.evaluate("JSON.parse(localStorage.getItem('paliwo.auto'))")
    q.goto(B); q.wait_for_selector("#bk"); q.click("#bk"); q.fill("#aubak", "45"); q.fill("#aul", "6,5"); q.fill("#auid", "i"); q.fill("#ause", "s"); q.click("#aupo")
    q.wait_for_selector("#auod"); assert a()["km"] == 12000 and a()["roz"] == 12000 and a()["n"] == "Testowe" and a()["bak"] == 45; boki(q, "auto-ustawienia"); q.screenshot(path="/tmp/auto-ust.png")
    q.click("#cx"); km[0] = 12084; q.evaluate("(()=>{const x=JSON.parse(localStorage.getItem('paliwo.auto'));x.pytane=0;localStorage.setItem('paliwo.auto',JSON.stringify(x))})()"); q.reload()
    q.wait_for_selector("#au0:has-text('84 km')"); boki(q, "auto-karta"); q.screenshot(path="/tmp/auto-karta.png"); q.click("#au0"); q.wait_for_selector(".auznajdz"); tx = q.inner_text("#dlg"); assert all(z in tx for z in ["139 km", "Otwarte: bagażnik", "<b>x</b>", "84 km do"]), tx
    assert "destination=47.1,9.5" in q.get_attribute(".auznajdz", "href"); q.click("#ausurowe summary"); assert "4045" in q.inner_text("#ausurowe"); q.evaluate("dlg=document.querySelector('#dlg');dlg.scrollTop=0"); boki(q, "auto-okno"); q.screenshot(path="/tmp/auto-okno.png")
    n = len(S_(q)["trips"][0]["costs"]); q.fill("#aukm", "50"); q.click("[data-au]"); assert q.input_value("#fk") == "50" and q.is_hidden("#ft") and q.input_value("#fl") == "6,5"
    q.fill("#cw", "Test"); q.click("#rp [data-y=p]"); q.click("#fb"); q.fill("#fp", "1,5"); q.click("#dlg .pri"); q.wait_for_selector("#dlg", state="hidden")
    assert len(S_(q)["trips"][0]["costs"]) == n + 1 and S_(q)["trips"][0]["costs"][-1]["fu"]["km"] == 50 and a()["roz"] == 12050
    q.wait_for_selector("#au0:has-text('34 km')"); q.click("#au0"); q.click("#aupomin"); assert a()["roz"] == 12084; q.click("#toast button"); assert a()["roz"] == 12050
    # usunięty przejazd oddaje kilometry, „Cofnij” znów je zabiera; „To to samo” też przypisuje; dzień bierze się z odczytu
    q.click("#cx"); w = lambda: S_(q)["trips"][0]["costs"][-1]; idp = w()["id"]; q.evaluate("location.hash='#'+JSON.parse(localStorage['paliwo.v1']).trips[0].id"); q.wait_for_selector("#mm")
    q.click(f"[data-c='{idp}']"); q.click("#dl"); assert a()["roz"] == 12000; q.click("#toast button"); assert a()["roz"] == 12050
    q.click("#bk"); q.click("#au0"); q.evaluate("(()=>{const x=JSON.parse(localStorage['paliwo.auto']);x.at-=864e5;localStorage['paliwo.auto']=JSON.stringify(x)})()"); q.click("[data-au]"); assert q.input_value("#cd") < w()["dt"]
    q.evaluate(f"document.querySelector('#cd').value='{w()['dt']}'"); q.evaluate("window.__dubel=false"); ile = len(S_(q)["trips"][0]["costs"]); q.fill("#cw", "Test"); q.click("#fb"); q.fill("#fp", "1,5"); q.fill("#ca", str(w()["a"]).replace(".", ",")); q.click("#dlg .pri"); q.click("#dd0")
    assert len(S_(q)["trips"][0]["costs"]) == ile and a()["roz"] == 12084 and a()["wpisy"][idp] == 84
    # zwykły przejazd: pyta, czy odjąć, sam nie odejmuje
    q.evaluate("(()=>{const x=JSON.parse(localStorage['paliwo.auto']);x.km+=20;localStorage['paliwo.auto']=JSON.stringify(x)})()"); q.evaluate("location.hash='#'+JSON.parse(localStorage['paliwo.v1']).trips[0].id"); q.wait_for_selector("#mm")
    q.click("#ar"); q.fill("#cw", "Las"); q.fill("#fk", "6"); q.click("#fb"); q.fill("#fp", "1,5"); q.click("#dlg .pri"); q.wait_for_selector("#toast.act:has-text('12 km')"); assert a()["roz"] == 12084; q.screenshot(path="/tmp/odejmij.png"); boki(q, "odejmij"); q.click("#toast button"); assert a()["roz"] == 12096
    q.click("#bk"); q.wait_for_selector("#au0:has-text('8 km')"); q.click("#au0"); q.click("#aupomin"); q.click("#cx"); assert not q.query_selector("#au0")
    q.click("#moje"); q.wait_for_selector(".auwidok"); q.screenshot(path="/tmp/auto-moje.png"); q.click("#auust"); assert q.is_visible("#auod"); q.click("#cx"); q.screenshot(path="/tmp/auto-start.png")
    q.evaluate("localStorage.removeItem('paliwo.auto')"); q.reload(); q.click("#moje"); assert q.is_visible("#auid"); c.close()

def krotkie_w_pobycie():
    """krótki wyjazd w pobycie: pytanie przy tworzeniu, wpis raz a widać go w obu, odłączenie, dołączenie, usunięcie, „Cofnij”"""
    d = json.loads(json.dumps(POBYT)); d["trips"][0]["costs"].append(W("c3", "Nocleg", 40, "2027-03-17", sp=["me", "o"], at=6))
    c, q = bl_telefon(d); q.goto(B); P = lambda i=0: S_(q)["trips"][i]; tx = lambda s="#app": q.inner_text(s).replace("\u00a0", " ")
    q.click("#nt"); q.fill("#tn", "Zermatt"); q.click("#dlg .acts .pri"); assert "Wybierz, czy to" in q.inner_text("#er") and not q.is_visible("#wd")
    q.click("[data-wr=t1]"); assert q.is_visible("#wd") and not q.is_visible("#tcf"); boki(q, "krotki-nowy"); q.screenshot(path="/tmp/w-nowy.png"); q.click("#ts [data-s=o]"); q.click("#dlg .acts .pri"); assert "daty" in q.inner_text("#er")
    q.fill("#wod", "2027-03-20"); q.fill("#wdo", "2027-03-16"); q.click("#dlg .acts .pri"); assert "Koniec" in q.inner_text("#er"); q.fill("#wod", "2027-03-16"); q.fill("#wdo", "2027-03-20"); q.click("#dlg .acts .pri")
    q.wait_for_selector(".wramach"); w = P()["wyc"][0]; assert len(S_(q)["trips"]) == 1 and w["ppl"] == ["me", "o"] and "Zermatt" in q.inner_text("h1")
    # wpis z ekranu wyjazdu trafia do obu; wpis z tych samych dni można dołożyć
    q.click("#ad"); q.click("[data-k0=Parking]"); assert q.get_attribute("[data-wy]", "aria-pressed") == "true" and sorted(q.eval_on_selector_all("#cq [aria-pressed=true]", "l=>l.map(e=>e.dataset.p)")) == ["me", "o"]
    q.fill("#ca", "10"); q.screenshot(path="/tmp/w-wydatek.png"); q.click("#dlg .pri"); q.wait_for_selector("#dlg", state="hidden"); assert P()["costs"][-1]["tr"] == w["id"] and "10 €" in tx("#ile")
    q.click("#d5 summary"); q.click("[data-wl=c3]"); assert "50 €" in tx("#ile") and not q.query_selector("#d5"); boki(q, "krotki"); q.wait_for_timeout(700); q.screenshot(path="/tmp/w-ekran.png", full_page=True); q.click(".dlugi [data-o=o]"); assert "25 €" in tx("#dlg"); q.click("#cx")
    q.go_back(); q.wait_for_selector("#mm" if q.evaluate("location.hash") else "[data-tw]"); assert "W ramach: Vaduz" in tx(); boki(q, "start-krotki"); q.screenshot(path="/tmp/w-start.png")
    q.click("[data-t=t1]"); q.wait_for_selector("#mm"); assert "50 €" in tx(".wycs") and "Zermatt" in tx("[data-c=c3]"); boki(q, "pobyt-krotki"); q.wait_for_timeout(500); q.screenshot(path="/tmp/w-pobyt.png", full_page=True)
    # przejazd w pobycie podpowiada wyjazd, ale sam go nie zaznacza; edycja nie gubi etykiety
    q.click("#ar"); assert q.get_attribute("[data-wy]", "aria-pressed") == "false"; q.fill("#cw", "Las"); q.fill("#fk", "6"); q.fill("#fl", "6"); q.click("#rp [data-y=p]"); q.click("#fb"); q.fill("#fp", "1,5"); q.click("[data-wy]"); q.screenshot(path="/tmp/w-przejazd.png"); q.click("#dlg .pri"); q.wait_for_selector("#dlg", state="hidden")
    r = P()["costs"][-1]; assert r["tr"] == w["id"]; q.click(f"[data-c='{r['id']}']"); q.click("#dlg .pri"); q.wait_for_selector("#dlg", state="hidden"); assert P()["costs"][-1]["tr"] == w["id"]
    q.click(f"[data-c='{r['id']}']"); q.click("[data-wy]"); q.click("#dlg .pri"); q.wait_for_selector("#dlg", state="hidden"); assert "tr" not in P()["costs"][-1]
    # usunięcie zostawia wpisy, „Cofnij” oddaje etykiety; „wstecz” wraca do pobytu
    n = len(P()["costs"]); q.click(".wycs [data-w]"); q.wait_for_selector(".wramach"); q.click("#ed"); boki(q, "krotki-edycja"); q.screenshot(path="/tmp/w-edycja.png"); q.click("#dl"); q.wait_for_selector("#mm"); assert "wyc" not in P() and len(P()["costs"]) == n and not any("tr" in x for x in P()["costs"])
    q.click("#toast button"); assert len([x for x in P()["costs"] if x.get("tr")]) == 2
    # osobno i z powrotem
    q.click(".wycs [data-w]"); q.wait_for_selector(".wramach"); q.click("#ed"); q.click("#wos"); assert len(S_(q)["trips"]) == 2 and len(P(1)["costs"]) == 2 and len(P()["costs"]) == n - 2 and q.is_visible("#ad"); q.click("#toast button"); assert len(S_(q)["trips"]) == 1 and len(P()["costs"]) == n; q.wait_for_selector(".wramach")
    q.click("#ed"); q.click("#wos"); q.wait_for_selector(".wramach", state="detached"); q.click("#ed"); assert q.get_attribute("[data-wr='']", "aria-pressed") == "true"; q.click("[data-wr=t1]"); assert q.input_value("#wod") == "2027-03-17"; q.click("#dlg .acts .pri"); q.wait_for_selector(".wramach"); assert len(S_(q)["trips"]) == 1 and len(P()["costs"]) == n and "50 €" in tx("#ile")
    q.reload(); q.wait_for_selector(".wramach"); q.click("#bk"); q.wait_for_selector("#mm"); q.click("#wn"); assert q.get_attribute("[data-wr=t1]", "aria-pressed") == "true"; q.click("#cx")
    q.set_viewport_size({"width": 320, "height": 640}); q.evaluate("document.documentElement.style.fontSize='200%'"); boki(q, "pobyt 320x200"); q.click(".wycs [data-w]"); q.wait_for_selector(".wramach"); boki(q, "krotki 320x200"); q.click("#ed"); boki(q, "krotki-edycja 320x200"); c.close()

def do_dokonczenia():
    """przejazd bez spalania zostaje jako szkic: poza saldem, z kilometrami auta, do dokończenia, usunięcia i „Cofnij”"""
    c, q = bl_telefon(POBYT); q.goto(B); q.evaluate("localStorage['paliwo.auto']=JSON.stringify({km:1043,roz:1000,at:Date.now()-864e5})"); q.reload()
    n = lambda: len(S_(q)["trips"][0]["costs"]); a = lambda: q.evaluate("JSON.parse(localStorage['paliwo.auto'])"); z = lambda: q.evaluate("JSON.parse(localStorage['paliwo.szkice']||'[]')"); tx = lambda s: q.inner_text(s).replace("\u00a0", " ")
    q.click("#au0"); q.click("[data-au]"); q.fill("#cw", "Laax las"); assert not q.query_selector("#pozniej"); q.click("#rp [data-y=p]"); q.click("#dlg .acts .pri"); assert "paliło" in tx("#er"); boki(q, "pozniej"); q.wait_for_timeout(400); q.screenshot(path="/tmp/s-okno.png")
    q.click("#pozniej"); q.wait_for_selector("#dlg", state="hidden"); assert n() == 2 and a()["roz"] == 1043 and len(z()) == 1 and not q.query_selector("#au0")
    assert "Laax las, 43 km" in tx("[data-sz]") and "spalanie, cena litra" in tx("[data-sz]"); boki(q, "start-szkic"); q.wait_for_timeout(400); q.screenshot(path="/tmp/s-start.png")
    # w pobycie: rząd i pytanie przy rozliczaniu
    q.click("[data-t=t1]"); q.wait_for_selector("#mm"); assert "nie wliczone" in tx(".wycs >> nth=0"); boki(q, "pobyt-szkic"); q.click("#rz"); assert "Laax las" in tx("#dlg2"); q.screenshot(path="/tmp/s-rozlicz.png"); q.click("#sz0"); assert not S_(q)["trips"][0]["settle"]
    # usunięcie oddaje kilometry, „Cofnij” je zabiera
    q.click("[data-sz]"); boki(q, "szkic-okno"); q.click("#us"); assert not z() and a()["roz"] == 1000; q.click("#toast button"); assert len(z()) == 1 and a()["roz"] == 1043
    # dokończenie: dzień i kilometry ze szkicu, to samo id
    q.wait_for_timeout(300); q.click("[data-sz]"); s = z()[0]; assert q.input_value("#fk") == "43" and q.input_value("#cw") == "Laax las" and q.input_value("#cd") == s["dt"]
    q.fill("#fl", "6"); q.click("#dlg .acts .pri"); q.click("#pozniej"); q.wait_for_selector("#dlg", state="hidden"); assert z()[0]["l"] == 6 and "spalanie" not in tx("[data-sz]")
    q.wait_for_timeout(300); q.click("[data-sz]"); assert q.input_value("#fl") == "6"; q.click("#fb"); q.fill("#fp", "1,5"); q.click("#dlg .acts .pri"); q.wait_for_selector("#dlg", state="hidden")
    k = S_(q)["trips"][0]["costs"][-1]; assert n() == 3 and k["id"] == s["id"] and k["dt"] == s["dt"] and k["fu"]["km"] == 43 and not z() and a()["roz"] == 1043 and not q.query_selector("[data-sz]"), k; c.close()

def jazdy_z_auta():
    """lista jazd: tam i z powrotem jako jeden przejazd, nauka trasy, podpowiedź z miejscem, pomijanie, gdzie stoi auto, rok"""
    J = json.load(open(__file__.replace("ekrany.py", "jazdy.json"))); st, nw = J["stare"], J["nowe"]; nw[3]["ms"], nw[4]["ms"] = st[0]["ms"], st[1]["ms"]; DOM, CEL = {"sz": 47.1, "dl": 9.5}, {"sz": 46.81, "dl": 9.26}
    d = json.loads(json.dumps(POBYT)); d["trips"].append({"id": "t2", "name": "Chur", "cur": "EUR", "at": 2, "mies": 1, "ppl": ["me", "o"], "settle": [], "costs": []})
    odp = {"km": int(st[0]["do"]), "jazdy": st[:1], "postoj": {**CEL, "km": st[0]["do"], "at": 1805300000000}}; pytania = []
    c, q = bl_telefon(d); q.add_init_script("if(!localStorage['paliwo.auto'])localStorage['paliwo.auto']=JSON.stringify({n:'Testowe',km:%d,roz:%d,pleos:{marka:'kia',id:'i',secret:'s',vin:'V1'}})" % (int(st[0]["od"]), int(st[0]["od"])))
    def auto(r): pytania.append(json.loads(r.request.post_data)); r.fulfill(json={"auta": [], "vin": "V1", "at": 1805300000000, **odp}, headers={"Access-Control-Allow-Origin": "*"})
    c.route("**/functions/v1/paliwo-pleos", auto)
    c.route("**/photon.komoot.io/reverse**", lambda r: r.fulfill(json={"features": [{"properties": {"street": "Testowa", "housenumber": "<3>", "city": "Laax" if "46.81" in r.request.url else "Vaduz"}}]}, headers={"Access-Control-Allow-Origin": "*"}))
    a = lambda: q.evaluate("JSON.parse(localStorage['paliwo.auto'])"); z = lambda: q.evaluate("JSON.parse(localStorage['paliwo.jazdy'])"); tx = lambda s="#dlg": q.inner_text(s).replace("\u00a0", " ")
    pyt = lambda: (q.evaluate("(()=>{const x=JSON.parse(localStorage['paliwo.auto']);x.pytane=0;localStorage['paliwo.auto']=JSON.stringify(x)})()"), q.evaluate("location.hash=''"), q.reload(), q.wait_for_timeout(300))
    q.goto(B); q.wait_for_selector("#gdzauto:has-text('Testowa <3>, Laax')"); assert "destination=46.81,9.26" in q.get_attribute("#gdzauto", "href") and "Jazdy do sprawdzenia: 1" in tx("#au0"); boki(q, "gdzie auto"); assert pytania[0]["jazdy"] == {"od": 0, "km": 0}
    odp.update(km=int(st[-1]["do"]), jazdy=st, postoj={**DOM, "km": st[-1]["do"], "at": 1805350000000}); pyt(); q.wait_for_selector("#gdzauto:has-text('Vaduz')"); assert len(z()["j"]) == 3 and pytania[-1]["jazdy"]["km"] == st[0]["do"]; q.screenshot(path="/tmp/j-start.png")
    # tam i powrót razem
    q.click("#au0"); q.wait_for_selector("[data-j]"); assert not q.is_visible("#jdod") and not q.query_selector("#jtak"); q.click(f"[data-j='{st[0]['s']}']"); assert "14,5 km" in tx("#jdod"); q.click(".jpow"); assert "29 km" in tx("#jdod"); boki(q, "jazdy lista"); q.screenshot(path="/tmp/j-lista.png")
    q.click("#jdod"); assert q.input_value("#fk") == "29" and "ktoś siedział" in tx() and q.input_value("#cd") == "2027-03-10" and q.is_visible("#gd"); q.select_option("#gd", "t1"); assert q.input_value("#fk") == "29"
    q.fill("#cw", "Laax"); q.keyboard.press("Tab"); q.fill("#fl", "6,4"); q.click("#rp [data-y=p]"); q.click("#fb"); q.fill("#fp", "1,5"); q.click("#cq [data-p=o]"); q.click("#dlg .acts .pri"); q.wait_for_selector("#dlg", state="hidden")
    k = S_(q)["trips"][0]["costs"][-1]; assert k["fu"]["km"] == 29 and [j.get("st") for j in z()["j"]] == [1, 1, None] and z()["tr"][0]["n"] == "Laax" and len(z()["tr"][0]["nogi"]) == 2 and abs(a()["roz"] - (int(st[0]["od"]) + 29)) < .01
    # pominięcie, Cofnij, przywrócenie z „Ostatnio załatwione”
    q.wait_for_timeout(300); q.click("#au0"); q.click("[data-j]"); q.click("#jpom"); assert "Nie ma jazd" in tx() and z()["tr"][-1].get("pr") == 1; q.click("#toast button"); assert len(z()["tr"]) == 1 and q.is_visible("[data-j]")
    q.click("[data-j]"); q.click("#jpom"); klik = lambda s: q.evaluate("s=>document.querySelector(s).click()", s); klik("#jzal summary"); klik("[data-pr]"); assert q.is_visible("[data-j]"); q.click("[data-j]"); q.click("#jpom"); q.click("#cx"); assert not q.query_selector("#au0"), (tx("#au0"), a(), [(j["km"], j.get("st")) for j in z()["j"]])
    # nowe jazdy: znana trasa jest pewna, dojazd bez pasażera zwykle pomijany, reszta do wyboru
    odp.update(km=int(nw[3]["do"]), jazdy=nw[:4], postoj={**CEL, "km": nw[3]["do"], "at": 1805360000000}); pyt(); odp.update(km=int(nw[4]["do"]), jazdy=nw, postoj={**DOM, "km": nw[4]["do"], "at": 1805364000000}); pyt()
    q.wait_for_selector("#au0:has-text('Laax?')"); assert "Jazdy do sprawdzenia: 5" in tx("#au0"); q.screenshot(path="/tmp/j-start2.png"); q.click("#au0"); q.wait_for_selector("#jtak"); t = tx()
    assert all(s in t for s in ["Laax?", "29,2 km", "to samo", "Te trasy zwykle pomijasz", "Pozostałe", "ktoś jechał, otwierano też tylne drzwi"]), t; assert "zgodne w 9" in t or "zgodne w 100" in t, t; boki(q, "jazdy podpowiedź"); q.screenshot(path="/tmp/j-podp.png"); q.evaluate("document.querySelector('#dlg').scrollTop=9999"); q.screenshot(path="/tmp/j-podp2.png")
    klik("#jpry"); assert "Te trasy" not in tx(); klik("#jtak"); assert q.input_value("#cw") == "Laax" and q.input_value("#fk") == "29,2" and q.input_value("#fl") == "6,4" and "Zwykle na tej trasie" in tx("#fls") and q.eval_on_selector("#gd", "e=>e.value") == "t1"
    assert q.eval_on_selector_all("#cq [aria-pressed=true]", "l=>l.map(e=>e.dataset.p)") == ["o"]; boki(q, "przejazd z podpowiedzi"); q.screenshot(path="/tmp/j-przejazd.png")
    q.wait_for_function("document.querySelector('#ca').value!=''")
    if not q.is_visible("#fp"): q.click("#fb")
    q.fill("#fp", "1,5"); q.click("#dlg .acts .pri"); q.wait_for_selector("#dlg", state="hidden"); k = S_(q)["trips"][0]["costs"][-1]; assert k["w"] == "Laax" and k["fu"]["l"] == 6.4 and z()["tr"][0]["prz"][-1]["pot"] == 1
    # usunięty przejazd oddaje jazdy, „Cofnij” je zabiera
    q.evaluate("location.hash='#t1'"); q.wait_for_selector("#mm"); q.wait_for_timeout(400); q.click(f"[data-c='{k['id']}']"); q.click("#dl"); assert len([j for j in z()["j"] if not j.get("st")]) == 4; q.click("#toast button"); assert len([j for j in z()["j"] if not j.get("st")]) == 2
    # to coś innego: trafia na listę i nie wraca
    q.evaluate("(()=>{const x=JSON.parse(localStorage['paliwo.v1']);x.trips[0].costs=x.trips[0].costs.filter(c=>c.id!='%s');localStorage['paliwo.v1']=JSON.stringify(x);const z=JSON.parse(localStorage['paliwo.jazdy']);z.j.forEach(j=>{if(j.id=='%s')j.st=0});localStorage['paliwo.jazdy']=JSON.stringify(z)})()" % (k["id"], k["id"])); q.reload(); q.wait_for_selector("#mm"); q.click("#au0"); q.click("#jnie"); assert not q.query_selector("#jtak") and "29,2 km" in tx("#jdod")
    q.click("#jrok"); assert "Laax" in tx() and "%" in tx(); boki(q, "rok"); q.wait_for_timeout(300); q.screenshot(path="/tmp/j-rok.png"); klik("#jkas"); assert len(z()["j"]) == 1 and not z()["tr"]; q.click("#toast button"); assert len(z()["j"]) == 8
    q.evaluate("location.hash=''"); q.wait_for_selector("#moje"); q.click("#moje"); q.wait_for_selector("#aujaz"); boki(q, "auto z jazdami"); q.wait_for_timeout(300); q.screenshot(path="/tmp/j-auto.png", full_page=False); c.close()
    for w in (320,):
        c, q = bl_telefon(d); q.set_viewport_size({"width": w, "height": 640}); q.add_init_script("localStorage['paliwo.auto']=JSON.stringify({n:'Testowe',km:%d,roz:%d});localStorage['paliwo.jazdy']=JSON.stringify({j:%s,tr:[],p:[]})" % (int(nw[-1]["do"]), int(nw[0]["od"]), json.dumps(nw)))
        q.goto(B); q.click("#au0"); q.click("[data-j]"); boki(q, "jazdy wąsko"); q.screenshot(path="/tmp/j-wasko.png"); q.click("#jrok"); boki(q, "rok wąsko"); c.close()

def historia_jazd():
    """wszystkie jazdy: lista po dniach, połączenie z dawnym wpisem, nazwanie bez kosztów, starsze jazdy, szczegóły"""
    J = json.load(open(__file__.replace("ekrany.py", "jazdy.json"))); st, nw = J["stare"], J["nowe"]; d = json.loads(json.dumps(POBYT))
    d["trips"][0]["costs"].append(W("c7", "Laax", 2.8, "2027-03-10", sp=["me", "o"], at=9, fu={"km": 28.4, "l": 6.4, "p": 1.5, "c": {"lat": 46.8, "lng": 9.26, "k": "CH"}}))
    c, q = bl_telefon(d); q.add_init_script("if(!localStorage['paliwo.auto']){localStorage['paliwo.auto']=JSON.stringify({n:'Testowe',km:%d,roz:%d,pytane:Date.now(),daneO:Date.now(),pleos:{marka:'kia',id:'i',secret:'s',vin:'V1'}});localStorage['paliwo.jazdy']=JSON.stringify({j:%s,tr:[],p:[]})}" % (int(st[2]["do"]), int(st[2]["do"]), json.dumps([{**x, "st": 3} for x in st])))
    pyt = []; stara = {**nw[1], "s": st[0]["s"] - 5 * 86400000}
    def auto(r):
        x = json.loads(r.request.post_data)["jazdy"]; pyt.append(x); r.fulfill(json={"auta": [], "vin": "V1", "at": 1, "km": int(st[2]["do"]), "jazdy": [stara] if len(pyt) == 1 else []}, headers={"Access-Control-Allow-Origin": "*"})
    c.route("**/functions/v1/paliwo-pleos", auto); z = lambda: q.evaluate("JSON.parse(localStorage['paliwo.jazdy'])"); tx = lambda s="#dlg": q.inner_text(s).replace("\u00a0", " "); klik = lambda s: q.evaluate("s=>document.querySelector(s).click()", s)
    q.goto(B); q.click("#moje"); q.click("#aurok"); assert q.locator("[data-jz]").count() == 3 and tx().count("Laax") == 4 and z()["tr"][0]["n"] == "Laax", tx(); boki(q, "wszystkie jazdy"); q.wait_for_timeout(300); q.screenshot(path="/tmp/h-lista.png")
    q.evaluate("document.querySelector('#dlg').scrollTop=300"); q.screenshot(path="/tmp/h-lista2.png")
    klik(f"[data-jz='{st[2]['s']}']"); assert "Tylko w historii" in tx() and "km/h" in tx(); boki(q, "jedna jazda"); q.screenshot(path="/tmp/h-jazda.png"); klik("#jnzo"); assert "Wpisz nazwę" in tx("#er")
    ile = len(S_(q)["trips"][0]["costs"]); q.fill("#jnz", "Praca <b>"); klik("#jnzo"); q.wait_for_selector("[data-jz]"); assert "Praca <b>" in tx() and [t["n"] for t in z()["tr"]].count("Praca <b>") == 1 and len(S_(q)["trips"][0]["costs"]) == ile; klik("#toast button"); assert "Praca" not in tx()
    klik(f"[data-jz='{st[2]['s']}']"); klik("[data-nz]"); q.wait_for_selector("[data-jz]"); assert [j.get("n") for j in z()["j"]] == ["Laax"] * 3
    # błędne połączenie da się poprawić i już nie wraca
    klik(f"[data-jz='{st[0]['s']}']"); assert "Połączona z Twoim wpisem" in tx(); q.fill("#jnz", "Chur"); klik("#jnzo"); q.wait_for_selector("[data-jz]"); assert z()["j"][0]["n"] == "Chur" and "id" not in z()["j"][0]
    klik("#jstar"); q.wait_for_function("document.querySelector('#jstart')?.textContent.includes('Starsze jazdy: 1')"); assert len(pyt) == 3 and all(x["do"] > x["od"] for x in pyt) and pyt[1]["do"] == pyt[0]["od"] and len(z()["j"]) == 4 and z()["j"][0]["st"] == 3 and q.locator("[data-jz]").count() == 4
    klik("#jstar"); q.wait_for_function("document.querySelector('#jstart')?.textContent.includes('nie ma starszych')"); klik("#cx"); assert not q.query_selector("#au0"); c.close()

def trasa_z_mapy():
    """link Google Maps i nazwa: podobne jazdy z procentem, zapamiętanie, podpowiedź przy następnej jeździe, usunięcie, brak sieci"""
    J = json.load(open(__file__.replace("ekrany.py", "jazdy.json"))); st, nw, mp = J["stare"], J["nowe"], J["mapa"]; d = json.loads(json.dumps(POBYT)); d["trips"][0]["dom"] = {"n": "Vaduz", "lat": 47, "lng": 9.5}
    c, q = bl_telefon(d); q.add_init_script("if(!localStorage['paliwo.auto']){localStorage['paliwo.auto']=JSON.stringify({n:'Testowe',km:%d,roz:%d});localStorage['paliwo.jazdy']=JSON.stringify({j:%s,tr:[],p:[]})}" % (int(nw[2]["do"]), int(nw[2]["do"]), json.dumps([{**x, "st": 3} for x in st + nw[:3]])))
    osrm = []; stan = {"zle": False}
    def droga(r):
        osrm.append(r.request.url)
        if stan["zle"]: return r.abort()
        r.fulfill(json={"routes": [{"distance": 14550, "duration": 1100, "geometry": {"coordinates": mp[i]}} for i in (1, 0)]}, headers={"Access-Control-Allow-Origin": "*"})
    c.route("https://router.project-osrm.org/**", droga); c.route("https://routing.openstreetmap.de/**", droga); foton = []
    c.route("https://photon.komoot.io/**", lambda r: (foton.append(r.request.url), r.fulfill(json={"features": [{"properties": {"name": "Sklep Testowy", "city": "Laax", "countrycode": "CH", "type": "house", "osm_key": "shop"}, "geometry": {"coordinates": mp[0][-1]}}]}, headers={"Access-Control-Allow-Origin": "*"})))
    c.route("https://geocoding-api.open-meteo.com/**", lambda r: r.fulfill(json={"results": []}, headers={"Access-Control-Allow-Origin": "*"}))
    z = lambda: q.evaluate("JSON.parse(localStorage['paliwo.jazdy'])"); tx = lambda s="#dlg": q.inner_text(s).replace("\u00a0", " "); klik = lambda s: q.evaluate("s=>document.querySelector(s).click()", s)
    q.goto(B); q.click("#moje"); q.click("#aurok"); klik("#jszt"); boki(q, "trasa z mapy"); q.wait_for_timeout(300); q.screenshot(path="/tmp/m-form.png"); q.click("#tsz"); assert "Wpisz cel" in tx("#er")
    # brak sieci: czytelny błąd, okno zostaje
    stan["zle"] = True; LINK = "https://www.google.com/maps/dir/47.0,9.5/Sklep/@47,9.5,12z/data=!4m9!4m8!1m0!1m5!1m1!1s0x0:0x0!2m2!1d%s!2d%s" % tuple(mp[0][-1]); q.fill("#tq", LINK); q.wait_for_timeout(500); assert not foton
    q.click("#tsz"); q.wait_for_function("document.querySelector('#er')?.textContent.includes('Nie udało się policzyć trasy')"); stan["zle"] = False
    q.click("#tsz"); q.wait_for_selector("[data-w]"); assert "alternatives=3" in osrm[-1] and "overview=full" in osrm[-1]; l = q.locator("[data-w]").all_inner_texts(); assert len(l) >= 2 and all("9" in x.split("\n")[-1] for x in l[:2]) and any("powrót" in x for x in l[:2]), l
    q.wait_for_timeout(300); q.screenshot(path="/tmp/m-wyniki.png"); assert q.locator("[data-w][aria-pressed=true]").count() == 2 and "wspólne" in tx("#wop") and q.query_selector("#wrys .stara") and q.input_value("#wn").startswith("Sklep"), (l, tx("#wop"), q.input_value("#wn"), z().get("lustro")); boki(q, "podobne jazdy"); q.wait_for_timeout(300); q.screenshot(path="/tmp/m-wyniki.png")
    a = tx("#wop"); q.click("[data-w] >> nth=1"); assert tx("#wop") != a; q.click("[data-w] >> nth=1"); q.fill("#wn", "Sklep"); q.click("#wza"); q.wait_for_selector("#jszt"); assert "Zapamiętane trasy" in tx() and [j.get("n") for j in z()["j"]][:3] == ["Sklep", "Sklep", None] and not any(n.get("zm") for t in z()["tr"] for n in t["nogi"]), z()["tr"]
    q.evaluate("document.querySelector('.jszt').scrollIntoView({block:'center'})"); boki(q, "zapamiętane trasy"); q.screenshot(path="/tmp/m-trasy.png"); klik("[data-tr]"); q.wait_for_selector("[data-w]"); assert "Najbardziej podobne" in tx() and not q.query_selector("#wza"); q.click("#wwr")
    klik("[data-trx]"); assert not z()["tr"] and not q.query_selector("[data-tr]"); klik("#toast button"); assert q.query_selector("[data-tr]")
    # z nazwy, bez żadnej jazdy: trasa z mapy czeka i podpowiada pierwszą
    q.evaluate("(()=>{const z={j:%s,tr:[],p:[]};localStorage['paliwo.jazdy']=JSON.stringify(z)})()" % json.dumps([{**st[2], "st": 3}])); klik("#jszt"); q.fill("#tq", "Sklep"); q.wait_for_selector("#tl [data-j]"); q.click("#tl [data-j]"); q.click("#tsz"); q.wait_for_selector("#wza"); assert "Nie ma jeszcze podobnej jazdy" in tx("#wop"); q.click("#wza"); q.wait_for_selector("#jszt")
    assert "z mapy, jeszcze bez jazdy" in tx() and len(z()["tr"]) == 2 and z()["tr"][0]["nogi"][0]["zm"] == 1, (tx()[:900], [(t["n"], t["prz"]) for t in z()["tr"]]); klik("#cx")
    q.evaluate("(()=>{const z=JSON.parse(localStorage['paliwo.jazdy']);z.j.push(%s);localStorage['paliwo.jazdy']=JSON.stringify(z);const a=JSON.parse(localStorage['paliwo.auto']);a.roz-=15;localStorage['paliwo.auto']=JSON.stringify(a)})()" % json.dumps(nw[3])); q.reload(); q.wait_for_selector("#au0:has-text('Sklep?')".replace("Sklep", "Sklep Testowy") if "Testowy" in z()["tr"][0]["n"] else "#au0:has-text('Sklep?')"); q.click("#au0"); assert "Bardzo podobna droga" in tx() or "Pewne" in tx(), tx()
    q.click("#jtak"); assert "Sklep" in q.input_value("#cw") and q.input_value("#fl") == ""; c.close()

for f in [znaki, start, skrot, powtorka_trasy, zapis_widac, okno_zjezdza, rozlicz_miesiac, ceny_bez_sieci, paliwo_miesiace, pasek_miesiecy, skad_kwota, przesuniecie, final_rozliczenia, cele_w_rzedzie, ustawienia_zwiniete, paragon_na_gorze, zwarty, podwojny_wpis, dane_do_przelewu, podsumowanie_pobytu, auto_licznik, krotkie_w_pobycie, do_dokonczenia, jazdy_z_auta, historia_jazd, trasa_z_mapy]:
    f(); print(" ", f.__name__, "ok")
