# Paliwo: mapa projektu dla Claude

Aplikacja (PWA) jednej osoby do dzielenia kosztów jazdy: pobyt rozliczany co miesiąc i krótkie wyjazdy, ceny paliw, plan tankowania. Telefon, często jedną ręką. Moduły ES bez budowania i bez frameworka. **Nie czytaj całości**: znajdź plik niżej, potem `grep -n "nazwaFunkcji"`. Pierwsza linia każdego modułu mówi, co w nim jest.

## Chcesz zmienić → otwórz
| co | gdzie |
|---|---|
| ekran startowy, kropka przy danych | `ekrany/start.js` |
| ekran wyjazdu i miesiąca, lista wydatków | `ekrany/wyjazd.js` |
| osoba, miesiące, „Oddane” | `ekrany/osoby.js` |
| okno przejazdu (km, cena, pasażerowie) | `ekrany/przejazd.js`; skąd i podpowiedzi miejsc: `ekrany/miejsca.js` |
| „Powtórz” w nowym przejeździe, rachunek „skąd ta kwota” | `ekrany/powtorz.js`, `ekrany/rachunek.js` |
| ekrany „Paliwo” i „Podsumowanie” pobytu | `ekrany/przeglad.js`, `ekrany/podsumowanie.js` |
| przesunięcie wpisu; animacje po zapisie i po oddaniu długu | `ekrany/przesun.js`, `ekrany/ruch.js` |
| okno wydatku | `ekrany/wydatek.js`; kwota, kurs, wybór osób (wspólne z przejazdem): `ekrany/pola.js` |
| krótki wyjazd w ramach pobytu: ekran, edycja, dołączanie i odłączanie | `ekrany/wycieczka.js`, liczenie `wyjazdy.js` |
| nowy wyjazd, edycja, usuwanie | `ekrany/edycja.js`; połączony z Mountained: `ekrany/mountained.js` |
| „Do dokończenia”: przejazdy, którym czegoś brakuje | `ekrany/szkice.js` |
| ustawienia, język, kod do bazy, kopia | `ekrany/dane.js` |
| Twoje auto: profil, licznik, kilometry do przypisania | dane `auto.js`, ekrany `ekrany/auto.js`, dane z auta i „Znajdź auto” `ekrany/dane-auta.js`; funkcja `tools/paliwo-pleos` |
| jazdy z auta: lista do sprawdzenia i podpowiedzi | `ekrany/jazdy.js`; wszystkie jazdy, rok, jedna jazda i „to było tu” `ekrany/historia-jazd.js`; historia i nauka `jazdy.js`; rozpoznawanie tras i spalanie `trasy.js` (czyste funkcje); skrót po stronie serwera `tools/paliwo-pleos/skrot.js` |
| trasa z linku Google Maps albo z nazwy, szukanie podobnych jazd | `ekrany/szukaj-trasy.js`; odcisk z linii mapy, ranking, zwrot skrętu `trasa-mapy.js`; drogi z OSRM `warianty()` w `droga.js` |
| gdzie stoi auto (tablica na starcie, adres) | `gdzieAuto`, `opiszMiejsce` w `ekrany/dane-auta.js` |
| wysyłanie | okno `ekrany/wyslij.js`, obraz i tekst `paragon.js` |
| lista cen bez mapy, otwieranie mapy | `ekrany/ceny.js` |
| liczenie długów i miesięcy | `calc.js` (czyste funkcje), `pobyt.js` |
| zakładki mapy | `mapa/okolica.js`, `mapa/trasa.js`; plan i link do Google `mapa/plan.js` |
| wybór stacji na postój, „Dodaj tankowanie”, własne stacje w planie | `mapa/tankowanie.js`; liczenie `planZWybranymi` w `droga.js`, kolejność `opcjeTankowania` w `marki.js` |
| paliwo na start, bak, spalanie, zapas | `mapa/auto.js`; pasek trasy z zakresami tankowania `mapa/pasek.js` |
| Google Maps: jeden link (9 punktów), „Ruszam stąd”, zapasowe etapy po 3 | `googleH` w `mapa/plan.js`, `etapyGoogle` w `link.js` |
| karta stacji, szukanie, punkty „Przez” | `mapa/karta.js`, `mapa/szukanie.js`, `mapa/punkty.js` |
| znaki i warstwy na mapie | `mapa/znaki-mapy.js`, `mapa/podklad.js` |
| wysokość i przeciąganie arkusza | `mapa/arkusz.js`; kliknięcia w nim `mapa/czynnosci.js` |
| która marka jest tania, mnożnik marka × autostrada | `mnoznik` w `marki.js`; gotowe miejsca `miejsca.js` |
| stacje z krajów (Actions) | `tools/stacje.py`; średnie krajowe `tools/ceny.py` |
| wygląd | `docs/WYGLAD.md`, potem `app.css` albo `mapa.css` (sekcje w komentarzach) |

## Pozostałe pliki
- `app.js` start, spina wszystko, service worker · `stan.js` dane `S`, `save()`, `T(id)` · `ekrany/widok.js` `render()`, `przejdz()`, `goHome()`
- `ui.js` `okno()`, `dlg`, `toast()`, `esc()`, `fmt()`, `tarcza()` · `znaki.js` ikony `IK`, znaki kategorii, `NAZWY`
- `cloud.js` baza, `merge.js` scalanie, `mountained.js` wymiana z Mountained · `jezyk.js` `t()`, `ile()`; słowniki `slownik.js`, `slownik-mapa.js`
- `stacje.js` ceny w Austrii, średnie krajów, szukanie miejsc, `cenaDla()` · `droga.js` trasa OSRM, Overpass, objazdy, plan, własne ceny · `dane.js` kafelki stacji · `link.js` linki Google Maps w obie strony
- `mapa/mapa.js` wejście `mapa(opcje)` · `mapa/stan.js` stan `M` z opisem pól · `mapa/pamiec.js` pamięć i kursy · `mapa/zbior.js` scalone stacje · `mapa/kawalki.js` wspólny HTML · `mapa/format.js` zapis liczb i dat

## Jak to działa
- **Stan aplikacji:** `S = { ppl, trips, fuel, rates }` w `stan.js`. Zmień `S`, wołaj `save()`: telefon, `render()`, potem w tle baza i Mountained. `S` i `nowi` podmienia się tylko przez `ustawS`, `ustawNowych`. Synchronizacja podmienia obiekty, więc przy zapisie szukaj wyjazdu od nowa: `T(t.id)`.
- **Ekrany** importują się nawzajem; to działa, bo używają siebie dopiero po kliknięciu. Na poziomie modułu nie wołaj funkcji z innych ekranów.
- **Mapa:** `M` to pierwszy argument prawie każdej funkcji w `mapa/`. Zmień pola `M`, wołaj `odswiez(M)`. Po każdym `await` sprawdź `zyje(M)`, a przy trasie `M.T === tr`.
- **Mapa ładuje się leniwie** (`import()` w `ekrany/ceny.js`), `lib/` dopiero w `silnik()`. Ścieżki w `fetch`, stylach i skryptach są względem strony, w `import` względem pliku; aplikacja stoi pod `/paliwo/`.
- **Pobyt** to wyjazd z `mies: 1`; `wMiesiacu(t, m)` daje kopię zawężoną do miesiąca, tylko do czytania. Długi zawsze z `przelewy(t)`. Przejazd to wydatek z `fu: { km, l, p, r }`, `km` już podwojone, gdy `r: 1`.

- **Kilometry z auta** nic nie przypisuje się samo. `wpisy` w `paliwo.auto` pamięta, ile km wziął który przejazd; usunięcie je oddaje. Przejazd spoza okna auta pyta, czy odjąć.
- **Jazdy z auta** (`paliwo.jazdy` = `{ j, tr, p }`): serwer zamienia próbki co sekundę na opis z odciskiem trasy (kierunek co 100 m, `z`). `podobienstwo()` porównuje odciski, `noga()` sprawdza jeszcze miejsce parkowania: inne miejsce odrzuca trasę, to samo pozwala poznać cel inną drogą. Miejsce znamy tylko z ostatniego postoju przed pytaniem, dlatego łączy się z jazdą po stanie licznika. Trasa uczy się z zapisanego przejazdu; nazwa, spalanie i skład idą na żywo z `S.trips` (`zywe()`). `st`: brak = czeka, 1 dodana, 2 pominięta, 3 sprzed listy (z `id`, gdy `skojarz()` połączyło ją z dawnym wpisem: ten sam dzień i kilometry). `nazwij()` uczy trasy bez kosztów (`prz` z `reczna`). `wspolne()` mówi, jaka część drogi jest ta sama (objazd, inny koniec): od niej zależy ranking i słabsza podpowiedź „najbardziej podobna” (`CZESC`). Trasa z mapy ma nogę z `mapa` i `zm`, aż zastąpi ją prawdziwa jazda. `lustro` w zbiorze: 1 albo -1, w którą stronę auto liczy skręt; wychodzi z pierwszej jazdy zgodnej z mapą. Progi sprawdzone na udawanych jazdach (`test/jazda-proba.mjs`), po zmianie puść `test/jazdy.test.mjs`.
- **Krótki wyjazd w pobycie** leży w nim: `t.wyc = [{ id, n, od, do, ppl }]`, a wpis ma etykietę `c.tr`. Wpis jest zapisany raz i rozliczany raz, w miesiącu pobytu; ekran `#pobyt/krótki` to kopia z `wWyjezdzie()`, tylko do czytania. Krótki bez pobytu to zwykły wyjazd. Wyjazdów z Mountained nie dołączamy. Etykieta sama się nie zaznacza.

- **Szkic** to przejazd bez kilometrów, spalania, ceny albo osób. Nie jest wydatkiem i nie wchodzi do sald; gotowy przejazd dostaje jego `id`, razem z kilometrami z licznika.

## Dane i usługi
- `localStorage`: `paliwo.v1` wszystko · `.baza` kod i wspólny stan · `.mt`, `.mt.ukryte` konto Mountained · `.ceny` rodzaj paliwa i pamięć cen · `.mapa` auto, kursy · `.auto` profil auta, licznik i klucz Pleos · `.jazdy` historia jazd, trasy i miejsca parkowania (tylko ten telefon) · `.goog`, `.goog.ile` klucz Google i licznik sprawdzeń · `.moje` własne ceny · `.szkice` niedokończone przejazdy (tylko ten telefon) · `.jezyk`, `.jezykw` język aplikacji i paragonu · `.ostatni` ostatnio otwarty pobyt (przyciski na starcie i skrót przy uruchomieniu) · `.lista` stacje z listy cen na tydzień (bez Tankerkönig). Osoba może mieć `tel` (przelew).
- Baza: Supabase „Eventura”, tylko tabele i funkcje `paliwo_*` (`docs/supabase.sql`), dostęp wyłącznie przez RPC z kodem użytkownika.
- Skrócone linki Google Maps rozwija funkcja Edge `paliwo-link` w Eventurze (kod: `tools/paliwo-link/index.ts`, wgrywana ręcznie, bez JWT, bez dostępu do bazy).
- Licznik auta (Kia, Hyundai, Genesis): Pleos Vehicle Data API przez funkcję Edge `paliwo-pleos` w Eventurze (`tools/paliwo-pleos/index.ts`, wgrywana ręcznie, bez JWT, bez dostępu do bazy). Klucz tylko w telefonie (`paliwo.auto`), pytanie w tle najwyżej raz na 15 minut; `wszystko: true` (okno auta) oddaje komplet danych, z położeniem, tylko do telefonu; `jazdy: { od, km }` oddaje nowe jazdy (najwyżej tydzień) i miejsce postoju, a z `do` starszy tydzień na prośbę (`pobierzStarsze()`). Funkcja ma dwa pliki, wgrywaj oba. Adres postoju daje Photon, raz na nowe miejsce.
- DO SPRAWDZENIA, zanim ktoś poza właścicielem podłączy auto: regulamin Pleos (wersja Hyundai/Genesis, pkt 9.2) zabrania udostępniania kluczy i działania w imieniu innych bez osobnej umowy, a klucze przechodzą przez `paliwo-pleos`. Regulaminu dla Kii nie sprawdzono. Kontakt z regulaminu: data-services.support@hyundai-europe.com.
- Mountained: osobny Supabase, `shared_trips`; zmieniamy tylko `data.costs` i `data.settle`.
- `ceny.json`: średnie krajów, odświeża Actions na `main`. Gałąź `dane`: kafelki stacji z `tools/stacje.py`, zawsze jeden commit nadpisywany siłą; nie scalać jej.
- Ceny konkretnych stacji: AT na żywo (E-Control, tylko najtańsze), FR, IT, SI, HR (ES, gdy źródło odpowiada) z gałęzi `dane`. Reszta bez cen: ocena z `marki.js`.
- Nominatim tylko na wyraźne polecenie, najwyżej raz na sekundę; podpowiedzi przy pisaniu dają Open-Meteo i Photon.
- Tabela OSRM przyjmuje 100 współrzędnych: `objazdy()` pyta o najwyżej 95 minus punkty; jedno pytanie na trasę.
- Overpass to tylko zapas, gdy gałąź `dane` nie odpowiada.
- Tankerkönig (Niemcy, `de.js`): klucz tylko w telefonie (`paliwo.tk`), danych nie zapisywać w repo ani w pamięci telefonu. Pytania tylko po ruchu użytkownika, najwyżej raz na minutę. Działa na liście cen i w „W okolicy”; w planie trasy Niemcy biorą ceny z nakordoni.
- nakordoni.eu (`nk.js`, kraje w `NK`: PL, CZ, CH, LI, DE; `/api/v2/data/fuel-cheapest`): klucz tylko w telefonie (`paliwo.nk`), ceny w walucie kraju, obowiązkowy odnośnik „Data by nakordoni.eu”, 1000 pytań dziennie. Lista, „W okolicy” (DE tylko bez klucza Tankerkönig) i plan trasy. Dokumentacja: github.com/nakordoni/api, `docs/fuel-cheapest.md`.

- Google Places (`goog.js`): klucz tylko w telefonie (`paliwo.goog`), licznik miesiąca (`paliwo.goog.ile`), twardy limit 1000 płatnych sprawdzeń: gdy całość by go przekroczyła, nie pytamy wcale. Tylko o stacje bez innej ceny, wybrane przez `doGooglePytan` (10 na postój, na jedyny 15, razem 32, bo tyle wynosi zalecany dzienny limit w Google) i po otwarciu „Gdzie tankujesz?” (10). Cen nie zapisywać w telefonie ani nie pokazywać na mapie (zasady Google), przy cenie „Google Maps”. Próba w Ustawieniach: po 10 stacji z DE i CH oraz jedno pytanie kontrolne w USA; pokazuje, ile cen Google przysłał, a ile odrzuciliśmy.

## Zasady
- Po każdej zmianie plików podbij `V` w `sw.js` i `WERSJA` w `ekrany/start.js`; nowy moduł dopisz do `FILES` (pilnuje `test/pliki.test.mjs`).
- Każdy tekst przez `t()` (w ekranach `_()`), po polsku, z tłumaczeniem `en` i `de` w słowniku; testy wykryją brak i nieużywane. Zapisane nazwy są zawsze po polsku: na ekran `wn()`, do zapisu `doZapisu()`.
- Tekst użytkownika i z sieci zawsze przez `esc()`.
- Nie łam zapisanych danych: stare wpisy muszą się wczytać, usuwanie ma „Cofnij”.
- Komentarze po polsku, krótko, o powodzie. Moduł do ok. 350 linii, linia do ok. 170 znaków, w szablonach HTML łam tylko wewnątrz `${ }`.
- Nie wpisuj do kodu ani testów prawdziwych adresów, kodów i nazwisk.

## Testy (od najtańszych)
1. `npm test`: ok. 2 s, liczenie, scalanie, linki, słowniki, lista offline.
2. `python3 test/e2e/mapa.py plan`: jeden przypadek mapy (nazwy funkcji w pliku); bez nazwy całość, kilka minut. Port 8125, serwer włącza sam. Atrapy w `wspolne_mapa.py`, `PORT` i `ZRZUTY` zmienia się zmiennymi.
3. `python3 test/e2e/ekrany.py wyjazd`: przypadki `wyjazd pobyt ceny mountained start jezyki bledy nowe` (pliki obok; nowe testy funkcji dopisuj do `nowe.py`). Najpierw `python3 -m http.server 8123` w katalogu repo.
4. `python3 test/e2e/baza.py`: tylko po zmianach w `cloud.js`, `merge.js`, SQL. Serwer 8123 i świeżo uruchomiony `db.mjs` (port 8124), skopiowany do katalogu z `npm i @electric-sql/pglite`.

Playwright z `/usr/bin/google-chrome`. Testy nie wychodzą do sieci, a w sesji Claude część usług bywa zablokowana: nie wnioskuj z tego, że usługa nie działa.

## Publikacja
GitHub Pages z `main`, katalog główny. Właściciel chce, żeby po zielonych testach od razu scalać i wypychać, bez pytania. Przed `push` zrób `git pull --rebase`: Actions dopisuje `ceny.json`.

## Pułapki
- Zamknięcie mapy woła `history.back()` chwilę po zniknięciu okna; nowe otwarcie w tej chwili od razu by się zamknęło.
- `innerHTML` arkusza podmienia się tylko przy zmianie tekstu; inaczej ginie fokus i kursor (`rysujListe`, `zFokusem`).
- Service worker: stara karta działa na starych plikach do odświeżenia; `app.js` odświeża raz, gdy nic nie jest otwarte.
- Overpass (font) siedzi za wysoko i nie ma znaku minus: `sign()` daje półpauzę.
- Ceny z ministerstw mają tylko dzień (`dz`), ważne do 8 dni; z E-Control mają godzinę.
- Google Maps: aplikacja bierze z linku 9 punktów pośrednich (`MAX_APP`), przeglądarka w telefonie 3 (`MAX_G`).
