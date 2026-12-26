# Błędy z przeglądu zmian; uruchamia go ekrany.py (korzysta z b, B, telefon, boki, errs i json stamtąd)
import datetime
W = lambda i, w, a, dt, **k: {"id": i, "w": w, "a": a, "cu": "EUR", "dt": dt, "by": "me", "at": 1, "sp": ["me", "o"], **k}
DANE = {"app": "paliwo", "ppl": [{"id": "o", "n": "Ola"}], "trips": [{"id": "t1", "name": "Vaduz", "cur": "EUR", "at": 1, "ppl": ["me", "o"], "costs": [W("c1", "Zakupy", 10, "2027-03-02")], "settle": []}]}


def bl_telefon(dane=None, surowe=None, baza=None, sw="block", h=844, adres=""):
    c, q = telefon(viewport={"width": 390, "height": h}, service_workers=sw, timezone_id="Europe/Berlin")
    c.clock.set_fixed_time(datetime.datetime(2027, 3, 18, 10, 0)); q.set_default_timeout(6000)
    wart = {"paliwo.v1": surowe if surowe is not None else json.dumps(dane if dane is not None else DANE)}
    if baza: wart["paliwo.baza"] = json.dumps(baza)
    q.add_init_script("if(!sessionStorage.raz){sessionStorage.raz=1;Object.entries(%s).forEach(([k,v])=>localStorage.setItem(k,v))}" % json.dumps(wart))
    return c, q


def pusto():
    """uszkodzony zapis w telefonie nie może wyczyścić bazy"""
    c, q = bl_telefon(surowe='{"app":"paliwo","ppl":[', baza={"kod": "testowykod1", "rev": 3, "base": DANE}); zapisy = []
    c.route("**/rpc/paliwo_wczytaj", lambda r: r.fulfill(json=[{"rev": 3, "data": None if json.loads(r.request.post_data)["znana"] == 3 else DANE}]))
    def zapisz(r): zapisy.append(json.loads(r.request.post_data)["dane"]); r.fulfill(json=4)
    c.route("**/rpc/paliwo_zapisz", zapisz)
    q.goto(B); q.wait_for_selector("text=Nie udało się odczytać danych w telefonie"); q.wait_for_selector(".tablica >> text=Vaduz"); q.wait_for_timeout(500)
    assert all(z["trips"] for z in zapisy), zapisy; c.close()


def kopia():
    """starszy plik nie kasuje nowszych wpisów po cichu"""
    c, q = bl_telefon({**DANE, "trips": [{**DANE["trips"][0], "costs": [W(f"c{i}", "Zakupy", 10, "2027-03-02") for i in range(7)]}]}); q.goto(B)
    stary = json.dumps({**DANE, "trips": [{**DANE["trips"][0], "costs": [W("c0", "Zakupy", 10, "2027-03-02"), W("n1", "Parking", 4, "2027-03-02")]}]})
    ile = lambda: len(q.evaluate("JSON.parse(localStorage['paliwo.v1'])")["trips"][0]["costs"])
    def wczytaj(): q.click(".marka #bk"); q.set_input_files("#fi", files=[{"name": "p.json", "mimeType": "application/json", "buffer": stary.encode()}]); q.wait_for_selector("text=W pliku brakuje wpisów, które masz w telefonie: 6")
    wczytaj(); assert ile() == 7; q.click("#ko-d"); assert ile() == 8
    q.click("#toast button"); assert ile() == 7
    wczytaj(); q.click("#ko-z"); assert ile() == 2; c.close()


def mapaoff():
    """biblioteka mapy zostaje w telefonie po pierwszym otwarciu mapy"""
    c, q = bl_telefon(sw="allow"); c.route("**/tiles.openfreemap.org/**", lambda r: r.abort())
    q.goto(B); q.evaluate("navigator.serviceWorker.ready.then(()=>1)"); q.reload(); q.wait_for_function("navigator.serviceWorker.controller!==null")
    q.click("#pal")
    for _ in range(60):
        if q.evaluate("async()=>(await Promise.all(['js','css'].map(x=>caches.match('lib/maplibre-gl-5.24.2.'+x)))).every(Boolean)"): break
        q.wait_for_timeout(250)
    else: raise AssertionError("lib/ nie trafiło do pamięci")
    c.close()


TRZY = {"app": "paliwo", "ppl": [{"id": "o", "n": "Ola"}, {"id": "k", "n": "Kuba"}], "trips": [{"id": "t1", "name": "Vaduz", "cur": "EUR", "at": 1, "ppl": ["me", "o", "k"], "costs": [], "settle": []}]}


def grosz():
    """„po …” nie udaje dokładnej kwoty, gdy się nie dzieli"""
    c, q = bl_telefon(TRZY, adres="#t1"); q.goto(B + "#t1"); q.click("#ad"); q.click("[data-k0=Zakupy]"); tx = lambda: q.inner_text("#su").replace("\u00a0", " ")
    q.fill("#ca", "10"); assert tx() == "po ok. 3,33 €", tx()
    q.fill("#ca", "9"); assert tx() == "po 3 €", tx(); c.close()


def skos():
    """czerwony skos zaczyna się pod przełącznikiem miesiąca także przy długiej nazwie"""
    d = {**DANE, "trips": [{**DANE["trips"][0], "name": "Vaduz i Feldkirch co tydzień", "mies": 1, "settle": [{"id": "s1", "from": "o", "to": "me", "a": 5, "at": 1, "m": "2027-03"}]}]}
    c, q = bl_telefon(d); q.goto(B + "#t1"); q.wait_for_selector(".szyld.koniec")
    gora, dol = q.evaluate("""()=>{const s=document.querySelector('.szyld.koniec'),p=s.querySelector('.pod-mies');
      return [p?p.getBoundingClientRect().top:s.getBoundingClientRect().top+parseFloat(getComputedStyle(s,'::after').top),s.querySelector('.mies').getBoundingClientRect().bottom]}""")
    assert gora >= dol, (gora, dol); boki(q, "skos"); c.close()


def cofnij():
    """„Cofnij” da się nacisnąć także po otwarciu okna"""
    c, q = bl_telefon(); q.goto(B + "#t1"); ile = lambda: len(q.evaluate("JSON.parse(localStorage['paliwo.v1'])")["trips"][0]["costs"])
    q.click("[data-c]"); q.click("#dl"); assert ile() == 0; q.click("#ad"); q.wait_for_timeout(350)
    q.click("#toast button", timeout=2000); assert ile() == 1
    # okno rysowane od nowa nie gubi komunikatu
    q.click("#cx"); q.click("[data-c]"); q.click("#dl"); q.click("[data-o] >> nth=0"); q.wait_for_timeout(350); q.click("#toast button", timeout=2000); assert ile() == 1; c.close()


for f in [pusto, kopia, mapaoff, grosz, skos, cofnij]:
    f(); print(" ", f.__name__, "ok")
