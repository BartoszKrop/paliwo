# Przejazd: skąd (położenie), gotowe cele, spalanie na cel, własne ceny, otwieranie mapy; uruchamia go ekrany.py (korzysta z trasa_tel z pobyt.py)
import datetime
ATRAPA="export const mapa=o=>{window.M=o;const d=Object.assign(document.createElement('dialog'),{id:'mapa0'});d.innerHTML='<button>x</button>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal()}"
AT0=int(datetime.datetime(2027,3,17,10,0).timestamp()*1000)
def przejazd(i,w,km,l,c=None,r=1): return {"id":f"c{i}","w":w,"a":5,"cu":"EUR","dt":f"2027-03-0{i}","by":"me","at":i,"sp":["me"],"fu":{"km":km,"l":l,"p":1.6,**({"r":1} if r else {}),**({"c":c} if c else {})}}
def pobyt_z(costs=(),**k): return {"app":"paliwo","ppl":[{"id":"o","n":"Ola"}],"fuel":{},"rates":{},"trips":[{"id":"v","name":"Vaduz","cur":"EUR","mies":1,"at":1,"ppl":["me","o"],"costs":list(costs),"settle":[],**k}]}
def stel(d,gps=None,rodzaj="p",w=390,h=844,moje=None,atrapa=False,slow=None):
    s,z=trasa_tel(w,h,d,rodzaj); c=z.context
    if atrapa: c.route("**/mapa.js",lambda r:r.fulfill(body=ATRAPA,content_type="text/javascript"))
    if gps: c.grant_permissions(["geolocation"]); c.set_geolocation({"latitude":gps[0],"longitude":gps[1]})
    # wolne położenie: odpowiada dopiero na window.puscGps()
    if slow: z.add_init_script("window.gps=0;navigator.geolocation.getCurrentPosition=ok=>{gps++;window.puscGps=()=>ok({coords:{latitude:%s,longitude:%s}})}"%slow)
    if moje: z.evaluate("m=>localStorage['paliwo.moje']=JSON.stringify(m)",moje)
    z.reload(); z.wait_for_selector("#mm"); return s,z
def rowne(z,i,v):
    try: z.wait_for_function("([i,v])=>document.querySelector(i).value===v",arg=[i,v])
    except Exception: raise AssertionError((i,v,z.input_value(i),z.inner_text("#ps0")))
def z_(z,t):
    try: z.wait_for_function("t=>document.querySelector('.skad span').textContent.trim()==='Z: '+t",arg=t)
    except Exception: raise AssertionError((t,z.inner_text(".skad")))
KO=lambda z:z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].costs")
if "start_tylko" not in globals():
    LX={"lat":46.8208,"lng":9.265,"k":"CH"}
    # bez zgody: stały start; dwa stuknięcia i Laax ma kilometry, spalanie i cenę ze stacji przy starcie
    s,z=stel(pobyt_z([przejazd(1,"Las",10,6.1,r=0)])); z.click("#ar"); z_(z,"Vaduz"); assert z.inner_text("#dom-e")=="" and z.locator("#ct button").count()==15 and [x.split("\n")[0] for x in z.locator("#ct button").all_inner_texts()][:8]==["Las","Feldkirch","Malbun","Laax","Arosa","St. Anton","Sölden","Dornbirn"]
    boki(z,"cele"); z.click("#ct >> text=Laax"); rowne(z,"#fk","14,4"); rowne(z,"#fp","1,619"); assert z.input_value("#cw")=="Laax" and z.input_value("#fl")=="" and z.input_value("#ca")=="" and "Ile paliło" in z.inner_text("#fls") and "Shell, Feldkirch, dziś" in z.inner_text("#ps0") and not z.is_visible("#ct"); u=" ".join(s.urls); assert "9.5209,47.1410;9.2650,46.8208" in u and "latitude=46.8208&longitude=9.2650" in u and "latitude=47.1410&longitude=9.5209" in u,u
    z.click("dialog .pri"); assert "paliło" in z.inner_text("#er"); z.click("#fls [data-l]"); assert z.input_value("#fl")=="6,1" and z.input_value("#ca")=="2,84" and not z.inner_text("#fls")
    z.fill("#fl","8,4"); z.click("dialog .pri"); k=KO(z)[-1]; assert k["w"]=="Laax" and k["fu"]=={"km":28.8,"l":8.4,"p":1.619,"r":1,"c":LX} and "Vaduz" not in json.dumps(k) and "dom" not in z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0]"),k
    # „Więcej” i powrót do kafelków; spalanie osobno dla każdego celu, ręczne nie jest ruszane
    z.context.clock.set_fixed_time(datetime.datetime(2027,3,18,10,5)); z.click("#ar"); z.click("#ct >> text=Malbun"); assert z.input_value("#fl")=="" and "8,4 ostatnio" in z.inner_text("#fls"),(z.input_value("#fl"),z.inner_text("#fls")); z.click("#cwx"); assert z.is_visible("#ct") and z.input_value("#fk")=="",z.input_value("#fk"); assert z.locator("#ct button").count()==15,z.inner_text("#ct"); boki(z,"cele wszystkie"); z.click("#ct >> text=Zürich"); rowne(z,"#fk","14,4"); z.fill("#fl","7"); z.click("dialog .pri")
    z.click("#ar"); assert z.inner_text("#fls").count("ostatnio")==1; z.click("#ct >> text=Laax"); assert "8,4 ostatnio do tego celu" in z.inner_text("#fls") and "7 ostatnio" in z.inner_text("#fls"); z.click("#cwx"); assert "tego celu" not in z.inner_text("#fls"); z.fill("#fl","9,9"); z.click("#ct >> text=Laax"); assert z.input_value("#fl")=="9,9"; z.fill("#fl",""); z.click("#fk"); assert z.input_value("#fl")=="" and "8,4" in z.inner_text("#fls"); z.screenshot(path="/tmp/spalanie.png"); z.click("#cx"); z.context.close()
    # położenie: blisko stałego startu jego nazwa, przy gotowym miejscu nazwa miejsca, gdzie indziej „Moje położenie”
    DOM={"n":"Akademik","lat":47.145,"lng":9.515}
    for gps,n in(((47.1501,9.5190),"Akademik"),((47.2391,9.6001),"Feldkirch"),((46.6,9.9),"Moje położenie")):
        s,z=stel(pobyt_z(dom=DOM),gps); z.click("#ar"); z_(z,n); z.click("#ct >> text=Arosa"); rowne(z,"#fp","1,619"); u=[x for x in s.urls if "driving" in x][-1].split("driving/")[1]; assert u.startswith({"Akademik":"9.5150,47.1450;","Feldkirch":"9.6000,47.2390;","Moje położenie":"9.9000,46.6000;"}[n]),u; assert z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].dom")==DOM; z.context.close()
    # wolne położenie: cel wybrany wcześniej czeka, „Dodaj” też; ręczne kilometry zostają
    s,z=stel(pobyt_z([przejazd(1,"Las",10,6.1,r=0)]),slow=(47.2391,9.6001)); z.click("#ar"); assert "szukam" in z.inner_text(".skad"); z.click("#ct >> text=Laax"); z.click("#fls [data-l]"); z.wait_for_timeout(150); assert "trasa" not in s.ile and z.get_attribute("#fk","placeholder")=="Liczę…"; z.click("dialog .pri"); assert "Szukam położenia" in z.inner_text("dialog .pri") and len(KO(z))==1; z.evaluate("puscGps()"); z.wait_for_function("!document.querySelector('dialog').open"); assert KO(z)[-1]["fu"]["km"]==26.2,KO(z)[-1]
    z.click("#ar"); z.click("#ct >> text=Arosa"); z.fill("#fk","99"); z.click("#fb"); z.fill("#fp","1,5"); z.evaluate("puscGps()"); z_(z,"Feldkirch"); z.wait_for_timeout(200); assert (z.input_value("#fk"),z.input_value("#fp"))==("99","1,5") and "Z mapy 13,1 km" in z.inner_text("#kz"); z.click("#cx")
    # wybór startu w trakcie szukania wygrywa ze spóźnionym położeniem; po 8 s stały start
    z.click("#ar"); z.click("#dom-b"); z.click("#dom-k >> text=Sargans"); z_(z,"Sargans"); z.evaluate("puscGps()"); z.wait_for_timeout(100); z_(z,"Sargans"); z.click("#cx")
    n=z.evaluate("gps"); z.click("#ar"); z.click("#ct >> text=Arosa"); z.wait_for_timeout(8200); z_(z,"Vaduz"); rowne(z,"#fk","14,4"); z.evaluate("puscGps()"); z.wait_for_timeout(100); z_(z,"Vaduz"); z.click("#cx")
    # zamknięte okno: spóźnione położenie nic nie robi; edycja nie pyta o położenie i nic nie zmienia
    z.click("#ar"); z.click("#cx"); z.evaluate("puscGps()"); n=z.evaluate("gps"); p0=KO(z); i0=dict(s.ile); z.click("[data-c] >> text=Laax"); z.wait_for_timeout(200); assert z.evaluate("gps")==n and not z.is_visible("#dom") and not z.is_visible("#ct") and s.ile==i0; z.click("dialog .pri"); assert KO(z)==p0
    # nowy cel przy edycji: start widać, liczy się od stałego, nadal bez pytania o położenie
    z.click("[data-c] >> text=Laax"); z.click("#cwx"); z.click("#ct >> text=Arosa"); rowne(z,"#fk","14,4"); assert z.is_visible("#dom") and z.evaluate("gps")==n; z.click("#cx"); assert KO(z)==p0; z.context.close()
    # „Tu, gdzie jestem” bez zgody mówi dlaczego; kafelek startu dotyczy tylko tego przejazdu
    s,z=stel(pobyt_z(dom=DOM)); z.click("#ar"); z_(z,"Akademik"); z.click("#dom-b"); assert "Akademik" in z.inner_text("#dom-k") and "Vaduz" not in z.inner_text("#dom-k"); z.click("#dom-k [data-z=tu]"); z.wait_for_selector("#dom-e >> text=Brak zgody"); z_(z,"Akademik"); z.click("#dom-b"); z.click("#dom-k >> text=Buchs"); z_(z,"Buchs"); assert z.is_visible("#dom-z"); boki(z,"start wybrany"); z.click("#cx"); z.click("#ar"); z_(z,"Akademik"); assert z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].dom")==DOM; z.context.close()
    # przejazd do tego samego celu zaczęty gdzie indziej nie psuje kilometrów ze stałego startu, a ręczna poprawka zostaje
    for km,ma in((400,"14,4"),(32,"16")):
        s,z=stel(pobyt_z([przejazd(1,"Laax",km,6,LX)])); z.click("#ar"); z.click("#ct >> text=Laax"); rowne(z,"#fk",ma); z.context.close()
    # własna cena z pylonu w Vaduz wygrywa ze średnią i z Austrią, gdy taniej; po 7 dniach już nie
    for at,ma in((AT0,"1,45"),(AT0-8*864*10**5,"1,619")):
        s,z=stel(pobyt_z([przejazd(1,"Las",10,6.1,r=0)]),moje={"47.1400,9.5200":{"n":"Tank <b>","m":"Vaduz","lat":47.14,"lng":9.52,"kraj":"LI","p":{"cena":1.45,"cu":"CHF","at":at}}}); z.click("#ar"); z.click("#ct >> text=Laax"); rowne(z,"#fp",ma)
        if ma=="1,45": assert z.input_value("#cc")=="CHF" and "Tank <b>, Vaduz, Twoja cena z wczoraj" in z.inner_text("#ps0") and "taniej niż w Feldkirch" in z.inner_text("#po"),(z.inner_text("#ps0"),z.inner_text("#po"))
        z.context.close()
    # mapa: dostaje rodzaj, start i cel; „Użyj ceny” wpisuje cenę, a zmiana paliwa lub cen na mapie odświeża; lista zamyka też mapę
    s,z=stel(pobyt_z([przejazd(1,"Las",10,6.1,r=0)]),atrapa=True); z.click("#ar"); z.click("#ct >> text=Laax"); rowne(z,"#fp","1,619"); z.click("#fc"); z.wait_for_selector("#mapa0"); assert z.evaluate("[M.rodzaj,M.dom.n,M.cel.n,M.zPrzejazdu,typeof M.lista]")==["p","Vaduz","Laax",True,"function"]
    z.evaluate("localStorage['paliwo.x']=1;import('./droga.js').then(m=>{m.zapiszCene({n:'BP',m:'Vaduz',lat:47.14,lng:9.52,kraj:'LI'},'p',1.4,'CHF');document.querySelector('#mapa0').close()})"); rowne(z,"#fp","1,4"); assert z.input_value("#cc")=="CHF" and "BP, Vaduz, Twoja cena z dzisiaj" in z.inner_text("#ps0")
    z.click("#fc"); z.wait_for_selector("#mapa0"); z.evaluate("M.uzyj(1.555,'EUR','Avanti, Rankweil, dziś');document.querySelector('#mapa0').close()"); rowne(z,"#fp","1,555"); assert z.input_value("#cc")=="EUR" and "Avanti" in z.inner_text("#ps0") and z.input_value("#cw")=="Laax"
    z.click("#fc"); z.wait_for_selector("#mapa0"); z.evaluate("M.lista()"); z.click("#pk [data-u='1.754']"); rowne(z,"#fp","1,754"); assert z.locator("dialog[open]").count()==1 and z.input_value("#cc")=="CHF"; z.click("#cx")
    z.click("#bk"); z.click("#pal"); z.wait_for_selector("#mapa0"); assert z.evaluate("[M.dom.n,M.zPrzejazdu,M.uzyj===undefined]")==["Vaduz",False,True]; z.context.close()
    # wąski ekran i duży tekst
    for W,f in((390,1),(320,1),(320,2)):
        s,z=stel(pobyt_z([przejazd(1,"Najdłuższa-możliwa-nazwa-celu-bez-spacji-xx",10,6.1,r=0)],dom={**DOM,"n":"Akademik z bardzo długą nazwą ulicy"}),w=W); z.evaluate(f"document.documentElement.style.fontSize='{f*100}%'"); boki(z,f"pobyt {W}{f}"); z.click("#ar"); z_(z,"Akademik z bardzo długą nazwą ulicy"); z.click("#dom-b"); z.wait_for_timeout(250); boki(z,f"start i cele {W}{f}"); z.click("#dom-k >> text=Zürich"); z.click("#dom-z"); boki(z,f"stały {W}{f}"); z.click("#ct >> text=St. Gallen"); rowne(z,"#fp","1,619"); boki(z,f"wypełniony {W}{f}"); z.context.close()
    print("start ok")
