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
z.click("[data-y='1']"); z.click("dialog .pri"); z.wait_for_selector("#ar"); assert V()["mies"]==1 and V()["ppl"]==["me"] and "Marzec 2027" in z.inner_text("#mm")
# przejazd z dwiema nowymi osobami dopisanymi w oknie; reszta wpisu zostaje, do wyjazdu trafiają przy zapisie
z.click("#ar"); assert on("#ft") and z.locator("#ct").count()==0; z.fill("#cw","Feldkirch"); z.fill("#fk","24"); z.click("dialog .pri"); assert "spalanie" in z.inner_text("#er")
z.fill("#fl","7,2"); z.fill("#fp","1,82"); assert z.input_value("#ca")=="6,29" and "48 km" in z.inner_text("#su")
z.click("#cq [data-n]"); z.fill("#cqi","<i>Ola"); z.press("#cqi","Enter"); assert okno_otwarte() and D()["ppl"]==[] and V()["ppl"]==["me"]
z.fill("#cqi","Ktoś"); z.click("#cqd"); z.click("#cq >> text=Ktoś"); z.fill("#cqi","Kuba")  # Ktoś odznaczony; Kuba niezatwierdzony, ale wpisany
assert z.input_value("#cw")=="Feldkirch" and z.input_value("#fk")=="24" and on("#ft"); z.click("dialog .pri"); assert not okno_otwarte(),z.inner_text("#er")
c1=V()["costs"][0]; assert c1["fu"]=={"km":48,"l":7.2,"p":1.82,"r":1} and len(c1["sp"])==3 and c1["by"]=="me" and [x["n"] for x in D()["ppl"]]==["<i>Ola","Kuba"] and len(V()["ppl"])==3
x=z.inner_text("#app"); assert "48 km, jadą: Ty, <i>Ola, Kuba" in x and "1 przejazd, 48 km" in x and "wszystkich" not in x.lower() and "wszyscy" not in x.lower(),x
# powtórka: „Dodaj przejazd”, trasa, skład, „Dodaj”
z.click("#ar"); assert z.input_value("#cw")=="" and not on("#cq >> css=[data-p] >> nth=0"); z.click("#ct button"); z.click("#cg button"); assert on("#ct button") and on("#cg button"); z.click("dialog .pri"); assert not okno_otwarte()
a,k=V()["costs"]; assert k["fu"]==a["fu"] and sorted(k["sp"])==sorted(a["sp"]) and k["a"]==6.29 and k["w"]=="Feldkirch" and "2 przejazdy, 96 km" in z.inner_text("#app")
# edycja: kilometry w jedną stronę i przełącznik wracają, ręczna kwota zostaje, osoba odznaczona znika z podziału
z.click("[data-c]"); assert z.inner_text("#dt")=="Edytuj przejazd" and z.input_value("#fk")=="24" and on("#ft") and z.input_value("#ca")=="6,29"; z.fill("#ca","7"); z.click("#cq >> text=Kuba"); z.click("dialog .pri")
k=[c for c in V()["costs"] if c["a"]==7][0]; assert len(k["sp"])==2 and k["fu"]["km"]==48 and len(V()["ppl"])==3 and len(V()["costs"])==2
# usunięcie z „Cofnij”, które przeżywa podmianę danych
z.click("[data-c]"); z.click("#dl"); assert len(V()["costs"])==1; z.click("#toast button"); assert len(V()["costs"])==2
# wpis z lutego przenosi do lutego; w marcu widać go jako zaległy
z.click("#ad"); assert z.input_value("#cw")=="Zakupy" and z.locator("#cq [aria-pressed=true]").count()==1; z.fill("#ca","30"); z.click("#cq >> text=Kuba"); z.click("#db"); z.fill("#cd","2027-02-28"); z.click("dialog .pri")
assert "Luty 2027" in z.inner_text("#mm") and "Płacisz, dzielą: Ty, Kuba" in z.inner_text("#app") and z.is_disabled("#mp"); z.click("#mn"); x=czyste(z.inner_text("#app")); assert "Marzec 2027" in z.inner_text("#mm") and "Zaległe" in x and "+15 €" in x and "Zakupy" not in x,x
z.click("[data-m='2027-02']"); assert "Luty" in z.inner_text("#mm"); z.click("#mm"); assert z.locator("dialog .tablica").count()==2; z.click("dialog [data-m='2027-03']"); assert "Marzec" in z.inner_text("#mm")
# osoba: kwoty miesiąc po miesiącu; „Oddane za wszystko” zapisuje spłatę na każdy miesiąc i daje się cofnąć
z.click(".dlugi [data-o] >> text=Kuba"); x=czyste(z.inner_text("dialog")); assert "17,09 €" in x and "+2,09 €" in x and "+15 €" in x and "Wyślij marzec" in x,x
z.click("dialog [data-w='2027-02']"); assert "Wyślij luty" in z.inner_text("dialog") and "Zakupy" in z.inner_text("dialog"); z.click("#ow"); s=V()["settle"]; assert sorted((y["m"],y["a"]) for y in s)==[("2027-02",15),("2027-03",2.09)],s
assert "Zaległe" not in z.inner_text("#app")
z.evaluate("""()=>{const n=localStorage['paliwo.v1'];dispatchEvent(new StorageEvent('storage',{key:'paliwo.v1',newValue:n}))}"""); z.click("#toast button"); assert V()["settle"]==[] and "Zaległe" in z.inner_text("#app")
# rozliczenie jednego miesiąca: skos, spłata z m tego miesiąca, reszta nietknięta
z.click("[data-m='2027-02']"); z.click("[data-pay]"); assert "Za luty" in z.inner_text("dialog"); z.click("dialog .pri"); z.wait_for_selector(".szyld.koniec.nowy"); assert "Miesiąc rozliczony" in z.inner_text(".szyld") and [y["m"] for y in V()["settle"]]==["2027-02"]
z.click("#mn"); assert z.locator(".szyld.koniec").count()==0 and "Zaległe" not in z.inner_text("#app"); z.click("#mm"); assert z.locator("dialog .koniec").count()==1; z.click("#cx")
# przejazd w pojedynkę: jest na drodze, nie ma go w rozliczeniu dla wszystkich
z.click("#ar"); z.fill("#cw","Bludenz"); z.fill("#fk","41"); z.click("dialog .pri"); assert "82 km, tylko Ty" in z.inner_text("#app")
z.evaluate("window.S=[];navigator.share=d=>{S.push(d.text);return Promise.resolve()};0"); z.click("#sd"); z.wait_for_selector("#wo:enabled"); assert "Cały miesiąc" in z.inner_text("#so"); z.click("#wt"); x=z.evaluate("S[0]"); assert "Marzec 2027" in x and "Feldkirch" in x and "Bludenz" not in x,x
# krótki wyjazd i z powrotem: nic nie ginie
p0=V(); z.click("#ed"); z.click("[data-y='0']"); z.click("dialog .pri"); p1=V(); assert "mies" not in p1 and p1["costs"]==p0["costs"] and p1["settle"]==p0["settle"] and z.locator("#ar").count()==0
z.click("[data-c] >> text=Feldkirch >> nth=0"); assert z.input_value("#fk")=="24"; z.click("dialog .pri"); assert len(V()["costs"])==4 and all("fu" in c for c in V()["costs"] if c["w"]!="Zakupy")
# „+ Osoba” w zwykłym wyjeździe: kwoty osób przeżywają dopisanie
z.click("#ad"); z.fill("#ca","10"); z.click("#cm"); z.fill("#cz input >> nth=0","4"); z.click("#cn"); z.fill("#cqi","Lena"); z.press("#cqi","Enter"); assert z.input_value("#cz input >> nth=0")=="4"; z.fill("#cz .am:last-child input","6"); z.click("dialog .pri"); assert len(V()["ppl"])==4 and list(V()["costs"][-1]["sh"].values())==[4,6]
z.click("#ed"); z.click("[data-y='1']"); z.click("dialog .pri"); z.wait_for_selector("#ar"); assert V()["mies"]==1 and [y.get("m") for y in V()["settle"]]==["2027-02"]
z.click("#bk"); z.wait_for_selector("#nt"); assert "Z każdym" in z.inner_text("#app"); z.click("section [data-o] >> text=Kuba"); assert z.locator("dialog [data-w^='2027']").count()==2; z.context.close()
# 11 długich imion: 320 px, tekst 200%, zwinięta lista osób, klawiatura
N=["Maksymiliana-Aleksandra-","Wolfeschlegelsteinhausen"]+[f"Osoba {i}" for i in range(9)]
pp=[{"id":f"p{i}","n":n} for i,n in enumerate(N)]
J=lambda i,m,sp:{"id":f"c{i}","w":"Najdłuższa-możliwa-nazwa-celu-bez-spacji-xx" if i%2 else "Feldkirch","a":12345.67,"cu":"EUR","dt":f"2027-0{m}-1{i}","by":"me","at":i,"sp":["me"]+sp,"fu":{"km":48,"l":7.2,"p":1.82,"r":1}}
dd={"app":"paliwo","ppl":pp,"fuel":{},"rates":{},"trips":[{"id":"v","name":"Donaudampfschifffahrtsgesellschaft","cur":"EUR","mies":1,"at":1,"ppl":["me"]+[x["id"] for x in pp],"settle":[],"costs":[J(1,2,["p0","p1"]),J(2,3,[x["id"] for x in pp]),J(3,3,["p0","p1","p2"])]}]}
for f in(1,2):
    z=pobyt_telefon(320,640,dd); z.evaluate(f"document.documentElement.style.fontSize='{f*100}%'")
    def ok(n): z.wait_for_timeout(300); boki(z,f"pobyt {n} x{f}"); z.screenshot(path=f"/tmp/320-p-{n}-{f}.png")
    ok("start"); z.click("[data-t]"); z.wait_for_selector("#ar"); ok("ekran"); z.click("#mm"); ok("miesiace"); z.click("#cx"); z.click(".ekipa button >> nth=1"); ok("osoba"); z.click("#cx")
    z.click("#ar"); ok("przejazd"); n=z.locator("#cq [data-p]").count(); assert n==7,n; z.click("#cqw"); assert z.locator("#cq [data-p]").count()==11 and not z.is_visible("#cqw"); z.click("#cq [data-n]"); z.fill("#cqi","Ż"); z.click("#pb"); z.click("#fb"); ok("przejazd-pelny"); z.click("#cx")
    z.click("#ad"); ok("wydatek"); z.click("#cx"); z.click("#sd"); z.wait_for_selector("#pg canvas"); ok("wyslij"); z.click("#cx"); z.click("#ed"); ok("edycja"); z.click("#cx"); z.context.close()
z=pobyt_telefon(390,480,dd); z.click("[data-t]"); z.click("#ar"); z.wait_for_timeout(300)
for s in("#ca","dialog .pri"): r=z.locator(s).bounding_box(); assert r["y"]>=0 and r["y"]+r["height"]<=480,(s,r)
z.click("#cq [data-n]"); z.wait_for_timeout(100); r=z.locator("#cqi").bounding_box(); s=z.locator(".stopka").bounding_box(); z.screenshot(path="/tmp/klawiatura-p.png"); assert r["y"]>=0 and r["y"]+r["height"]<=s["y"],(r,s)
z.context.close(); print("pobyt ok")
