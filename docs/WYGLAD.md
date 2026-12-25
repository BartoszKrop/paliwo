# Wygląd: świat znaków drogowych

Apka jednej osoby (kierowcy), używana na telefonie, często na stacji, na mrozie, jedną ręką. Ma zachwycać i być szybka.
Jeden pomysł: **oznakowanie dróg**. Płaskie, nasycone tablice odblaskowe, białe obwódki, duże litery. Bez gradientów, szkła, miękkich szarych cieni i identycznych zaokrąglonych kart.

## Tokeny
| nazwa | hex | gdzie |
|---|---|---|
| `--tlo` | #E6EAEB | tło (zimny beton) |
| `--asfalt` | #22282B | tekst, droga, wyświetlacz kwoty |
| `--tablica` | #0A4DA6 | tablice wyjazdów, elementy aktywne |
| `--zolty` | #FFC800 | JEDYNY główny przycisk na ekranie, czarny tekst |
| `--czerwony` | #CC1220 | skos „koniec”, oddajesz, usuwanie |
| `--zielony` | #00703C | dostajesz, rozliczone |
| `--bialy` | #FFFFFF | panele, obwódki |
| `--szary` | #55626A | tekst drugorzędny (min. 4.5:1 na tle) |

Pismo: `Overpass Variable` (krój z amerykańskich znaków drogowych) do wszystkiego; `Overpass Mono Variable` tylko na paragonie. Pliki w `fonts/` (latin + latin-ext). Skala: 13, 15, 17, 22, 30, 56 px. Kwoty 700–800, `font-variant-numeric: tabular-nums`. Overpass siedzi wysoko w wierszu: wyśrodkuj optycznie (np. `padding-top` 2–3 px w przyciskach i tarczach).
Rogi: tablice 14 px z białą obwódką 3 px odsuniętą 4 px od krawędzi; tarcze 6 px; przyciski 10 px; znaki kategorii 5 px. Pola dotyku min. 44 px.

## Elementy
- **Tablica** (`.tablica`): niebieska, biała obwódka do środka (`outline`/`box-shadow inset`).
- **Tarcza osoby** (`.tarcza`): numer drogi zamiast awatara. Prostokąt ok. 34×24, 2 pierwsze litery imienia wielkimi, biała cienka obwódka wewnątrz. Kolory kolejno: czerwony #CC1220, zielony #00703C, żółty #FFC800 (czarny tekst), brązowy #7A4419, pomarańczowy #E8590C (czarny tekst), fiolet #5B3A8E, turkus #007A87. „Ty”: biała z czarnym tekstem i czarną obwódką.
- **Znak kategorii** (`znak(nazwa)` z `znaki.js`): kwadrat jak znaki informacyjne „stacja paliw”, „parking”.
- **Droga**: pionowy pas asfaltu z białą przerywaną linią, przy nim postoje.
- **Koniec**: wyjazd w pełni rozliczony to biała tablica z czarnym tekstem i czerwonym skosem przez całość (jak „koniec miejscowości”).

## Ekrany
**Start.** „Paliwo” i ikona danych. Tablice wyjazdów jedna pod drugą na dwóch szarych słupkach widocznych w przerwach. Na tablicy: nazwa duża z lewej, pod nią tarcze osób, z prawej kwota i pod nią „dostajesz”/„oddajesz”. Rozliczone na końcu jako tablice „koniec”, niższe. Pod tablicami biały panel „Z każdym” (gdy >1 wyjazd i są długi): tarcza, imię, kwota; stuknięcie otwiera osobę. Stan zapisu w bazie małym tekstem. Dół: żółty „Nowy wyjazd”. Pusto: jedna duża tablica z tekstem „Dokąd jedziesz?”, która jest przyciskiem nowego wyjazdu (wtedy bez dolnego przycisku).

**Wyjazd.** Góra to tablica na pełną szerokość aż pod pasek stanu: wstecz, nazwa, wyślij, edytuj; tarcze osób; niżej „Dostajesz” i kwota 56 px (zmniejsza się, gdy długa). Cyfry kwoty **przewijają się jak licznik dystrybutora**, gdy się zmieni (tylko wtedy). Pod spodem przelewy: tarcza, imię, kwota, przycisk „Oddane”; przelewy między innymi osobno, `OL → KU`. Stuknięcie w osobę otwiera jej rozliczenie. Bilans wszystkich i lista oddanych: zwijane. Potem „Wydatki” z sumą i **droga**: dzień jako mały biały słupek kilometrowy z zieloną górą, każdy postój: znak kategorii na pasie, nazwa, kto zapłacił i na kogo (pełnymi słowami, bez kropek „·”), kwota. Dół: żółty „Dodaj wydatek”.
Gdy ostatni dług zostaje oddany: czerwony skos rysuje się przez tablicę (raz, ok. 500 ms), tablica bieleje, napis „Wszyscy rozliczeni”.

**Wydatek (okno od dołu).** Na górze wyświetlacz: asfaltowy panel, kwota wielkimi białymi cyframi, waluta w nim po prawej. Pod nim siatka 4×2 znaków kategorii z podpisami; nazwa do dopisania pod siatką. Przy Paliwie „Policz z trasy” (km, l/100, cena litra) i przełącznik „Tam i z powrotem” (×2). „Kto zapłacił” i „Na kogo” jako duże tarcze z imieniem. Data jako przycisk „Dziś”, po stuknięciu pole daty. Kurs tylko dla obcej waluty. Przyklejony dół: „Dodaj”.

**Osoba (okno).** Tarcza i imię, jej kwota do oddania/dostania, lista udziałów (`shares`), ile zapłaciła, ile oddała; przyciski „Oddane” i „Wyślij”. Ze startu: podział na wyjazdy.

**Wyślij (okno).** Podgląd paragonu (obraz), wybór: wszyscy albo osoba (tarcze), przyciski „Wyślij obraz” i „Wyślij tekst”.

## Ruch
Odpowiada na czynność: licznik kwoty, skos końca, tablica ze startu przechodzi w nagłówek wyjazdu (`startViewTransition`, gdy jest), okno wjeżdża od dołu 220 ms, tarcza przy zaznaczeniu lekko się wciska. Nic nie wjeżdża samo przy otwarciu. `prefers-reduced-motion`: bez ruchu.

## Teksty
Krótko, po polsku, zdania zwykłą literą. Bez zdań tłumaczących oczywistości, bez wersalików w etykietach, bez łączenia „ · ”.

## Nie ruszać
Format danych i klucze `localStorage` (`paliwo.v1`, `paliwo.baza`), `calc.js`, `merge.js`, `cloud.js`, `docs/supabase.sql`. Dane nie mogą zniknąć: wszystkie obecne zabezpieczenia w `app.js` zostają (kopia przed zamianą, „Cofnij”, brak zamykania brudnego okna stuknięciem obok, `esc()` na każdym tekście użytkownika, ręczny kurs `fm`, zmiana imienia, plik kopii, starsze wersje).

# Pobyt rozliczany co miesiąc

Właściciel mieszka pół roku za granicą, ma auto i co kilka dni jeździ z innymi ludźmi (np. do Austrii na zakupy). Raz w miesiącu rozlicza paliwo. Wpis przejazdu ma zająć 3 stuknięcia na parkingu.

**Dane (gotowe w `calc.js`, `merge.js`):** wyjazd z `mies: 1` to pobyt. Przejazd to zwykły wydatek z `fu: {km, l, p, r}` (`km` = łącznie, `r: 1` = wpisano w jedną stronę i podwojono). Spłata w pobycie ma `m: "RRRR-MM"` = miesiąc, za który jest. `wMiesiacu(t, m)` daje pobyt zawężony do miesiąca, na którym działa całe liczenie; `miesiace(t, teraz)` listę; `przelewy(t)` zastępuje `transfers(balances(t).bal)` WSZĘDZIE (rozliczony = `!przelewy(t).length` i brak wydatków bez kursu).

**Nowy / edytuj wyjazd:** przełącznik „Rozliczaj co miesiąc” (włączany i wyłączany także później). W pobycie można nie podać żadnej osoby.

**Ekran pobytu:** tablica jak przy wyjeździe, pod nazwą pas z miesiącem i strzałkami (‹ Luty 2027 ›; stuknięcie w nazwę otwiera okno z tablicami wszystkich miesięcy: kwota albo „koniec” ze skosem), tarcze tych, którzy jeździli w tym miesiącu, kwota za miesiąc, niżej „Łącznie 45 km” nie, tylko liczba przejazdów i kilometry („6 przejazdów, 312 km”). Domyślnie bieżący miesiąc; wybrany nie zmienia się sam po dodaniu wpisu z innego miesiąca, tylko przeskakuje na miesiąc wpisu. Gdy inne miesiące mają długi z użytkownikiem: pod przelewami panel „Zaległe” z wierszami miesiąc, kwota (stuknięcie przechodzi do miesiąca). Droga: wydatki tego miesiąca. „Oddane” zapisuje spłatę z `m` tego miesiąca. „Wyślij” wysyła paragon miesiąca (nazwa z miesiącem). Miesiąc rozliczony: skos jak przy końcu wyjazdu, ale tylko gdy miał wydatki.

**Dodawanie w pobycie:** dolny pas ma dwa przyciski: żółty „Dodaj przejazd” i biały „Wydatek”.
Okno „Przejazd”: na górze wyświetlacz z wyliczoną kwotą (nadal do ręcznej zmiany), pod nim **„Stałe trasy”**: wcześniejsze przejazdy z tego pobytu (nazwa i km, najczęstsze pierwsze, do 6, stuknięcie wypełnia nazwę, km i „Tam i z powrotem”), potem „Dokąd”, kilometry, „Tam i z powrotem” (domyślnie włączone), spalanie i cena litra z ostatniego przejazdu (zwinięte do jednego wiersza „7,2 l/100 km, 1,82 € za litr” z „Zmień”, gdy już znane), „Kto jedzie”. Płaci domyślnie „Ty” (zwinięte: „Płacisz Ty”, „Zmień”). Edycja przejazdu otwiera to samo okno.
Znak przejazdu na drodze: `znak("Przejazd")` (auto), gdy wydatek ma `fu` i nazwę inną niż Paliwo; podpis „48 km, jadą: Ty, Ola, Kuba”.

**Wybór osób (wszędzie):** na końcu kafelek „+ Osoba”: pole imienia od razu w oknie, podpowiedzi znanych osób spoza wyjazdu, Enter dodaje i zaznacza bez utraty reszty wpisu. Osoba trafia do wyjazdu dopiero przy zapisie wpisu. W pobycie: domyślnie zaznaczone tylko „Ty”; osoby ułożone od ostatnio jeżdżących, najpierw 7, reszta pod „Pokaż wszystkich”; nad nimi do 3 ostatnich składów („Ola, Kuba”) jednym stuknięciem.

**Osoba (z pobytu i ze startu):** w pobycie rozbicie na miesiące z kwotami; „Oddane za wszystko” zapisuje po jednej spłacie na każdy otwarty miesiąc z tą osobą (z „Cofnij”). „Wyślij” obejmuje wybrany miesiąc.

# Ceny paliw i Mountained

Dane gotowe: `stacje.js`, `ceny.json`, `mountained.js` (nie zmieniać bez potrzeby). Zewnętrzne teksty zawsze przez `esc()`.

**Ceny paliw (okno „Ceny paliw”).** Wejście: ikona dystrybutora w nagłówku startu (obok danych) i link „Ceny paliw” przy cenie litra w przejeździe i w „Policz z trasy”. Góra: przełącznik Benzyna / Diesel (pierwszy raz bez domyślnego, wybór zapamiętany). „Stacje w Austrii”: pole miejscowości z podpowiedziami (`miejsca`, tylko wybór z listy) i przycisk „Blisko mnie”; ostatnie miejsce ładuje się samo. Lista jak **pylon stacji**: nazwa, miejscowość, km, otwarte/zamknięte, cena wielkimi cyframi z małą trzecią cyfrą (1,61⁷), najtańsza wyróżniona żółtym. Austria publikuje ceny tylko najtańszych stacji: reszty bez ceny nie pokazywać, najwyżej „+4 bez ceny”. Punkt poza Austrią i najbliższa stacja dalej niż 40 km: „W pobliżu nie ma austriackich stacji”. Stuknięcie w stację: „Nawiguj” (`https://www.google.com/maps/dir/?api=1&destination=lat,lng`) i, gdy okno otwarto z przejazdu, „Użyj ceny” (wpisuje cenę i walutę EUR, wraca do przejazdu bez utraty wpisu). Niżej „Średnie w krajach”: flagi NIE, skrót kraju w owalnej białej tabliczce jak naklejka samochodowa (A, D, CZ, PL, SK, I…), cena w EUR, data tygodnia; najpierw Austria, Niemcy, Czechy, Polska, reszta zwinięta; też można użyć w przejeździe. Na dole: „Źródła: E-Control, Komisja Europejska, Open-Meteo” i dla Szwajcarii i Liechtensteinu link „Ceny w Szwajcarii” do https://benzin.tcs.ch (bez danych). W przejeździe, gdy cena litra jest z wpisu starszego niż 10 dni: „cena sprzed 12 dni”.

**Mountained.** Wejście w oknie danych (ikona bazy), osobna część „Mountained”: e-mail, hasło (`autocomplete="current-password"`, nigdy nie zapisywane), „Zaloguj”, pod spodem „Zaloguj przez Google”. Po zalogowaniu: nick, stan („Połączone ✓”, „Czeka na wysłanie”, „Zaloguj się ponownie”, treść `blad`), „Wyjazdy z Mountained” (`lista()`, przy niepołączonych „Połącz”), „Wyloguj”.
Połączony wyjazd to zwykły krótki wyjazd z `mt`: na tablicy i w nagłówku mały znak gór z podpisem „Mountained”. Wydatki, „Oddane” i cofanie działają jak zwykle i idą w obie strony. W „Edytuj”: nazwy, waluty, osób i typu nie zmienia się tutaj (pokazane, nieedytowalne, z jednym zdaniem „Nazwę i osoby zmienisz w Mountained”), jest „Odłącz” (zostaje jako zwykły wyjazd, `ukryj(mt)` i usunięcie `mt`, `mtb`, `ad`) i „Usuń” (tylko stąd, `ukryj(mt)`, w Mountained zostaje; napisz to na przycisku potwierdzenia). „+ Osoba” ukryte. Cudzy wydatek (`c.ad`) otwiera się tylko do podglądu („Dodane przez: Ola”), jak w Mountained.
Gdy `wstaw` zgłasza `znikly`: komunikat „Usunięte w Mountained: Paliwo” z „Przywróć” (dodaje z nowym id). `odlacz`: „Zillertal nie jest już w Mountained, zostaje tutaj”.
Podpięcie: `mt.init({...})`; `osoba(nick)` szuka w `S.ppl` pola `u`, potem tego samego imienia bez `u` (wtedy dopisuje `u`), inaczej tworzy `{id, n: nick, u: nick}`; `wstaw` nie woła `soon()` Mountained, ale woła zapis lokalny i `cloud.soon()`; `save()` woła też `mt.soon()`. `powrot()` na starcie, przed pierwszym `render()`, zanim adres po # zostanie uznany za wyjazd.

# Przejazd: trasa i cena same (zmienia wcześniejszy opis okna „Przejazd”)

Cel: „Dodaj przejazd”, wpisz „Feld…”, wybierz Feldkirch, zaznacz osoby, „Dodaj”. Kilometry i cena litra wpisują się same i są widoczne.

**Skąd.** Pobyt ma `dom: {n, lat, lng}`; gdy brak, działa `VADUZ`. W oknie przejazdu nad „Dokąd” jeden wiersz „Z: Vaduz” i „Zmień” (wyszukiwarka `miejsca` i „Jestem tu teraz”); zapis od razu w pobycie, więc ustawia się raz (adres akademika). To samo pole w „Edytuj” pobytu. Adresu nigdy nie wpisywać do kodu ani testów.
**Dokąd.** Pole z podpowiedziami `miejsca(q, dom)` od 3 znaków (opóźnienie ok. 350 ms, starsze odpowiedzi ignorowane). Wybór wpisuje nazwę, pobiera `trasa(dom, cel)` do kilometrów i `cenaDla(cel, rodzaj, kurs CHF→EUR)` do ceny. Sam wpisany tekst bez wyboru też działa (km i cena ręcznie). Współrzędne celu zostają w `fu.c = {lat, lng, k: kraj}`, dzięki temu „Stałe trasy” biorą zapisane km i od razu świeżą cenę. Stare trasy bez `c`: km z trasy, cena ostatnia.
**Cena litra zawsze na widoku**, jako mały pylon stacji pod kilometrami (asfalt, wielkie cyfry z małą trzecią): „1,61⁹ €”, pod nią skąd: „Shell, Feldkirch, dziś”; obok „Zmień” (ręczne wpisanie, spalanie) i „Ceny paliw”. Pod spodem jeden wiersz porównania: „Liechtenstein 1,78 CHF, czyli 1,92 €: drożej o 0,31 €”. Gdy wygrywa Liechtenstein albo Szwajcaria: „taniej niż w Feldkirch o …” i cena w CHF. Waluta przejazdu idzie za ceną. Podczas pobierania „Szukam ceny…” bez skakania układu, kwota liczy się od razu po danych. Bez sieci: ostatnia cena z dopiskiem „ostatnia cena, sprzed 3 dni”.
Raz bez wyboru: przy pierwszym przejeździe „Benzyna / Diesel” w miejscu ceny (zapamiętane w `pamiec`).
**Nigdy nie nadpisywać:** ceny, kilometrów i waluty zmienionych ręcznie w tym oknie; zapisanego przejazdu przy edycji (dopiero nowy cel albo „Odśwież cenę”). Kurs CHF→EUR z istniejącego `rate()`.
**Ceny paliw (okno):** w „Średnie w krajach” Liechtenstein (FL) i Szwajcaria (CH) w CHF z przeliczeniem na € małym tekstem, zaraz po Austrii; link do benzin.tcs.ch zostaje jako „Stacje w Szwajcarii”. Źródła: dopisz „OpenVan.camp” jako link https://openvan.camp/ (CC BY 4.0) oraz „OpenStreetMap”.
**Dolny pas pobytu:** „Przejazd” i „Wydatek” to równorzędne przyciski: ta sama szerokość, ten sam żółty kolor i ten sam rozmiar, każdy ze swoją ikoną (auto, wózek). Dotyczy też 320 px. Zasada „jeden żółty” ma tu wyjątek. Miejsce i waga obu okien też równe: podobny układ, ten sam wyświetlacz kwoty.

# Mapa, gotowe miejsca, porządki (25.12, ma pierwszeństwo przed wcześniejszym)

**Start.** Znikają: „Włącz zapis w bazie” i każdy stan zapisu na dole (stan jest w oknie danych; mała czerwona kropka na ikonie bazy tylko przy błędzie kodu lub logowania) oraz panel „Z każdym”. Na dole startu skromny pasek Mountained: znak gór, „Mountained”, „Planuj wyjazdy w góry”, link https://mountained.pl; tylko gdy konto nie jest połączone.
**Pobyt.** Pod drogą zwijany, domyślnie otwarty panel „Razem z każdym” za cały pobyt (wszystkie miesiące, `withEach([t])`): tarcza, imię, kwota, stuknięcie otwiera osobę w tym pobycie. Osoba pokazuje tylko dane tego wyjazdu.
**Dane, część Mountained:** „Zaloguj” oraz „Załóż konto” (otwiera https://mountained.pl, podpis „To samo konto działa w obu apkach”).
**Paragon:** ostatnia linia małym drukiem „mountained.pl”.
**Przejazd.** Start domyślnie „Tu, gdzie jestem” (położenie pobierane przy otwarciu, do 8 s; bliżej niż 1,5 km od `dom` pokazuje nazwę `dom`, blisko gotowego miejsca jego nazwę, inaczej „Moje położenie”). Bez zgody lub sygnału: `dom`. „Zmień”: „Tu, gdzie jestem”, `dom` („Akademik” jako nazwa do ustawienia), `STARTY` jako kafelki, niżej szukanie; wybór dotyczy tego przejazdu, a „Ustaw jako stały” zapisuje `dom`. „Dokąd”: przy pustym polu kafelki: własne stałe trasy, potem `CELE` (razem do 8, „Więcej”). Spalanie zawsze widoczne jako pole; podpowiada ostatnie z przejazdu do tego samego celu, inaczej ostatnie w ogóle. `cenaDla(cel, rodzaj, kurs, start, moje(rodzaj))`.
**Mapa paliw** (`mapa.js`, `mapa.css`): pełny ekran, otwierana ikoną dystrybutora na starcie i „Ceny paliw” w przejeździe; dotychczasowa lista zostaje jako widok „Lista”. Tło OpenFreeMap positron, MapLibre z `lib/` ładowane dopiero tu. Na dole arkusz do przeciągania. Ceny jako pylony (asfalt, białe cyfry, najtańsza żółta), stacje bez ceny jako małe szare punkty. Tryb „W okolicy”: pyta o środek mapy po jej zatrzymaniu (siatka 0,05°, pamięć 10 min, od zoomu 10 także Overpass). Tryb „W trasie”: skąd, dokąd (gotowe miejsca i szukanie), linia, stacje po drodze, ranking „najtaniej z objazdem” (`objazdy`, `ranking`, 30 l), kraje na trasie ze średnimi. Trasa ponad 150 km: „Plan tankowania” (bak, ile jest teraz, spalanie; pamiętane) z postojami „km 212, Czechy, dolej 35 l, ok. 54 €” i sumą.
Stacja: nazwa, cena, skąd i z kiedy, „Nawiguj”, „Użyj ceny” (gdy z przejazdu), a gdzie nie ma danych: „Wpisz cenę z pylonu” (`zapiszCene`, CHF w LI i CH). Własna cena ma datę i zawsze jest odróżniona. Średnia kraju nigdy nie udaje ceny stacji.

# Języki

Polski, angielski (brytyjski) i niemiecki (austriacki, „du”). Kluczem `t()` jest polski tekst, tłumaczenia są w `slownik.js` i `slownik-mapa.js`; `npm test` pilnuje kompletności. Dane są zawsze po polsku (`NAZWY`): na ekran przez `wn()`, z pola do zapisu przez `doZapisu()`. Język wybiera się na dole okna „Ustawienia”, domyślnie jest język telefonu. Paragon i tekst mają własny wybór „PL EN DE” (`paliwo.jezykw`).

# Trasa przez punkty

W „W trasie” na niebieskiej tablicy drugi wiersz: „Przez” z nazwami po przecinku i „+” (bez punktów: „Dodaj punkt”), zawsze jeden wiersz, do 5 punktów. Kolejność i usuwanie w arkuszu. Na mapie punkty to małe niebieskie numery; przytrzymanie palca pokazuje „Jedź tędy”. Pełny link z Google Maps wkleja się w „Dokąd jedziesz?” (`link.js`). „Otwórz w Google Maps” prowadzi przez stacje z planu i punkty, najwyżej 3; pominięte są wypisane. Przy stacji: „Nawiguj przez tę stację do celu”.

# Stacje bez cen na żywo

Pierwszeństwo mają zawsze stacje z ceną. Tam, gdzie cen nie ma (CZ, PL, DE, CH, LI, SK, HU, NL, BE), `marki.js` ocenia stację po marce i położeniu: „Zwykle tanio”, „Przeciętnie”, „Zwykle drogo”. Zawsze słowem, kolor tylko pomaga; raz w sekcji „Ocena po marce i położeniu, nie aktualna cena”.
**W trasie:** pod rankingiem sekcja „Bez cen na żywo”: „Lekki zjazd, zwykle tanio” (objazd do 10 km), „Przy samej trasie” (do 0,6 km albo autostrada), „Lekki zjazd” (do 5 km); po 4 stacje równo po trasie (`rozloz`), „Pokaż więcej”, filtr „Tanie / Wszystkie”. Prawdziwe objazdy: jedno zapytanie dla 66 stacji (`kandydaci`). Postój na średniej krajowej przechodzi na tanią stację do 40 km dalej (`planPrzezTanie`).
**W okolicy:** te same trzy oceny jako grupy, od najbliższej. **Na mapie:** tanie to małe żółte znaki z marką (do 14, po cenach), przeciętne szare kropki, drogie jaśniejsze.
**Karta:** ocena i powód, objazd, średnia kraju, „Nawiguj”, „Sprawdź cenę w Google Maps”, na końcu mały link „Wpisz cenę”. Nigdzie indziej nie zachęcamy do wpisywania.
