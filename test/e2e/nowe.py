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


for f in [znaki, start, skrot]:
    f(); print(" ", f.__name__, "ok")
