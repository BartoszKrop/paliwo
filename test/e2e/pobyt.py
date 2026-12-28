# Pobyt rozliczany co miesiąc; uruchamia go ekrany.py (korzysta z b, B, P, boki, errs i json stamtąd)
import datetime
def pobyt_telefon(w=390,h=844,d=None):
    c,q=telefon(viewport={"width":w,"height":h},service_workers="block",timezone_id="Europe/Berlin")
    c.clock.set_fixed_time(datetime.datetime(2027,3,18,10,0)); q.set_default_timeout(6000)
    if d: q.add_init_script("if(!localStorage['paliwo.v1'])localStorage['paliwo.v1']="+json.dumps(json.dumps(d)))
    q.goto(B); q.wait_for_function("document.fonts.ready.then(()=>1)"); return q
z=pobyt_telefon(); D=lambda:z.evaluate("JSON.parse(localStorage['paliwo.v1'])"); V=lambda:D()["trips"][0]; on=lambda s:z.get_attribute(s,"aria-pressed")=="true"
czyste=lambda x:x.replace("\u00a0"," ")
okno_otwarte=lambda:z.evaluate("document.querySelector('dialog').open")
# pobyt bez osób; krótki wyjazd bez osób nie przejdzie
z.click("#nt"); assert on("[data-y='0']"); z.fill("#tn","Vaduz"); z.select_option("#tc","EUR"); z.click("dialog .pri"); assert "chociaż jedną" in z.inner_text("#er")
z.click("[data-y='1']"); z.click("dialog .pri"); z.wait_for_selector("#mm"); assert V()["mies"]==1 and V()["ppl"]==["me"] and "Marzec 2027" in z.inner_text("#mm")
# przejazd z dwiema nowymi osobami dopisanymi w oknie; reszta wpisu zostaje, do wyjazdu trafiają przy zapisie
z.click("#ar"); assert on("#ft") and "24" not in z.inner_text("#ct"); z.fill("#cw","Feldkirch"); z.fill("#fk","24"); z.click("dialog .pri"); assert "paliło" in z.inner_text("#er") and z.is_visible("#fl") and not z.is_visible("#fp")
z.fill("#fl","7,2"); z.click("dialog .pri"); assert "cenę" in z.inner_text("#er") and z.is_visible("#fp"); z.fill("#fp","1,82"); assert z.input_value("#ca")=="6,29" and "48 km" in z.inner_text("#su")
z.click("#cq [data-n]"); z.fill("#cqi","<i>Ola"); z.press("#cqi","Enter"); assert okno_otwarte() and D()["ppl"]==[] and V()["ppl"]==["me"]
z.fill("#cqi","Ktoś"); z.click("#cqd"); z.click("#cq >> text=Ktoś"); z.fill("#cqi","Kuba")  # Ktoś odznaczony; Kuba niezatwierdzony, ale wpisany
assert z.input_value("#cw")=="Feldkirch" and z.input_value("#fk")=="24" and on("#ft"); z.click("dialog .pri"); assert not okno_otwarte(),z.inner_text("#er")
c1=V()["costs"][0]; assert c1["fu"]=={"km":48,"l":7.2,"p":1.82,"r":1} and len(c1["sp"])==3 and c1["by"]=="me" and [x["n"] for x in D()["ppl"]]==["<i>Ola","Kuba"] and len(V()["ppl"])==3
x=czyste(z.inner_text("#app")); assert "48 km, jadą: Ty, <i>Ola, Kuba" in x and "1 przejazd, 48 km" in x and "wszystkich" not in x.lower() and "wszyscy" not in x.lower(),x
# powtórka: „Dodaj przejazd”, trasa, skład, „Dodaj”
z.click("#ar"); assert z.input_value("#cw")=="" and not on("#cq >> css=[data-p] >> nth=0"); z.click("#ct button"); z.click("#cg button"); assert z.input_value("#cw")=="Feldkirch" and z.input_value("#fk")=="24" and not z.is_visible("#ct") and on("#cg button") and "7,2 ostatnio do tego celu" in z.inner_text("#fls"); z.click("#fls [data-l]"); z.click("dialog .pri"); assert not okno_otwarte()
a,k=V()["costs"]; assert k["fu"]==a["fu"] and sorted(k["sp"])==sorted(a["sp"]) and k["a"]==6.29 and k["w"]=="Feldkirch" and "2 przejazdy, 96 km" in czyste(z.inner_text("#app"))
# edycja: kilometry w jedną stronę i przełącznik wracają, ręczna kwota zostaje, osoba odznaczona znika z podziału
z.click("[data-c]"); assert z.inner_text("#dt")=="Edytuj przejazd" and z.input_value("#fk")=="24" and on("#ft") and z.input_value("#ca")=="6,29"; z.fill("#ca","7"); z.click("#cq >> text=Kuba"); z.click("dialog .pri")
k=[c for c in V()["costs"] if c["a"]==7][0]; assert len(k["sp"])==2 and k["fu"]["km"]==48 and len(V()["ppl"])==3 and len(V()["costs"])==2
# usunięcie z „Cofnij”, które przeżywa podmianę danych
z.click("[data-c]"); z.click("#dl"); assert len(V()["costs"])==1; z.click("#toast button"); assert len(V()["costs"])==2
# wpis z lutego przenosi do lutego; w marcu widać go jako zaległy
z.click("#ad"); z.click("[data-k0=Zakupy]"); assert z.input_value("#cw")=="Zakupy" and z.locator("#cq [aria-pressed=true]").count()==1; z.fill("#ca","30"); z.click("#cq >> text=Kuba"); z.click("#db"); z.fill("#cd","2027-02-28"); z.click("dialog .pri")
assert "Luty 2027" in z.inner_text("#mm") and "Płacisz, dzielą: Ty, Kuba" in z.inner_text("#app") and z.locator(".mies button:has(+ #mm)").count()==0; z.click("#mm + button"); x=czyste(z.inner_text("#app")); assert "Marzec 2027" in z.inner_text("#mm") and "Zaległe" in x and "+15 €" in x and "Zakupy" not in x,x
z.click("[data-m='2027-02']"); assert "Luty" in z.inner_text("#mm"); z.click("#mm"); assert z.locator("dialog .tablica").count()==2; z.click("dialog [data-m='2027-03']"); assert "Marzec" in z.inner_text("#mm")
# osoba: kwoty miesiąc po miesiącu; „Oddane za wszystko” zapisuje spłatę na każdy miesiąc i daje się cofnąć
z.click(".dlugi [data-o] >> text=Kuba"); x=czyste(z.inner_text("dialog")); assert "17,09 €" in x and "+2,09 €" in x and "+15 €" in x and "Wyślij marzec" in x,x
z.click("dialog [data-w='2027-02']"); assert "Wyślij luty" in z.inner_text("dialog") and "Zakupy" in z.inner_text("dialog"); z.click("#ow"); s=V()["settle"]; assert sorted((y["m"],y["a"]) for y in s)==[("2027-02",15),("2027-03",2.09)],s
assert "Zaległe" not in z.inner_text("#app")
z.evaluate("""()=>{const n=localStorage['paliwo.v1'];dispatchEvent(new StorageEvent('storage',{key:'paliwo.v1',newValue:n}))}"""); z.click("#toast button"); assert V()["settle"]==[] and "Zaległe" in z.inner_text("#app")
# rozliczenie jednego miesiąca: skos, spłata z m tego miesiąca, reszta nietknięta
z.click("[data-m='2027-02']"); z.click("[data-pay]"); assert "Za luty" in z.inner_text("dialog"); z.click("dialog .pri"); z.wait_for_selector(".szyld.koniec.nowy"); assert "Miesiąc rozliczony" in z.inner_text(".szyld") and [y["m"] for y in V()["settle"]]==["2027-02"]
z.click("#mm + button"); assert z.locator(".szyld.koniec").count()==0 and "Zaległe" not in z.inner_text("#app"); z.click("#mm"); assert z.locator("dialog .koniec").count()==1; z.click("#cx")
# przejazd w pojedynkę: jest na drodze, nie ma go w rozliczeniu dla wszystkich
z.click("#ar"); z.fill("#cw","Bludenz"); z.fill("#fk","41"); z.click("#fls [data-l]"); z.click("dialog .pri"); assert "82 km, tylko Ty" in z.inner_text("#app")
z.evaluate("window.S=[];navigator.share=d=>{S.push(d.text);return Promise.resolve()};0"); z.click("#sd"); z.wait_for_selector("#wo:enabled"); assert "Cały miesiąc" in z.inner_text("#so"); z.click("#wt"); x=z.evaluate("S[0]"); assert "Marzec 2027" in x and "Feldkirch" in x and "Bludenz" not in x,x
# krótki wyjazd i z powrotem: nic nie ginie
p0=V(); z.click("#ed"); z.click("[data-y='0']"); z.click("dialog .pri"); p1=V(); assert "mies" not in p1 and p1["costs"]==p0["costs"] and p1["settle"]==p0["settle"] and z.locator("#ar").count()==0
z.click("[data-c] >> text=Feldkirch >> nth=0"); assert z.input_value("#fk")=="24"; z.click("dialog .pri"); assert len(V()["costs"])==4 and all("fu" in c for c in V()["costs"] if c["w"]!="Zakupy")
# „+ Osoba” w zwykłym wyjeździe: kwoty osób przeżywają dopisanie
z.click("#ad"); z.click("[data-k0=Paliwo]"); z.fill("#ca","10"); z.click("#cm"); z.fill("#cz input >> nth=0","4"); z.click("#cn"); z.fill("#cqi","Lena"); z.press("#cqi","Enter"); assert z.input_value("#cz input >> nth=0")=="4"; z.fill("#cz .am:last-child input","6"); z.click("dialog .pri"); assert len(V()["ppl"])==4 and list(V()["costs"][-1]["sh"].values())==[4,6]
z.click("#ed"); z.click("[data-y='1']"); z.click("dialog .pri"); z.wait_for_selector("#mm"); assert V()["mies"]==1 and [y.get("m") for y in V()["settle"]]==["2027-02"]
z.click("#bk"); z.wait_for_selector("#nt"); assert "Z każdym" not in z.inner_text("#app"); z.click("[data-t]"); z.wait_for_selector("#mm")
# pod drogą cały pobyt z każdym, za wszystkie miesiące; zwinięty zostaje zwinięty; osoba otwiera się w tym pobycie
def razem(): return czyste(z.inner_text("#d3"))
assert z.evaluate("document.querySelector('#d3').open") and "Razem z każdym" in razem() and z.evaluate("document.querySelector('#d3').getBoundingClientRect().top>=document.querySelector('.droga').getBoundingClientRect().bottom-1"); r0=razem(); z.click(".mies button:has(+ #mm)"); assert "Luty" in z.inner_text("#mm") and razem()==r0
import re as _re
suma=z.evaluate("async()=>{const m=await import('./calc.js'),t=JSON.parse(localStorage['paliwo.v1']).trips[0];return Object.values(m.withEach([t])).map(o=>o[t.cur]).sort((a,b)=>Math.abs(b)-Math.abs(a))}"); assert [round(float(x.replace("–","-").replace("+","").replace(",","."))*100) for x in _re.findall(r"[+–][\d,]+",r0)]==suma,(r0,suma)
z.click("#d3 summary"); z.click("#mm + button"); assert not z.evaluate("document.querySelector('#d3').open"); z.click("#d3 summary"); z.click("#d3 [data-r] >> text=Kuba"); assert z.locator("dialog [data-w^='2027']").count()==2; z.context.close()
# 11 długich imion: 320 px, tekst 200%, zwinięta lista osób, klawiatura
N=["Maksymiliana-Aleksandra-","Wolfeschlegelsteinhausen"]+[f"Osoba {i}" for i in range(9)]
pp=[{"id":f"p{i}","n":n} for i,n in enumerate(N)]
J=lambda i,m,sp:{"id":f"c{i}","w":"Najdłuższa-możliwa-nazwa-celu-bez-spacji-xx" if i%2 else "Feldkirch","a":12345.67,"cu":"EUR","dt":f"2027-0{m}-1{i}","by":"me","at":i,"sp":["me"]+sp,"fu":{"km":48,"l":7.2,"p":1.82,"r":1}}
dd={"app":"paliwo","ppl":pp,"fuel":{},"rates":{},"trips":[{"id":"v","name":"Donaudampfschifffahrtsgesellschaft","cur":"EUR","mies":1,"at":1,"ppl":["me"]+[x["id"] for x in pp],"settle":[],"costs":[J(1,2,["p0","p1"]),J(2,3,[x["id"] for x in pp]),J(3,3,["p0","p1","p2"])]}]}
for f in(1,2):
    z=pobyt_telefon(320,640,dd); z.evaluate(f"document.documentElement.style.fontSize='{f*100}%'")
    def ok(n): z.wait_for_timeout(300); boki(z,f"pobyt {n} x{f}"); z.screenshot(path=f"/tmp/320-p-{n}-{f}.png")
    ok("start"); z.click("[data-t]"); z.wait_for_selector("#mm"); ok("ekran"); z.click("#mm"); ok("miesiace"); z.click("#cx"); z.click(".ekipa button >> nth=1"); ok("osoba"); z.click("#cx")
    z.click("#ar"); ok("przejazd"); n=z.locator("#cq [data-p]").count(); assert n==7,n; z.click("#cqw"); assert z.locator("#cq [data-p]").count()==11 and not z.is_visible("#cqw"); z.click("#cq [data-n]"); z.fill("#cqi","Ż"); z.click("#pb"); z.click("#fb"); ok("przejazd-pelny"); z.click("#cx")
    z.click("#ad"); z.click("[data-k0=Zakupy]"); ok("wydatek"); z.click("#cx"); z.click("#sd"); z.wait_for_selector("#pg canvas"); ok("wyslij"); z.click("#cx"); z.click("#ed"); ok("edycja"); z.click("#cx"); z.context.close()
z=pobyt_telefon(390,480,dd); z.click("[data-t]"); z.click("#ar"); z.wait_for_timeout(300)
for s in("#ca","dialog .pri"): r=z.locator(s).bounding_box(); assert r["y"]>=0 and r["y"]+r["height"]<=480,(s,r)
z.click("#cq [data-n]"); z.wait_for_timeout(100); r=z.locator("#cqi").bounding_box(); s=z.locator(".stopka").bounding_box(); z.screenshot(path="/tmp/klawiatura-p.png"); assert r["y"]>=0 and r["y"]+r["height"]<=s["y"],(r,s)
z.context.close(); print("pobyt ok")
# ---------- trasa i cena same; odpowiedzi można wstrzymać, żeby sprawdzić wyścigi ----------
FK={"lat":47.23,"lng":9.6}; SR0={"AT":{"od":"2027-03-15","p":1.635,"d":1.91},"LI":{"od":"2027-03-15","p":1.78,"d":2.13,"cu":"CHF"},"CH":{"od":"2027-03-15","p":1.754,"d":2.129,"cu":"CHF"},"DE":{"od":"2027-03-15","p":1.7,"d":1.8}}
class Sieć:
    def __init__(s): s.sr=json.loads(json.dumps(SR0)); s.shell=1.619; s.off=set(); s.czekaj=set(); s.wstrz=[]; s.ile={}; s.urls=[]
    def trasa(s,c):
        def daj(nazwa,odp):
            def h(r):
                s.ile[nazwa]=s.ile.get(nazwa,0)+1; s.urls.append(r.request.url)
                if nazwa in s.off: return r.abort()
                j=odp(r.request.url); f=lambda:r.fulfill(json=j,headers={"access-control-allow-origin":"*"})
                if nazwa in s.czekaj: s.wstrz.append((nazwa,f))
                else: f()
            return h
        om=lambda u:{"results":[{"name":n,"country_code":k,"admin1":a,"latitude":y,"longitude":x} for n,k,a,y,x in(("Feldkirch","AT","Vorarlberg",47.23,9.6),("Bludenz","AT","Vorarlberg",47.15,9.82),("Vaduz","LI","Oberland",47.141,9.5209)) if n.lower().startswith(u.split("name=")[1].split("&")[0].lower())]}
        ph=lambda u:{"features":[{"geometry":{"coordinates":[9.61,47.25]},"properties":{"name":"Interspar <b>","street":"Platz","housenumber":"4","city":"Feldkirch","countrycode":"AT"}}]} if "q=Feld" in u else {"features":[]}
        st=lambda u:[{"name":n,"location":{"city":m,"address":"Hauptstraße 1","latitude":47.2,"longitude":9.6},"distance":km+(60 if "latitude=46.8" in u or "latitude=46.7" in u else 0),"open":True,"prices":[{"amount":p}] if p else []} for n,m,km,p in(("Diskont Tankstelle","RANKWEIL",4.1,1.617),("BP","FELDKIRCH",.7,None),("Shell","FELDKIRCH",1.5,s.shell))]
        km=lambda u:{"routes":[{"distance":29800 if "9.8200,47.1500" in u else 14400 if u.split("driving/")[1].startswith("9.5209,47.1410") else 13100}]}
        c.route("https://geocoding-api.open-meteo.com/**",daj("szukaj",om)); c.route("https://photon.komoot.io/**",daj("szukaj",ph)); c.route("https://router.project-osrm.org/**",daj("trasa",km)); c.route("https://routing.openstreetmap.de/**",daj("trasa",km))
        c.route("https://api.e-control.at/**",daj("stacje",st)); c.route("**/ceny.json",daj("kraje",lambda u:{"kraje":s.sr})); c.route("**/api.frankfurter.dev/**",daj("kurs",lambda u:{"rates":{"EUR":1.0812,"CHF":0.925}}))
    def pusc(s,nazwa=None):
        w=[x for x in s.wstrz if nazwa in(None,x[0])]; s.wstrz=[x for x in s.wstrz if x not in w]
        for _,f in w: f()
def trasa_tel(w=390,h=844,d=None,rodzaj=None):
    s=Sieć(); c,q=telefon(viewport={"width":w,"height":h},service_workers="block",timezone_id="Europe/Berlin"); s.trasa(c); c.clock.set_fixed_time(datetime.datetime(2027,3,18,10,0)); q.set_default_timeout(6000)
    d=d or {"app":"paliwo","ppl":[{"id":"o","n":"Ola"},{"id":"k","n":"Kuba"}],"fuel":{},"rates":{},"trips":[{"id":"v","name":"Vaduz","cur":"EUR","mies":1,"at":1,"ppl":["me","o","k"],"costs":[],"settle":[]}]}
    q.add_init_script("if(!localStorage['paliwo.v1']){localStorage['paliwo.v1']="+json.dumps(json.dumps(d))+(f";localStorage['paliwo.ceny']='{{\"rodzaj\":\"{rodzaj}\"}}'" if rodzaj else "")+"}"); q.goto(B+"#v"); q.wait_for_selector("#mm"); q.wait_for_function("document.fonts.ready.then(()=>1)"); return s,q
if "trasa_tylko" not in globals():
    s,z=trasa_tel(); C=lambda:z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].costs"); T0=lambda:z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0]"); tx=lambda x:z.inner_text(x).replace("\u00a0"," "); w=lambda x:z.input_value(x)
    def jest(js,co=""): 
        try: z.wait_for_function(js)
        except Exception: raise AssertionError((co or js,w("#fk"),w("#fp"),w("#ca"),tx("#px"),tx("#po")))
    pole=lambda i,v:jest(f"document.querySelector('{i}').value==='{v}'")
    # pierwszy raz: paliwo i spalanie w miejscu, km i cena same: najbliższa stacja z ceną, nie najtańsza
    z.click("#ar"); assert z.is_visible("#rp") and z.is_visible("#fl") and not z.is_visible("#fp") and "Z: Vaduz" in tx(".skad"); z.type("#cw","Fe"); z.wait_for_timeout(450); assert "szukaj" not in s.ile; z.type("#cw","ld"); z.wait_for_selector("#cp [data-j]"); assert "Interspar <b>" in tx("#cp") and "lat=47.141" in " ".join(s.urls); z.click("#cp >> text=Vorarlberg")
    pole("#fk","14,4"); assert w("#cw")=="Feldkirch" and w("#fp")=="" and w("#ca")=="" and "stacje" not in s.ile and z.locator("#cp [data-j]").count()==0; z.click("#rp [data-y=p]"); pole("#fp","1,619"); z.fill("#fl","7,2"); assert w("#ca")=="3,36" and "28,8 km" in tx("#su") and not z.is_visible("#rp")
    assert "Shell, Feldkirch, dziś" in tx("#ps0") and tx("#po")=="Liechtenstein 1,78 CHF, czyli 1,92 €: drożej o 0,31 €",tx("#po"); z.click("#cq >> text=Ola"); z.click("#cq >> text=Kuba"); z.click("dialog .pri")
    k=C()[0]; assert k["fu"]=={"km":28.8,"l":7.2,"p":1.619,"r":1,"c":{**FK,"k":"AT"}} and k["a"]==3.36 and k["cu"]=="EUR" and "fr" not in k,k
    # powtórka w 4 stuknięciach ze świeżą ceną; „Dodaj” w trakcie szukania czeka na cenę
    # dalej liczy się cena i trasa, nie pytanie o spalanie: podaje je profil auta
    z.evaluate("localStorage['paliwo.auto']=JSON.stringify({l100:7.2})")
    z.context.clock.set_fixed_time(datetime.datetime(2027,3,18,10,5)); s.shell=1.649; s.czekaj={"stacje"}; n=s.ile["trasa"]; z.click("#ar"); assert "ostatnia cena, z dzisiaj" in tx("#ps0"); z.click("#ct button"); pole("#fk","14,4"); assert "Szukam ceny" in tx("#ps0") and w("#ca")==""; z.click("#cg button"); z.click("dialog .pri"); z.wait_for_timeout(100); assert len(C())==1 and z.is_disabled("dialog .pri"); s.czekaj=set(); s.pusc(); z.wait_for_function("!document.querySelector('dialog').open"); k=C()[1]; assert k["fu"]["p"]==1.649 and k["a"]==3.42 and len(k["sp"])==3 and k["fu"]["c"]==C()[0]["fu"]["c"] and s.ile["trasa"]==n
    # zamknięcie okna w trakcie czekania niczego nie zapisuje
    s.czekaj={"stacje"}; z.click("#ar"); z.click("#ct button"); z.click("dialog .pri"); z.click("#cx"); s.czekaj=set(); s.pusc(); z.wait_for_timeout(150); assert len(C())==2
    # bez sieci: ostatnia cena, zapis działa
    s.off={"stacje","kurs","szukaj","trasa","kraje"}; z.context.clock.set_fixed_time(datetime.datetime(2027,3,21,10,0)); z.click("#ar"); z.click("#ct button"); pole("#fp","1,649"); assert "ostatnia cena, sprzed 3 dni" in tx("#ps0") and w("#ca")=="3,42" and tx("#po")==""; z.click("dialog .pri"); assert len(C())==3 and C()[2]["dt"]=="2027-03-21"; s.off=set()
    # Liechtenstein taniej: cena i waluta w CHF, kurs przejazdu, porównanie z Feldkirch
    s.sr["LI"]["p"]=1.4; z.click("#ar"); z.click("#ct button"); pole("#fp","1,4"); assert w("#cc")=="CHF" and "Liechtenstein, średnia z tygodnia" in tx("#ps0") and "CHF" in tx("#px") and tx("#po")=="czyli 1,51 €, taniej niż w Feldkirch o 0,14 €" and w("#ca")=="2,9" and "= 3,14 €" in tx("#cv") and not z.is_visible("#fr"),(tx("#po"),tx("#cv"))
    # waluta zmieniona ręcznie: cena przeliczona, więc kwota nadal się zgadza
    z.select_option("#cc","EUR"); pole("#fp","1,514"); assert w("#ca")=="3,14"; z.click("#cx"); s.sr["LI"]["p"]=1.78
    # waluta i data zmienione, gdy zapytania jeszcze trwają
    s.czekaj={"stacje"}; z.click("#ar"); z.click("#ct button"); z.select_option("#cc","CHF"); z.click("#db"); z.fill("#cd","2027-03-20"); s.czekaj=set(); s.pusc(); pole("#fp","1,525"); assert w("#cc")=="CHF" and w("#ca")=="3,16" and w("#cr")=="1,0812" and w("#cd")=="2027-03-20",(w("#ca"),w("#cr")); z.click("#cx")
    # ręczne km i cena przeżywają spóźnione odpowiedzi; mapa tylko podpowiada
    s.czekaj={"stacje","trasa"}; z.click("#ar"); z.type("#cw","Blud"); z.click("#cp [data-j]"); z.fill("#fk","31"); z.click("#fb"); z.fill("#fp","1,5"); s.czekaj=set(); s.pusc(); z.wait_for_timeout(200); assert (w("#fk"),w("#fp"),w("#cc"),w("#ca"))==("31","1,5","EUR","6,7") and "wpisana ręcznie" in tx("#ps0"),(w("#fk"),w("#fp"),w("#ca"))
    assert z.is_visible("#oc"); z.click("#oc"); pole("#fp","1,649"); assert w("#fk")=="31"; z.fill("#ca","9"); z.fill("#fk","30"); assert w("#ca")=="9" and "z trasy 7,12 €" in tx("#su"); z.fill("#ca",""); z.click("#ft"); assert w("#ca")=="3,56"; z.click("#cx")
    # szybki drugi cel: liczy się tylko ostatni
    s.czekaj={"stacje","trasa"}; z.click("#ar"); z.type("#cw","Feld"); z.click("#cp [data-j='0']"); z.fill("#cw","Bludenz"); z.click("#cp >> text=Bludenz"); n=len(s.wstrz); s.czekaj=set(); [f() for _,f in reversed(s.wstrz)]; s.wstrz=[]; pole("#fk","14,4" if False else "29,8"); z.wait_for_timeout(200); assert w("#fk")=="29,8" and w("#cw")=="Bludenz" and w("#ca")=="7,08"
    # inny tekst po wyborze: tamte kilometry znikają, ostatnia cena zostaje; wolny tekst działa bez wyboru
    z.fill("#cw","Las"); assert w("#fk")=="" and w("#fp")=="1,649"; z.fill("#fk","5"); z.click("dialog .pri"); assert C()[-1]["w"]=="Las" and "c" not in C()[-1]["fu"] and C()[-1]["fu"]["km"]==10
    # trasa nie działa: kilometry ręcznie, cena jest; cena nie działa: ostatnia
    z.evaluate("()=>{const c=JSON.parse(localStorage['paliwo.ceny']);delete c.trasy;localStorage['paliwo.ceny']=JSON.stringify(c)}"); z.reload(); z.wait_for_selector("#mm"); s.off={"trasa"}; z.click("#ar"); z.type("#cw","Blud"); z.click("#cp [data-j]"); z.wait_for_selector("text=wpisz kilometry"); pole("#fp","1,649"); z.fill("#fk","30"); assert not z.is_visible("#ke") and w("#ca")=="7,12"; z.click("#cx")
    s.off={"stacje"}; z.click("#ar"); z.type("#cw","Blud"); z.click("#cp [data-j]"); pole("#fk","29,8"); pole("#fp","1,649"); assert "ostatnia cena" in tx("#ps0"); z.click("#cx"); s.off=set()
    # data zmieniona w trakcie, start zmieniony raz: zostaje, a znana trasa liczy się od nowa
    z.context.clock.set_fixed_time(datetime.datetime(2027,3,21,11,0)); z.click("#ar"); z.click("#dom-b"); z.context.grant_permissions(["geolocation"]); z.context.set_geolocation({"latitude":47.16,"longitude":9.51}); z.click("#dom-k [data-z=tu]"); jest("document.querySelector('#dom-n').textContent==='Moje położenie'"); assert "dom" not in T0(); z.click("#dom-z"); assert w("#dom-x")=="Akademik"; z.fill("#dom-x","Mój dom"); z.press("#dom-x","Enter"); assert T0()["dom"]=={"n":"Mój dom","lat":47.16,"lng":9.51} and not z.is_visible("#dom-u") and z.evaluate("document.querySelector('dialog').open"); z.click("#ct >> text=Feldkirch"); pole("#fk","13,1"); z.click("dialog .pri"); z.click("#ar"); jest("document.querySelector('#dom-n').textContent==='Mój dom'"); z.click("#ct >> text=Feldkirch"); pole("#fk","13,1"); z.click("#cx")
    z.click("#ed"); assert "Stały start: Mój dom" in tx("#dom"); z.click("#dom-b"); z.type("#dom-i","Vad"); z.click("#dom-l [data-j]"); z.click("#dom-b"); z.fill("#dom-x","Akademik"); z.click("dialog .acts .pri"); assert T0()["dom"]=={"n":"Akademik","lat":47.141,"lng":9.5209}
    # edycja: nic samo się nie zmienia ani nie jest pobierane; „Odśwież cenę” i nowy cel działają
    s.shell=1.7; n=dict(s.ile); przed=C(); z.click("[data-c]"); assert w("#cw")=="Feldkirch"; z.wait_for_timeout(300); assert w("#fk")=="13,1" and w("#fp")=="1,649" and "zapisana cena" in tx("#ps0") and {x:s.ile[x] for x in("stacje","trasa")}=={x:n[x] for x in("stacje","trasa")}; z.click("dialog .pri"); assert C()==przed; z.click("[data-c]"); z.click("#oc"); pole("#fp","1,7"); z.fill("#cw",""); z.type("#cw","Blud"); z.click("#cp [data-j]"); pole("#fk","29,8"); z.click("#cx"); assert C()==przed; z.context.close()
    # dwa równe przyciski
    for W,f in((390,1),(320,1),(320,2),(390,2)):
        s,z=trasa_tel(W,844); z.evaluate(f"document.documentElement.style.fontSize='{f*100}%'"); a,k=[z.locator(i).bounding_box() for i in("#ar","#ad")]; assert abs(a["width"]-k["width"])<.6 and abs(a["height"]-k["height"])<.6 and z.evaluate("getComputedStyle(document.querySelector('#ar')).backgroundColor===getComputedStyle(document.querySelector('#ad')).backgroundColor"),(W,f,a,k); boki(z,f"pas {W} {f}")
        z.click("#ar"); z.type("#cw","Feld"); z.wait_for_selector("#cp [data-j]"); boki(z,f"podpowiedzi {W} {f}"); z.click("#cp [data-j='0']"); z.click("#rp [data-y=p]"); z.wait_for_function("document.querySelector('#fp').value"); z.click("#fb"); z.click("#dom-b"); boki(z,f"przejazd {W} {f}"); z.context.close()
    print("trasa ok")
