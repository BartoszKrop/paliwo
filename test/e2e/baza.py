from playwright.sync_api import sync_playwright as P
B="http://localhost:8123/"
with P() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"]); errs=[]; off=set()
    def phone():
        c=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,locale="pl-PL",service_workers="block")
        def h(r):
            if c in off: return r.abort()
            x=r.request
            y=c.request.post("http://localhost:8124/"+x.url.split("/")[-1],data=x.post_data)
            r.fulfill(status=y.status,body=y.text(),headers={"access-control-allow-origin":"*","content-type":"application/json"})
        c.route(lambda u:not u.startswith("http://localhost:"),lambda r:r.abort()); c.route("**/rest/v1/rpc/paliwo_*",h); q=c.new_page(); q.on("pageerror",lambda e:errs.append(str(e))); q.goto(B); return c,q
    # stan zapisu jest tylko w oknie danych
    def st(q,t): q.wait_for_selector(".marka #bk"); q.click(".marka #bk"); q.wait_for_function("t=>document.querySelector('#st')?.textContent.includes(t)",arg=t,timeout=9000); q.click("#cx")
    def cost(q,a,w): q.click("#ad"); q.click("[data-k0=Paliwo]"); q.fill("#ca",a); q.fill("#cw",w); q.click("dialog .acts .pri")
    c1,q=phone(); assert "zapis" not in q.inner_text("#app").lower() and q.locator("#st").count()==0
    q.click("#nt"); q.fill("#tn","Alpy"); q.fill("#tp","Ola"); q.click("dialog .acts .pri"); cost(q,"100","Paliwo"); q.click("#bk")
    q.click(".marka #bk"); q.fill("#kd","krotki"); q.click("#kl"); assert "8 znaków" in q.inner_text("#er")
    q.fill("#kd","moj tajny kod"); q.click("#kl"); q.wait_for_selector("text=Utworzyć nowy"); q.screenshot(path="/tmp/baza-a.png"); q.click("#kl"); st(q,"Zapisane")
    q.screenshot(path="/tmp/baza-b.png")
    c2,z=phone(); z.click(".marka #bk"); z.fill("#kd","moj tajny kod"); z.press("#kd","Enter"); z.wait_for_selector("[data-t]"); z.wait_for_timeout(500)
    assert "Alpy" in z.inner_text("#app"),"nowy telefon"
    off.add(c1); q.click("[data-t]"); q.wait_for_selector("#ad"); cost(q,"50","Parking"); q.click("#bk"); q.reload(); st(q,"Czeka"); q.click("[data-t]"); q.wait_for_selector("#ad"); assert "Parking" in q.inner_text("#app"); q.click("#bk"); q.wait_for_selector(".marka #bk")
    z.click("[data-t]"); z.wait_for_selector("#ad"); cost(z,"30","Winieta"); z.click("#bk"); z.wait_for_selector(".marka #bk"); st(z,"Zapisane")
    off.clear(); q.evaluate("dispatchEvent(new Event('online'))"); st(q,"Zapisane"); q.click("[data-t]"); q.wait_for_selector("#ad")
    x=q.inner_text("#app"); assert all(w in x for w in("Paliwo","Parking","Winieta")),x; q.click("#bk")
    q.click("[data-t]"); q.wait_for_selector("#ad"); q.click("#ed"); q.click("#dl"); q.click("#dl"); q.wait_for_selector("#nt"); st(q,"Zapisane"); assert q.locator("[data-t]").count()==0
    q.click(".marka #bk"); q.click("#vb"); q.wait_for_selector("[data-v]"); q.screenshot(path="/tmp/baza-c.png"); q.locator("[data-v]").first.click(); q.wait_for_selector("[data-t]"); st(q,"Zapisane")
    z.evaluate("dispatchEvent(new Event('online'))"); z.wait_for_timeout(800); z.click("[data-t]"); z.wait_for_selector("#ad"); assert "Parking" in z.inner_text("#app")
    q.evaluate("localStorage.clear()"); q.reload(); q.click(".marka #bk"); q.fill("#kd","moj tajny kod"); q.click("#kl"); q.wait_for_selector("[data-t]"); st(q,"Zapisane"); assert q.locator(".kropka").count()==0
    # baza odrzuca kod: kropka na ikonie, w oknie powód i pole na kod
    c1.route("**/rest/v1/rpc/paliwo_wczytaj",lambda r:r.fulfill(status=400,json={"message":"zly_kod"},headers={"access-control-allow-origin":"*"})); q.evaluate("dispatchEvent(new Event('online'))"); q.wait_for_selector(".marka .kropka"); q.click(".marka #bk"); assert "nie przyjmuje kodu" in q.inner_text("#st") and q.is_editable("#kd"); q.screenshot(path="/tmp/baza-d.png")
    c1.unroute("**/rest/v1/rpc/paliwo_wczytaj"); q.fill("#kd","moj tajny kod"); q.click("#kl"); q.wait_for_selector(".marka #bk:not(.kropka)"); st(q,"Zapisane"); assert not errs,errs; print("OK errs",errs)
