# Angielski i niemiecki, zmiana języka, rozliczenie w innym języku niż aplikacja; uruchamia go ekrany.py (korzysta z telefon, boki, B, errs i json stamtąd)
import datetime,os,re
ZRZ="/tmp/shots9"; os.makedirs(ZRZ,exist_ok=True)
JD={"app":"paliwo","fuel":{},"rates":{},"ppl":[{"id":"o","n":"Ola"},{"id":"k","n":"Maximilian"}],"trips":[
    {"id":"v","name":"Vaduz","cur":"EUR","mies":1,"at":2,"ppl":["me","o","k"],"settle":[],"costs":[
        {"id":"c1","w":"Feldkirch","a":6.29,"cu":"EUR","dt":"2027-03-12","by":"me","at":1,"sp":["me","o","k"],"fu":{"km":48,"l":7.2,"p":1.82,"r":1}},
        {"id":"c2","w":"Zakupy","a":1240.5,"cu":"EUR","dt":"2027-03-13","by":"me","at":2,"sp":["me","o"]},
        {"id":"c3","w":"Parking","a":12,"cu":"EUR","dt":"2027-01-13","by":"o","at":3,"sp":["me","o"]}]},
    {"id":"w","name":"Wyjazd","cur":"PLN","at":1,"ppl":["me","o","k"],"settle":[],"costs":[{"id":"d1","w":"Paliwo","a":90,"cu":"PLN","dt":"2027-02-02","by":"o","at":1,"sp":["me","o","k"]}]}]}
def obcy(loc,w=390,d=JD,**k):
    c,q=telefon(viewport={"width":w,"height":844},service_workers="block",timezone_id="Europe/Berlin",locale=loc,**k)
    c.clock.set_fixed_time(datetime.datetime(2027,3,18,10,0)); q.set_default_timeout(6000)
    if d: q.add_init_script("if(!localStorage['paliwo.v1'])localStorage['paliwo.v1']="+json.dumps(json.dumps(d)))
    q.goto(B); q.wait_for_function("document.fonts.ready.then(()=>1)"); return q
PLZN=re.compile("[ąćęłńśźżĄĆĘŁŃŚŹŻ]")
# polskich liter nie ma nigdzie poza nazwą języka i symbolem złotego; bierze też etykiety i podpowiedzi
def bez_pl(q,gdzie):
    x=q.evaluate("()=>[document.title,...[...document.querySelectorAll('#app,dialog[open]')].flatMap(r=>[r.innerText,...[...r.querySelectorAll('[aria-label],[placeholder]')].flatMap(e=>[e.getAttribute('aria-label'),e.placeholder])])].filter(Boolean).join('\\n')").replace("zł","").replace("\u00a0"," ")
    assert not PLZN.search(x) and "undefined" not in x and not re.search(r"\{\w+\}",x),(gdzie,[l for l in x.split("\n") if PLZN.search(l) or "{" in l or "undefined" in l])
    return x
OCZ={"de":{"start":["Vaduz","Reise","Neue Reise","du bekommst"],"pobyt":["März 2027","Du bekommst","Fahrt","Ausgabe","1 Fahrt, 48 km","im Auto: Du, Ola, Maximilian","Einkauf","Noch offen","1 240,50 €"],"przejazd":["Wohin","Hin und zurück","Verbrauch, l/100 km","Hinzufügen"],"wydatek":["Kraftstoff","Unterkunft","Für wen"],"ustawienia":["Einstellungen","Datensicherung","Sprache","Polski","English","Deutsch"],"udostepnij":["Abrechnung senden","Bild senden"]},
     "en":{"start":["Vaduz","Trip","New trip","you get back"],"pobyt":["March 2027","You get back","Drive","Expense","1 drive, 48 km","in the car: You, Ola, Maximilian","Shopping","Outstanding","1,240.50 €"],"przejazd":["Where to|To","Return trip","Fuel use, l/100 km","Add"],"wydatek":["Fuel","Overnight","Split between"],"ustawienia":["Settings","Backup","Language","Polski","English","Deutsch"],"udostepnij":["Send summary","Send image"]}}
for loc,j in(("de-AT","de"),("en-GB","en")):
    for w in(390,320):
        q=obcy(loc,w)
        def ekr(n,pelny=False):
            q.wait_for_timeout(300); boki(q,f"{j} {w} {n}"); x=bez_pl(q,f"{j} {w} {n}"); q.screenshot(path=f"{ZRZ}/{j}-{w}-{n}.png")
            for s in OCZ[j].get(n,[]): assert any(y in x for y in s.split("|")),(j,n,s,x)
            # słowo nie łamie się w środku przycisku
            z=q.evaluate("""()=>[...document.querySelectorAll('#app button,#app a,dialog[open] button,dialog[open] label')].filter(e=>e.offsetWidth&&!e.closest('.drg,.chip')).flatMap(e=>{const o=[];const w=document.createTreeWalker(e,4);let t;while(t=w.nextNode())for(const m of t.data.matchAll(/[\\p{L}\\p{N}]+/gu)){const r=document.createRange();r.setStart(t,m.index);r.setEnd(t,m.index+m[0].length);const y=[...r.getClientRects()].map(a=>Math.round(a.top));if(new Set(y).size>1)o.push(m[0])}return o})""")
            assert not z,(j,w,n,"złamane",z)
            if pelny: h=q.evaluate("document.querySelector('dialog[open]').scrollHeight"); q.set_viewport_size({"width":w,"height":min(h+60,2400)}); q.wait_for_timeout(150); q.screenshot(path=f"{ZRZ}/{j}-{w}-{n}.png"); q.set_viewport_size({"width":w,"height":844})
        assert q.evaluate("document.documentElement.lang")==j
        ekr("start"); q.click("#nt"); ekr("nowy"); q.click("#cx"); q.click("[data-t=v]"); q.wait_for_selector("#mm"); ekr("pobyt")
        q.click(".ekipa button >> nth=1"); ekr("osoba"); q.click("#cx"); q.click("#mm"); ekr("miesiace"); q.click("#cx")
        q.click("#ar"); q.click("#dom-b"); ekr("start-przejazdu"); q.click("#dom-b"); ekr("przejazd",True)
        dz="," if j=="de" else "."; inny="." if j=="de" else ","
        q.fill("#cw","Las"); q.fill("#fk","24"); q.fill("#fl","7"+inny+"2"); q.click("#fb"); q.fill("#fp","1"+dz+"82"); assert q.input_value("#ca")=="6"+dz+"29",q.input_value("#ca"); q.click("#cq >> text=Ola"); ekr("przejazd-pelny",True); q.click("dialog .pri"); assert not q.evaluate("document.querySelector('dialog').open"),q.inner_text("#er")
        q.click("#ad"); q.click("[data-k0=Zakupy]"); assert q.input_value("#cw")==("Einkauf" if j=="de" else "Shopping"); q.fill("#ca","12"+inny+"5"); q.click(f"#cs >> text={'Kraftstoff' if j=='de' else 'Fuel'}"); assert q.is_visible("#fb"); q.click("#fb"); ekr("wydatek",True); q.click("dialog .pri")
        k=q.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].costs"); assert k[-1]["w"]=="Paliwo" and k[-1]["a"]==12.5 and k[-2]["fu"]=={"km":48,"l":7.2,"p":1.82,"r":1},k[-2:]
        q.click("[data-c]:has-text('12"+dz+"50')"); assert q.input_value("#ca")=="12"+dz+"5"; q.click("dialog .pri"); assert q.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].costs").count(k[-1])==1
        q.click("#sd"); q.wait_for_selector("#wo:enabled"); assert q.get_attribute("#sj [aria-pressed=true]","data-j")==j; ekr("udostepnij",True)
        q.evaluate("navigator.canShare=undefined")
        with q.expect_download() as d: q.click("#wo")
        d.value.save_as(f"{ZRZ}/{j}-{w}-paragon.png"); q.click("#bk"); q.wait_for_selector("#nt"); q.click("#pal"); ekr("ceny"); q.click("#cx2"); q.click("#bk"); ekr("ustawienia",True); q.context.close()
# telefon z językiem spoza listy: angielski; pusty start; domyślna nazwa zapisuje się po polsku
q=obcy("fr-FR",d=None); assert "Where are you going?" in q.inner_text("#nt"); q.click("#nt"); q.fill("#tp","Ola"); q.click("dialog .pri"); assert q.inner_text("h1")=="Trip" and q.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].name")=="Wyjazd"; q.context.close()
# polska aplikacja, niemieckie rozliczenie; wybór zostaje na następny raz
q=obcy("pl-PL"); q.evaluate("()=>{window.S=[];navigator.canShare=d=>!!d.files;navigator.share=d=>{S.push({x:d.text,n:d.files?.[0].name});return Promise.reject(new DOMException('','AbortError'))}}")
q.click("[data-t=v]"); q.wait_for_selector("#sd"); q.click("#sd"); q.wait_for_selector("#wo:enabled"); a=q.evaluate("document.querySelector('#pg canvas').toDataURL()"); q.click("#sj [data-j=de]"); q.wait_for_function("document.querySelector('#pg canvas').lang==='de'"); q.wait_for_selector("#wo:enabled"); assert q.evaluate("document.querySelector('#pg canvas').toDataURL()")!=a and q.inner_text("#dt")=="Wyślij rozliczenie"
q.click("#wt"); q.click("#wo"); s,o=q.evaluate("S"); assert all(x in s["x"] for x in("März 2027","Einkauf","bezahlt von mir","Ola → ich")) and not PLZN.search(s["x"]) and o["n"]=="Vaduz-März-2027.png",(s,o)
q.screenshot(path=f"{ZRZ}/pl-390-udostepnij-de.png"); q.click("#cx"); q.click("#sd"); q.wait_for_selector("#wo:enabled"); assert q.get_attribute("#pg canvas","lang")=="de"; q.click("#cx")
# zmiana języka: dane zostają, aplikacja wraca na start; oczekujący zapis najpierw idzie do bazy
q.click("#ad"); q.click("[data-k0=Paliwo]"); q.fill("#ca","3,5"); q.click("dialog .pri"); q.click("#bk"); q.wait_for_selector("#nt"); przed=q.evaluate("localStorage['paliwo.v1']")
wys=[]
def baza(r):
    f=r.request.url.split("_")[-1]; f=="zapisz" and wys.append(r.request.post_data_json); r.fulfill(json=[{"rev":1}] if f=="wczytaj" else 2,headers={"access-control-allow-origin":"*"})
q.context.route("**/rest/v1/rpc/paliwo_*",baza); q.evaluate("localStorage['paliwo.baza']=JSON.stringify({kod:'tajny-kod',rev:1,base:{app:'paliwo',ppl:[],trips:[]}})")
q.context.set_offline(True); q.context.set_offline(False); q.reload(); q.click("#bk"); q.click("#jz [data-j=en]"); q.wait_for_function("document.documentElement.lang==='en'"); q.wait_for_selector("#nt"); assert q.locator("dialog[open]").count()==0 and "New trip" in q.inner_text("#nt") and q.evaluate("location.hash")==""
assert q.evaluate("localStorage['paliwo.v1']")==przed and wys and wys[0]["dane"]["trips"][0]["costs"][-1]["a"]==3.5,wys
q.click("#bk"); q.click("#jz [data-j=pl]"); q.wait_for_function("document.documentElement.lang==='pl'"); q.wait_for_selector("#nt"); assert "Nowy wyjazd" in q.inner_text("#nt") and q.evaluate("localStorage['paliwo.v1']")==przed; q.context.close()
print("języki ok")
