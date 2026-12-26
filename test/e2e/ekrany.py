# Ekrany poza mapą. Wszystko: python3 test/e2e/ekrany.py; wybrane: python3 test/e2e/ekrany.py ceny jezyki. Wymaga serwera: python3 -m http.server 8123 w katalogu repo.
# Każdy przypadek to osobny plik obok, wykonywany w tej samej przestrzeni nazw. Sieć jest odcięta, odpowiedzi udawane. Zrzuty: /tmp/*.png, /tmp/shots9
import sys,time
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
        # innerText pomija to, czego przeglądarka nie rysuje (content-visibility), a testy czytają całą drogę
        c.add_init_script("addEventListener('DOMContentLoaded',()=>document.head.insertAdjacentHTML('beforeend','<style>.postoj,.dzien{content-visibility:visible!important}</style>'))")
        # starsze testy wypełniają pola w ustawieniach od razu, więc sekcje otwierają się same (zwinięcie sprawdza nowe.py)
        c.add_init_script("new MutationObserver(()=>window.__rozwin!==false&&document.querySelectorAll('#dlg details.ust:not([data-rozw])').forEach(d=>{d.dataset.rozw=1;d.open=true})).observe(document,{subtree:true,childList:true})")
        # starsze testy dodają te same wpisy po dwa razy: na pytanie o dubel odpowiada samo „Dodaj drugi raz” (pytanie sprawdza nowe.py)
        c.add_init_script("new MutationObserver(()=>window.__dubel!==false&&document.querySelector('#dlg2[open] #dd1')?.click()).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
        q=c.new_page(); q.on("pageerror",lambda e:errs.append(str(e))); q.on("console",lambda m:m.type=="error" and errs.append(m.text)); return c,q
    def boki(q,gdzie):
        w=q.evaluate("innerWidth"); assert q.evaluate("document.documentElement.scrollWidth")<=w,gdzie
        # nic nie wystaje, także w oknie, które samo przycina
        z=q.evaluate("""()=>[...document.querySelectorAll('#app *,dialog[open] *')].filter(e=>{const r=e.getBoundingClientRect();return !e.closest('.sr')&&!e.closest('svg')&&!e.closest('.rzad')&&r.width&&(r.right>innerWidth+.5||r.left<-.5)}).map(e=>e.tagName+'.'+e.className+' '+e.textContent.slice(0,30))""")
        assert not z,(gdzie,z)
    PLIKI=["wyjazd","pobyt","ceny","mountained","start","jezyki","bledy","nowe"]; wyb=sys.argv[1:] or PLIKI; assert set(wyb)<=set(PLIKI),PLIKI
    if "start" in wyb and "pobyt" not in wyb: wyb=["pobyt"]+wyb # start.py korzysta z atrap trasy z pobyt.py
    for plik in wyb: t0=time.time(); exec(open(__file__.replace("ekrany.py",plik+".py")).read()); print(plik,"ok,",round(time.time()-t0),"s",flush=True)
    # sieć jest w testach odcięta, więc błędy to tylko te z kodu
    errs=[e for e in errs if "Failed to load resource" not in e and "ERR_INTERNET_DISCONNECTED" not in e]; print("errs",errs); assert not errs
