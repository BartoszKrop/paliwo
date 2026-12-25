# Ceny paliw; uruchamia go ekrany.py. Stacje i miejscowości są zmyślone, nic nie wychodzi do sieci.
CENY_ST=[("Diskont Tankstelle Rankweil","RANKWEIL",5.1,1.617,True),("JET Feldkirch","FELDKIRCH",1.2,1.619,True),("DISK","FELDKIRCH",2.4,1.619,True),("Shell Levis","FELDKIRCH",1.9,1.629,True),("OMV","FELDKIRCH",0.8,1.629,False),("eni <b>Rankweil","RANKWEIL",5.6,1.629,True)]
def ceny_stacje(dal=0): return [{"name":n,"location":{"city":m,"address":"Hauptstraße 12","latitude":47.23+i/100,"longitude":9.6},"distance":km+dal,"open":o,"prices":[{"amount":c}]} for i,(n,m,km,c,o) in enumerate(CENY_ST)]+[{"name":f"Bez {i}","location":{"city":"FELDKIRCH","latitude":47.2,"longitude":9.6},"distance":7+dal,"open":True,"prices":[]} for i in range(4)]
def ceny_trasy(c,st):
    st.update({"ile":0,"typ":"","zepsute":False,"dal":0,"url":""})
    def stac(r):
        st["ile"]+=1; st["url"]=r.request.url; st["typ"]="d" if "fuelType=DIE" in r.request.url else "p"
        return r.fulfill(status=500,json={},headers={"access-control-allow-origin":"*"}) if st["zepsute"] else r.fulfill(json=ceny_stacje(st["dal"]),headers={"access-control-allow-origin":"*"})
    c.route("https://api.e-control.at/**",stac)
    c.route("https://geocoding-api.open-meteo.com/**",lambda r:r.fulfill(json={"results":[{"name":"Feldkirch","country_code":"AT","admin1":"Vorarlberg","latitude":47.23,"longitude":9.6},{"name":"Feldkirchen <i>","country_code":"DE","admin1":"Bayern","latitude":48.1,"longitude":11.7}]},headers={"access-control-allow-origin":"*"}))
if "ceny_tylko" not in globals():
    st={}; c3,z=telefon(viewport={"width":320,"height":640},service_workers="block",timezone_id="Europe/Berlin"); ceny_trasy(c3,st); c3.route("**/ceny.json",lambda r:r.fulfill(path="/home/claude/paliwo/ceny.json") if not st["zepsute"] else r.abort()); z.set_default_timeout(6000)
    c3.route("**/api.frankfurter.dev/**",lambda r:r.fulfill(json={"rates":{"CHF":0.95,"EUR":1.05}}))
    c3.clock.set_fixed_time(datetime.datetime(2027,3,18,10,0)); z.goto(B); tx=lambda s:z.inner_text(s).replace("\u00a0"," ")
    # pierwszy raz: bez paliwa nic się nie ładuje; wybór i miejsce zostają zapamiętane
    z.click("#pal"); assert z.locator("#pr [aria-pressed=true]").count()==0 and not z.is_visible("#pc"); z.click("#pr [data-y=p]"); assert "Austria" in tx("#pk") and "tydzień od 14 grudnia" in tx("#pk") and not z.is_visible("text=Węgry") and st["ile"]==0
    z.type("#pm","Feldk"); z.click("[data-j='0']"); z.wait_for_selector(".pylon"); x=tx("#pl"); assert z.locator(".stacja").count()==6 and "+4 bez ceny" in x and "eni <b>Rankweil" in x and "Rankweil, 5,1 km, otwarte" in x and "zamknięte" in x and "Bez 1" not in x,x
    assert "Diskont" in tx(".naj") and "1,617 € za litr" in tx(".naj"); boki(z,"ceny 320"); z.click(".stacja >> nth=1 >> button"); a=z.locator(".stacja >> nth=1 >> a"); assert a.get_attribute("href")=="https://www.google.com/maps/dir/?api=1&destination=47.239999999999995,9.6" or "destination=47.24" in a.get_attribute("href"); assert a.get_attribute("rel")=="noopener noreferrer" and z.locator("[data-u]").count()==0; boki(z,"ceny 320 otwarta")
    z.click("#pr [data-y=d]"); z.wait_for_selector(".pylon"); assert st["typ"]=="d"; z.click("#cx2"); n=st["ile"]; z.reload(); z.click("#pal"); z.wait_for_selector(".pylon"); assert st["ile"]==n+1 and z.input_value("#pm")=="Feldkirch" and z.get_attribute("#pr [data-y=d]","aria-pressed")=="true"
    # blisko mnie: brak zgody i zgoda; w zapytaniu tylko zaokrąglone położenie; daleko od Austrii
    z.click("#pt"); z.wait_for_function("document.querySelector('#pe').textContent.includes('Brak zgody')"); c3.grant_permissions(["geolocation"]); c3.set_geolocation({"latitude":47.141234,"longitude":9.521234}); z.click("#pt"); z.wait_for_function("document.querySelector('#pt').getAttribute('aria-pressed')==='true'"); z.wait_for_selector(".pylon"); assert "latitude=47.1410&longitude=9.5210" in st["url"] and tx("#pe")=="",st["url"]
    st["dal"]=300; z.fill("#pm",""); z.type("#pm","Feldkirchen"); z.click("[data-j='1']"); z.wait_for_selector("text=W pobliżu nie ma austriackich stacji"); st["dal"]=0
    # błąd: komunikat i ponowna próba, średnie z pamięci
    st["zepsute"]=True; z.click("#cx2"); z.reload(); z.click("#pal"); z.wait_for_selector("#pj2"); assert "Nie udało się pobrać cen" in tx("#pl") and "Niemcy" in tx("#pk"); boki(z,"ceny błąd"); st["zepsute"]=False; z.click("#pj2"); z.wait_for_selector(".pylon"); z.click("#cx2")
    st["zepsute"]=True; z.evaluate("localStorage.removeItem('paliwo.ceny')"); z.reload(); z.click("#pal"); z.click("#pr [data-y=p]"); z.wait_for_selector("#pk >> text=Nie udało się pobrać cen"); st["zepsute"]=False; z.evaluate("localStorage.clear()"); z.reload()
    # cena do przejazdu: wpis pod spodem zostaje, z nową osobą, ręczną datą i znacznikiem zmian
    z.click("#nt"); z.click("[data-y='1']"); z.fill("#tn","Vaduz"); z.select_option("#tc","CHF"); z.click("dialog .pri"); z.click("#ar"); z.fill("#cw","Feldkirch"); z.fill("#fk","24"); z.fill("#fl","7,2"); z.fill("#fp","1,9"); z.click("#cq [data-n]"); z.fill("#cqi","Ola"); z.press("#cqi","Enter"); z.fill("#cqi","Ku")
    assert z.input_value("#cc")=="CHF"; z.click("#fc"); z.click("#pr [data-y=p]"); z.type("#pm","Feldk"); z.click("[data-j='0']"); z.wait_for_selector(".pylon"); z.click(".stacja >> nth=0 >> button"); boki(z,"ceny z przejazdu"); z.click(".stacja >> nth=0 >> [data-u]"); assert not z.evaluate("document.querySelector('#dlg2').open") and z.evaluate("document.querySelector('#dlg').open")
    assert z.input_value("#fp")=="1,617" and z.input_value("#cc")=="EUR" and z.input_value("#cw")=="Feldkirch" and z.input_value("#ca")=="5,59" and z.input_value("#cqi")=="Ku" and z.locator("#cq [aria-pressed=true]").count()==1; z.wait_for_function("document.querySelector('#cr').value==='0,95'")
    z.mouse.click(160,3); assert z.evaluate("document.querySelector('#dlg').open"),"okno z wpisem zamknęło się od stuknięcia obok"
    z.fill("#cqi",""); z.click("dialog .pri"); k=z.evaluate("JSON.parse(localStorage['paliwo.v1']).trips[0].costs[0]"); assert k["fu"]["p"]==1.617 and k["cu"]=="EUR" and k["fr"]==0.95 and len(k["sp"])==2,k
    # samo obejrzenie cen niczego nie zmienia; średnia kraju też działa; cena starsza niż 10 dni jest opisana
    z.click("#ar"); z.click("#ct button"); z.click("#fc"); z.wait_for_selector(".pylon"); z.keyboard.press("Escape"); assert z.input_value("#ca")=="5,59" and z.input_value("#fp")=="1,617" and "sprzed" not in tx("dialog"); z.click("#fc"); z.click("[data-u='1.541']"); assert z.input_value("#fp")=="1,541"; z.click("#cx")
    c3.clock.set_fixed_time(datetime.datetime(2027,3,30,10,0)); z.click("#ar"); assert "cena sprzed 12 dni" in tx("dialog"); z.click("#fb"); z.fill("#fp","1,7"); assert "sprzed" not in tx("dialog"); z.click("#cx")
    # „Policz z trasy” w zwykłym wydatku
    z.click("#ad"); z.click("#cs >> text=Paliwo"); z.click("#fb"); z.click("#fc"); z.wait_for_selector(".pylon"); z.click(".stacja >> nth=1 >> button"); z.click(".stacja >> nth=1 >> [data-u]"); assert z.input_value("#fp")=="1,619"; c3.close(); print("ceny ok")
