from playwright.sync_api import sync_playwright as P
import json,re
B="http://localhost:8123/"
with P() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"]); errs=[]
    def telefon(**k):
        c=b.new_context(**{"viewport":{"width":390,"height":844},"device_scale_factor":2,"locale":"pl-PL",**k})
        # nic nie wychodzi poza ten komputer; dokładniejsze trasy dodane później mają pierwszeństwo. Bez mapa.js apka pokazuje listę cen (z service workerem plik musi być, inaczej się nie zainstaluje)
        c.route(lambda u:not u.startswith(("http://localhost:","blob:","data:")),lambda r:r.abort()); k.get("service_workers")=="block" and c.route("**/mapa.js",lambda r:r.abort())
        c.route("**/api.frankfurter.dev/**",lambda r:r.fulfill(json={"rates":{"PLN":4.5}}))
        q=c.new_page(); q.on("pageerror",lambda e:errs.append(str(e))); q.on("console",lambda m:m.type=="error" and errs.append(m.text)); return c,q
    c,q=telefon(); q.goto(B)
    assert "Dokąd jedziesz?" in q.inner_text("#nt") and q.locator(".bar").count()==0
    # start: skromny pasek Mountained, żadnego stanu zapisu
    m=q.locator("#mn0"); assert m.get_attribute("href")=="https://mountained.pl" and "noopener" in m.get_attribute("rel") and "Planuj wyjazdy w góry" in m.inner_text() and q.locator("#st,.kropka").count()==0 and "zapis" not in q.inner_text("#app").lower()
    otwarte=lambda:q.evaluate("document.querySelector('dialog').open")
    dane=lambda:q.evaluate("JSON.parse(localStorage['paliwo.v1'])")
    def boki(q,gdzie):
        w=q.evaluate("innerWidth"); assert q.evaluate("document.documentElement.scrollWidth")<=w,gdzie
        # nic nie wystaje, także w oknie, które samo przycina
        z=q.evaluate("""()=>[...document.querySelectorAll('#app *,dialog[open] *')].filter(e=>{const r=e.getBoundingClientRect();return !e.closest('.sr')&&!e.closest('svg')&&r.width&&(r.right>innerWidth+.5||r.left<-.5)}).map(e=>e.tagName+'.'+e.className+' '+e.textContent.slice(0,30))""")
        assert not z,(gdzie,z)
    def new(name,ppl):
        q.click("#nt"); q.fill("#tn",name)
        for x in ppl: q.fill("#tp",x); q.press("#tp","Enter")
        q.click("dialog .pri")
    new("Zillertal",["Ola","Kuba","<b>Zo"])
    def cost(a,w,cu=None,**k):
        q.click("#ad"); q.fill("#ca",a); q.fill("#cw",w)
        if cu: q.select_option("#cc",cu); q.wait_for_function("document.querySelector('#cr').value")
        for x in k.get("off",[]): q.click(f"#cq >> text={x}")
        if k.get("by"): q.click(f"#cb >> text={k['by']}")
        q.click("dialog .pri"); assert not otwarte(),q.inner_text("#er")
    # paliwo z trasy; tam i z powrotem podwaja kilometry
    q.click("#ad"); q.click("#fb"); q.fill("#fk","600"); q.fill("#fl","7,2"); q.fill("#fp","6,45"); assert q.input_value("#ca")=="278,64"
    q.click("#ft"); assert q.get_attribute("#ft","aria-pressed")=="true" and q.input_value("#ca")=="557,28" and "1200 km" in q.inner_text("#fs")
    q.click("#ft"); assert q.input_value("#ca")=="278,64"; q.click("#ft"); q.click("dialog .pri")
    assert dane()["trips"][0]["costs"][0]["fu"]=={"km":1200,"l":7.2,"p":6.45,"r":1} and dane()["fuel"]=={"l":7.2}
    q.click("[data-c]"); assert q.input_value("#fk")=="600" and q.get_attribute("#ft","aria-pressed")=="true" and "1200 km" in q.inner_text("#fs") and q.input_value("#ca")=="557,28"; q.click("#cx")
    cost("60","Karnet","CHF",by="Ola",off=["Kuba"])
    q.click("#ad"); assert q.input_value("#cc")=="CHF"; q.select_option("#cc","PLN"); q.fill("#ca","100"); q.click("#cs >> text=Jedzenie"); assert q.input_value("#cw")=="Jedzenie" and not q.is_visible("#fb"); q.click("#cm")
    q.fill("#cz .am:nth-child(1) input","40"); q.click("dialog .pri"); assert "sumują" in q.inner_text("#er")
    q.fill("#cz .am:nth-child(2) input","60"); assert q.inner_text("#er")==""; q.mouse.click(200,5); assert otwarte(); q.click("dialog .pri")
    x=q.inner_text("#app"); assert all(w in x for w in("Płacisz za wszystkich","Płaci Ola, dzielą: Ty, Ola, <b>Zo","Płacisz, nierówny podział")),x
    assert q.evaluate("document.querySelectorAll('.wyjazd b b').length")==0
    q.click("[data-pay]"); q.fill("#pa","50"); q.click("dialog .pri")
    q.click("text=Oddane (1)"); q.click("[data-un]")
    q.click("[data-c]"); q.click("#dl"); q.click("#toast button"); assert q.locator("[data-c]").count()==3
    # okno osoby: kwota i udziały zgadzają się z bilansem
    q.click(".ekipa button >> nth=1"); x=q.inner_text("dialog"); assert "Ola" in x and "Do dostania" not in x and "Do oddania" in x and "Udział razem" in x and "289,32" in x,x
    boki(q,"osoba"); q.mouse.click(200,5); assert not otwarte()
    q.click("text=Karnet"); q.fill("#cr","4,4"); q.click("#db"); q.fill("#cd","2026-12-20"); q.wait_for_timeout(200); assert q.input_value("#cr")=="4,4"; q.click("dialog .pri"); assert "264" in q.inner_text("#app") and dane()["trips"][0]["costs"][1]["fm"]==1
    q.click("#ed"); q.click("#tl >> text=Kuba"); q.fill("#tp","Jakub"); q.click("#ta"); assert q.locator("#ts button").count()==0; q.click("dialog .pri"); assert "Jakub" in q.inner_text("#app") and "Kuba" not in q.inner_text("#app")
    # wysyłanie: obraz prosto z kliknięcia, bez udostępniania pobiera PNG
    q.evaluate("""()=>{window.S=[];navigator.canShare=d=>!!d.files;navigator.share=d=>{S.push({n:d.files?.[0].name,t:d.files?.[0].type,s:d.files?.[0].size,x:d.text,a:navigator.userActivation.isActive});return Promise.reject(new DOMException('','AbortError'))}}""")
    q.click("#sd"); q.wait_for_selector("#pg canvas"); q.wait_for_selector("#wo:enabled")
    q.click("#wo"); s=q.evaluate("S[0]"); assert s["n"]=="Zillertal.png" and s["t"]=="image/png" and s["s"]>5000 and s["a"],s
    q.wait_for_timeout(50); assert otwarte() and q.inner_text("#er")==""
    q.click("#so >> text=Ola"); q.wait_for_function("document.querySelector('#pg canvas')?.getAttribute('aria-label')?.includes('Ola')");
    q.click("#wt"); s=q.evaluate("S[1].x"); assert "Zillertal" in s and "Ola" in s,s
    q.evaluate("navigator.canShare=undefined")
    with q.expect_download() as d: q.click("#wo")
    assert open(d.value.path(),"rb").read(4)==b"\x89PNG" and not otwarte()
    q.click("#bk"); q.wait_for_selector("#nt"); assert q.evaluate("location.hash")==""; new("Dolomity",["ola"]); cost("80","Parking")
    # ostatni dług: tablica „koniec” i animacja tylko raz
    assert q.locator(".szyld.koniec").count()==0; q.click("[data-pay]"); q.click("dialog .pri"); q.wait_for_selector(".szyld.koniec.nowy"); assert "Wszyscy rozliczeni" in q.inner_text(".szyld") and q.locator("[data-pay]").count()==0
    q.click("#bk"); q.wait_for_selector("#nt"); assert "Rozliczone" in q.inner_text(".tablica.koniec"); q.click(".tablica.koniec"); q.wait_for_selector(".szyld.koniec"); assert q.locator(".nowy").count()==0
    q.click("text=Oddane (1)"); q.click("[data-un]"); assert q.locator(".szyld.koniec").count()==0; q.click("#bk"); q.wait_for_selector("#nt")
    # start nie sumuje osób z różnych wyjazdów; osoba pokazuje tylko ten wyjazd
    assert "Z każdym" not in q.inner_text("#app") and q.locator("#app [data-o]").count()==0; q.click(".tablica >> text=Dolomity"); q.click(".ekipa button >> nth=1"); x=q.inner_text("dialog"); assert "Udział w wydatkach" in x and "Zillertal" not in x,x; q.click("#cx"); assert q.locator(".razem").count()==0; q.click("#bk"); q.wait_for_selector("#nt")
    assert len(dane()["ppl"])==3
    with q.expect_download() as d: q.click("#bk"); q.click("text=Zapisz plik")
    d.value.save_as("/tmp/k.json")
    q.evaluate("navigator.serviceWorker.ready.then(()=>1)"); c.set_offline(True); q.reload(); assert q.locator("[data-t]").count()==2; print("offline ok")
    # nowa wersja: odświeża raz, ale dopiero po zamknięciu okna
    q.evaluate("window.stara=1"); q.click("#nt"); q.evaluate("navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))"); q.wait_for_timeout(300); assert q.evaluate("window.stara")==1
    q.click("#cx"); q.wait_for_function("!window.stara"); q.wait_for_selector("[data-t]"); print("odświeżenie ok")
    errs[:]=[e for e in errs if "ERR_INTERNET_DISCONNECTED" not in e]
    q.evaluate("localStorage.clear()"); q.reload(); q.click("#bk"); q.set_input_files("#fi","/tmp/k.json"); q.wait_for_selector("[data-t]"); assert q.locator("[data-t]").count()==2
    q.set_viewport_size({"width":320,"height":640}); q.click("[data-t]"); q.wait_for_selector("#ad"); boki(q,"320")
    q.click("#ed"); q.click("#dl"); q.click("#dl"); q.wait_for_selector("#nt"); assert q.locator("[data-t]").count()==1; q.click("#toast button"); assert q.locator("[data-t]").count()==2
    # długie imiona, 9 osób, wielkie kwoty: 320 px i tekst 200%
    N=["Maksymiliana-Aleksandra-","Wolfeschlegelsteinhausen","Bartłomiej Brzęczyszczyk"]+[f"Osoba {i}" for i in range(5)]
    pp=[{"id":f"p{i}","n":n} for i,n in enumerate(N)]; A=["me"]+[x["id"] for x in pp]
    K=lambda i,by,cu:{"id":f"c{i}","w":"Najdłuższa-możliwa-nazwa-wydatku-bez-spacji-na-trasie-xx","a":123456.78,"cu":cu,"dt":"2026-12-20","by":by,"at":i,"sp":A,"fr":4.5}
    T={"id":"dlugi","name":"Donaudampfschifffahrtsgesellschaftskapitän-i-dalej-w-Alpy-xx","cur":"PLN","at":9,"ppl":A,"settle":[{"id":"s","from":"p3","to":"me","a":5,"at":1}],"costs":[K(1,"me","PLN"),K(2,"p1","CHF")]}
    D=json.dumps({"app":"paliwo","ppl":pp,"trips":[T,{**T,"id":"dlugi2","at":8}],"fuel":{},"rates":{}})
    for f in(1,2):
        c2,z=telefon(viewport={"width":320,"height":640},service_workers="block")
        z.add_init_script("localStorage['paliwo.v1']="+json.dumps(D)); z.goto(B); z.evaluate(f"document.documentElement.style.fontSize='{f*100}%'"); z.wait_for_function("document.fonts.ready.then(()=>1)")
        def ok(n): z.wait_for_timeout(300); boki(z,f"{n} x{f}"); z.screenshot(path=f"/tmp/320-{n}-{f}.png")
        ok("start"); z.click("#bk"); ok("dane"); z.click("#cx"); z.click("[data-t]"); z.wait_for_selector("#ad"); z.click("#d1 summary"); z.click("#d2 summary"); ok("wyjazd")
        z.click(".ekipa button >> nth=1"); ok("osoba"); z.click("#cx"); z.click("[data-pay]"); ok("oddane"); z.click("#cx"); z.click("#ed"); ok("edycja"); z.click("#cx")
        z.click("#sd"); z.wait_for_selector("#pg canvas"); ok("wyslij"); z.click("#cx"); z.click("[data-c]"); z.click("#cs >> text=Paliwo"); z.click("#fb"); ok("wydatek"); z.click("#cm"); ok("kwoty")
        c2.close()
    # klawiatura na ekranie: kwota i „Dodaj” nadal widoczne
    q.set_viewport_size({"width":390,"height":480}); q.click("[data-t]"); q.wait_for_selector("#ad"); q.click("#ad"); q.wait_for_timeout(300); q.screenshot(path="/tmp/klawiatura.png")
    for s in("#ca","dialog .pri"): r=q.locator(s).bounding_box(); assert r["y"]>=0 and r["y"]+r["height"]<=480,(s,r)
    for plik in("pobyt.py","ceny.py","mountained.py","start.py","jezyki.py"): exec(open(__file__.replace("ekrany.py",plik)).read())
    # sieć jest w testach odcięta, więc błędy to tylko te z kodu
    errs=[e for e in errs if "Failed to load resource" not in e and "ERR_INTERNET_DISCONNECTED" not in e]; print("errs",errs); assert not errs
