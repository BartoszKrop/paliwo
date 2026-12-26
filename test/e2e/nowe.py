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


for f in [znaki]:
    f(); print(" ", f.__name__, "ok")
