# Połączenie z Mountained na udawanej bazie w pamięci; uruchamia go ekrany.py. Do prawdziwej bazy nic nie idzie.
import copy,urllib.parse
MT_ID="0b0b0b0b-0000-4000-8000-00000000000"
class Mt:
    def __init__(s):
        s.hasla={"ja@x.pl":("tajne123","bartek")}; s.tok={"r1":"bartek"}; s.wazne={}; s.n=0; s.patch=[]; s.zapytania=[]; s.off=False; s.przed=None; s.t=0; s.ref=0; s.rows={}
        s.dodaj(1,"Bartek",["ola","kuba"],{"name":"Zillertal","cur":"PLN","from":"2027-03-01","to":"2027-03-07","items":[{"n":"Szlak"}],"rt":{"CHF":4.5},"costs":[
            {"id":"c1","w":"Paliwo","a":300,"cu":"PLN","dt":"2027-03-01T10:15","by":"bartek","ad":"bartek","sp":None,"at":5},{"id":"c2","w":"Obiad <b>x","a":60,"cu":"CHF","fr":4.5,"fd":"2027-03-02","dt":"2027-03-02T13:00","by":"ola","ad":"ola","sp":["ola","bartek"],"at":6}],"settle":[]})
    def dodaj(s,i,o,m,d): s.rows[MT_ID+str(i)]={"id":MT_ID+str(i),"owner_name":o,"members":m,"data":d,"updated_at":s.czas()}
    def czas(s): s.t+=1; return f"2027-03-10T10:00:{s.t:02d}.123456+00:00"
    def sesja(s,nick,exp=3600): s.n+=1; a,r=f"a{s.n}",f"r{s.n}x"; s.wazne[a]=nick; s.tok={r:nick}; return {"access_token":a,"refresh_token":r,"expires_in":exp}
    def zmien(s,i,f): x=s.rows[MT_ID+str(i)]; f(x["data"]); x["updated_at"]=s.czas()
    def __call__(s,r):
        q=r.request; H={"access-control-allow-origin":"*"}; u=urllib.parse.urlsplit(q.url); p=dict(urllib.parse.parse_qsl(u.query)); s.zapytania.append((q.method,u.path)); odp=lambda j,k=200:r.fulfill(status=k,json=j,headers=H)
        if s.off: return r.abort()
        b=json.loads(q.post_data or "{}")
        if u.path=="/auth/v1/token":
            if p["grant_type"]=="password":
                h=s.hasla.get(b["email"]); return odp(s.sesja(h[1])) if h and h[0]==b["password"] else odp({"error":"invalid_grant"},400)
            s.ref+=1; n=s.tok.get(b["refresh_token"]); return odp(s.sesja(n)) if n else odp({"error":"invalid_grant"},400)
        if u.path=="/auth/v1/logout": return odp({},204)
        nick=s.wazne.get((q.headers.get("authorization") or "")[7:])
        if not nick: return odp({"message":"JWT expired"},401)
        if u.path.endswith("/my_username"): return odp(nick)
        assert u.path=="/rest/v1/shared_trips",u.path
        l=[x for x in s.rows.values() if nick in [y.lower() for y in [x["owner_name"],*x["members"]]] and p.get("id","eq."+x["id"])=="eq."+x["id"]]
        if q.method=="GET": return odp(copy.deepcopy(l))
        assert q.method=="PATCH" and p["id"] and p["updated_at"] and list(b)==["data"],(q.method,p,b)
        if s.przed: f,s.przed=s.przed,None; f()
        l=[x for x in l if "eq."+x["updated_at"]==p["updated_at"]]; s.patch.append((bool(l),b["data"]))
        for x in l: x["data"]=b["data"]; x["updated_at"]=s.czas()
        return odp(copy.deepcopy(l))
def mt_telefon(m,d=None,**k):
    c,q=telefon(**{"service_workers":"block","timezone_id":"Europe/Berlin",**k}); c.route("https://vzneaibmofguejivjfjw.supabase.co/**",m); c.clock.install(time=datetime.datetime(2027,3,18,10,0)); q.set_default_timeout(6000)
    if d: q.add_init_script("if(!localStorage['paliwo.v1'])localStorage['paliwo.v1']="+json.dumps(json.dumps(d)))
    q.goto(B); return c,q
if "mt_tylko" not in globals():
    m=Mt(); ZW={"id":"zw","name":"Zwykły","cur":"PLN","at":5,"ppl":["me","p1"],"costs":[{"id":"z1","w":"Paliwo","a":10,"cu":"PLN","dt":"2027-03-01","by":"me","at":1,"sp":["me","p1"]}],"settle":[]}; PO={**ZW,"id":"po","name":"Pobyt","mies":1}
    c4,z=mt_telefon(m,{"app":"paliwo","ppl":[{"id":"p1","n":"Ola"}],"fuel":{},"rates":{},"trips":[ZW,PO]}); D=lambda:z.evaluate("JSON.parse(localStorage['paliwo.v1'])"); L=lambda:next((t for t in D()["trips"] if t.get("mt")),None); R=lambda i=1:m.rows[MT_ID+str(i)]; tx=lambda s:z.inner_text(s).replace("\u00a0"," ")
    czekaj=lambda f,co="": [z.wait_for_timeout(50) for _ in range(100) if not f()] and None or f() or (_ for _ in ()).throw(AssertionError(co))
    def runda(): z.evaluate("dispatchEvent(new Event('online'))"); z.wait_for_timeout(350)
    def zapis(): z.wait_for_timeout(60); z.clock.run_for(1000); z.wait_for_timeout(400)
    zwykle=lambda:[t for t in D()["trips"] if t["id"] in("zw","po")]; Z0=json.dumps(zwykle(),sort_keys=True)
    # niezalogowany nie wysyła nic; błąd logowania; Enter w haśle loguje; hasła nigdzie nie ma
    z.wait_for_timeout(200); assert m.zapytania==[] and z.locator("#mn0").count()==1; z.click(".marka #bk"); z.fill("#me","ja@x.pl"); z.fill("#mh","zle"); z.press("#mh","Enter"); z.wait_for_function("document.querySelector('#er').textContent.includes('Zły e-mail')"); z.fill("#mh","tajne123"); z.click("#ml"); z.wait_for_selector("#mi .row"); assert z.locator("#mn0").count()==0 and "bartek" in tx("#mt") and tx("#ms")=="Połączone" and "Zillertal" in tx("#mi") and "3 osoby" in tx("#mi") and "połączony" in tx("#mi")
    assert "tajne123" not in z.evaluate("JSON.stringify(localStorage)"); z.click("#cx")
    # wyjazd z 3 osobami, te same bilanse; Ola to ta sama Ola; zwykły wyjazd i pobyt bez zmian
    t=L(); assert t["name"]=="Zillertal" and len(t["ppl"])==3 and "p1" in t["ppl"] and [x["n"] for x in D()["ppl"]]==["Ola","kuba"] and D()["ppl"][0]["u"]=="ola" and json.dumps(zwykle(),sort_keys=True)==Z0
    z.click("[data-t^=mt]"); z.wait_for_selector("#ad"); assert "Mountained" in tx(".szyld") and "65 zł" in tx("#ile") and "Obiad <b>x" in tx("#app") and "Dostajesz" in tx(".szyld"),tx(".szyld")
    for _ in range(4): runda()
    assert m.patch==[],"PATCH bez zmian"
    # cudzy wydatek tylko do podglądu
    z.click("[data-c=c2]"); assert "Dodane przez: Ola" in tx("dialog") and z.locator("dialog input,dialog select,dialog #dl,dialog .pri").count()==0; z.click("#cx")
    # dodane tutaj trafia tam, reszta wyjazdu co do znaku; bez „+ Osoba”
    przed=copy.deepcopy(R()["data"]); z.click("#ad"); z.click("[data-k0=Paliwo]"); assert z.locator("#cq [data-n]").count()==0 and z.locator("#cq [data-p]").count()==3; z.fill("#ca","90"); z.click("#cs >> text=Parking"); z.click("dialog .pri"); zapis(); czekaj(lambda:len(R()["data"]["costs"])==3,"nie doszło"); po=copy.deepcopy(R()["data"]); n=po["costs"].pop(); assert (n["w"],n["a"],n["by"],n["ad"],n["sp"])==("Parking",90,"bartek","bartek",None),n; po.pop("ed"); assert po==przed and len(m.patch)==1
    for _ in range(3): runda()
    assert len(m.patch)==1
    # dodane tam pojawia się tutaj, ale nie pod otwartym oknem
    m.zmien(1,lambda d:d["costs"].append({"id":"k1","w":"Kawa","a":9,"cu":"PLN","dt":"2027-03-03T08:00","by":"kuba","ad":"kuba","sp":None,"at":40})); z.click("#ad"); z.click("[data-k0=Paliwo]"); z.fill("#ca","12"); runda(); assert "Kawa" not in tx("#app") and z.input_value("#ca")=="12"; z.click("#cx"); zapis(); assert "Kawa" in tx("#app")
    # oba naraz z konfliktem: żadna zmiana nie ginie
    m.przed=lambda:m.zmien(1,lambda d:d["costs"].append({"id":"k2","w":"Bilety","a":30,"cu":"PLN","dt":"2027-03-03T09:00","by":"ola","ad":"ola","sp":None,"at":41})); n0=len(m.patch); z.click("#ad"); z.click("[data-k0=Paliwo]"); z.fill("#ca","20"); z.fill("#cw","Winieta"); z.click("dialog .pri"); zapis(); czekaj(lambda:len(m.patch)==n0+2,"konflikt"); z.wait_for_timeout(200); assert [x[0] for x in m.patch[n0:]]==[False,True]; w=sorted(c["w"] for c in R()["data"]["costs"]); assert w==sorted(c["w"] for c in L()["costs"])==sorted(["Paliwo","Obiad <b>x","Parking","Kawa","Bilety","Winieta"]),w
    # „Oddane” i cofnięcie idą w obie strony
    z.click("[data-pay]"); z.click("dialog .pri"); zapis(); assert len(R()["data"]["settle"])==1 and R()["data"]["settle"][0]["by"]=="bartek"; z.click("#d2 summary"); z.click("[data-un]"); zapis(); assert R()["data"]["settle"]==[]
    # skasowane tam: wiadomość i „Przywróć” z nowym id
    m.zmien(1,lambda d:d.update(costs=[c for c in d["costs"] if c["id"]!="c1"])); runda(); assert "Usunięte w Mountained: Paliwo" in tx("#toast") and "c1" not in [c["id"] for c in L()["costs"]]; z.click("#toast button"); zapis(); c=[c for c in R()["data"]["costs"] if c["w"]=="Paliwo"]; assert len(c)==1 and c[0]["id"]!="c1" and c[0]["ad"]=="bartek"
    # własny usunięty tutaj znika tam
    z.click("[data-c] >> text=Winieta"); z.click("#dl"); zapis(); assert "Winieta" not in [c["w"] for c in R()["data"]["costs"]]
    # bez sieci: wpis zostaje i wychodzi później
    m.off=True; z.click("#ad"); z.click("[data-k0=Paliwo]"); z.fill("#ca","15"); z.fill("#cw","Offline"); z.click("dialog .pri"); zapis(); z.reload(); z.wait_for_selector("#ad"); assert "Offline" in tx("#app"); z.click("#bk"); z.click(".marka #bk"); z.wait_for_timeout(200); assert tx("#ms")=="Czeka na wysłanie"; z.click("#cx"); m.off=False; runda(); assert "Offline" in [c["w"] for c in R()["data"]["costs"]]
    # token wygasł według zegara i odrzucony przed czasem: ciche odświeżenie
    n=m.ref; z.evaluate("()=>{const c=JSON.parse(localStorage['paliwo.mt']);c.s.e=1;localStorage['paliwo.mt']=JSON.stringify(c)}"); z.reload(); z.wait_for_timeout(400); assert m.ref==n+1; m.wazne={}; runda(); assert m.ref==n+2; m.zmien(1,lambda d:d["costs"].append({"id":"k3","w":"Lody","a":3,"cu":"PLN","dt":"2027-03-04T08:00","by":"kuba","ad":"kuba","sp":None,"at":50})); runda(); assert "Lody" in json.dumps(L())
    # odświeżenie odrzucone: dane zostają, prośba o zalogowanie; po zalogowaniu idzie zaległy wpis
    m.wazne={}; m.tok={}; runda(); assert z.locator(".marka .kropka").count()==1 and "zaloguj" in z.get_attribute(".marka #bk","aria-label").lower() and z.locator("#mn0").count()==0 and "Lody" in json.dumps(L()); z.click("[data-t^=mt]"); z.wait_for_selector("#ad"); z.click("#ad"); z.click("[data-k0=Paliwo]"); z.fill("#ca","7"); z.fill("#cw","Myto"); z.click("dialog .pri"); zapis(); z.click("#bk"); z.click(".marka #bk"); assert tx("#ms")=="Zaloguj się ponownie"; z.fill("#me","ja@x.pl"); z.fill("#mh","tajne123"); z.press("#mh","Enter"); z.wait_for_selector("#mi .row"); assert "Myto" in [c["w"] for c in R()["data"]["costs"]] and z.locator(".kropka").count()==0; z.click("#cx")
    # utracona pamięć wyjazdów przy zachowanym koncie: nic nie jest tam kasowane
    n=len(m.patch); ile_tam=len(R()["data"]["costs"]); kop=z.evaluate("localStorage['paliwo.v1']"); z.evaluate("localStorage['paliwo.v1']=JSON.stringify({app:'paliwo',ppl:[],trips:[{id:'x',name:'X',cur:'PLN',at:1,ppl:['me'],mies:1,costs:[],settle:[]}],fuel:{},rates:{}})"); z.reload(); z.wait_for_timeout(500); assert len(m.patch)==n and len(R()["data"]["costs"])==ile_tam and len(L()["costs"])==ile_tam
    # wczytana stara kopia też niczego tam nie kasuje
    st_kop=json.loads(kop); [t.update(costs=t["costs"][:1],mtb=t["mtb"][:1]) for t in st_kop["trips"] if t.get("mt")]; open("/tmp/stara.json","w").write(json.dumps({k:st_kop[k] for k in("app","ppl","trips")})); z.click(".marka #bk"); z.set_input_files("#fi","/tmp/stara.json"); z.click("#ko-z"); zapis(); runda(); assert len(m.patch)==n and len(R()["data"]["costs"])==ile_tam and len(L()["costs"])==ile_tam,(len(m.patch)-n,len(L()["costs"]))
    assert json.dumps(zwykle(),sort_keys=True)==Z0,"zwykłe wyjazdy zmienione"
    # „Edytuj”: tylko podgląd; „Odłącz” z „Cofnij”; odłączony nie wraca, a drugi raz można połączyć z listy
    z.click("[data-t^=mt]"); z.wait_for_selector("#ed"); z.click("#ed"); assert z.locator("dialog input,dialog select").count()==0 and "Nazwę i osoby zmienisz w Mountained" in tx("dialog"); z.click("#ol"); assert L() is None; z.click("#toast button"); assert L() and any(c.get("ad") for c in L()["costs"]); zapis(); assert len(m.patch)==n
    z.click("#ed"); z.click("#ol"); runda(); runda(); assert L() is None and [t["name"] for t in D()["trips"]].count("Zillertal")==1 and "ad" not in json.dumps([list(c) for t in D()["trips"] for c in t["costs"]]) and len(m.patch)==n
    z.click("#bk"); z.wait_for_selector(".marka #bk"); z.click(".marka #bk"); z.click("[data-l]"); z.wait_for_selector("#mi >> text=połączony"); z.click("#cx"); assert L() and [t["name"] for t in D()["trips"]].count("Zillertal")==2 and len({t["id"] for t in D()["trips"]})==len(D()["trips"])
    # usunięcie tutaj: tam zostaje, tu nie wraca, także po wylogowaniu i zalogowaniu
    z.click(f"[data-t={L()['id']}]"); z.wait_for_selector("#ed"); z.click("#ed"); z.click("#dl"); assert "w Mountained zostanie" in tx("#dl"); z.click("#dl"); z.wait_for_selector("#nt"); runda(); assert L() is None and len(m.patch)==n and len(R()["data"]["costs"])==ile_tam
    z.click("#bk"); z.click("#mw"); assert z.locator("#mn0").count()==1 and z.get_attribute("#mz","href")=="https://mountained.pl" and "To samo konto działa w obu apkach" in tx("#mt") and z.is_visible("#me") and z.evaluate("localStorage['paliwo.mt']") is None; z.fill("#me","ja@x.pl"); z.fill("#mh","tajne123"); z.press("#mh","Enter"); z.wait_for_selector("#mi .row"); assert L() is None; z.click("#mi [data-l]"); z.wait_for_selector("#mi >> text=połączony"); z.click("#cx")
    # wypisany z wyjazdu: zostaje tutaj jako zwykły
    m.rows.pop(MT_ID+"1"); runda(); z.clock.run_for(6500); z.wait_for_timeout(100); assert "Zillertal nie jest już w Mountained" in tx("#toast") and L() is None and [t["name"] for t in D()["trips"]].count("Zillertal")==2 and json.dumps(zwykle(),sort_keys=True)==Z0; c4.close()
    # powrót z Google: adres czysty od razu, wyjazd jest; błąd jest pokazany
    m=Mt(); s=m.sesja("bartek"); c4,z=telefon(service_workers="block"); c4.route("https://vzneaibmofguejivjfjw.supabase.co/**",m); c4.clock.install(time=datetime.datetime(2027,3,18,10,0)); z.goto(B+f"#access_token={s['access_token']}&refresh_token={s['refresh_token']}&expires_in=3600&token_type=bearer"); z.wait_for_selector("[data-t^=mt]"); assert z.evaluate("location.hash")=="" and "Połączono" in z.inner_text("#toast"); z.click(".marka #bk"); z.wait_for_selector("#mi .row"); boki(z,"mt konto"); c4.close()
    c4,z=telefon(service_workers="block"); z.goto(B+"#error_description=x&error=y"); z.wait_for_selector("#toast.on"); assert "Google nie powiodło" in z.inner_text("#toast") and z.evaluate("location.hash")==""; c4.close(); print("mountained ok")
