# Wygląd: świat znaków drogowych

Aplikacja jednej osoby (kierowcy), na telefonie, często na stacji, na mrozie, jedną ręką. Pomysł: **oznakowanie dróg**. Płaskie, nasycone tablice, białe obwódki, duże litery. Bez gradientów, szkła, miękkich szarych cieni i identycznych zaokrąglonych kart. To opis stanu obowiązującego; po zmianie decyzji popraw zdanie, nie dopisuj nowego rozdziału.

## Tokeny (`:root` w app.css)
| nazwa | hex | gdzie |
|---|---|---|
| `--tlo` | #E6EAEB | tło (zimny beton) |
| `--tekst` | #22282B | tekst i ciemne kreski |
| `--asfalt` | #22282B | ciemne powierzchnie: droga, wyświetlacz kwoty, pylon |
| `--tablica` | #0A4DA6 | tablice wyjazdów, elementy aktywne |
| `--zolty` | #FFC800 | główny przycisk ekranu, czarny tekst; najtańsza stacja |
| `--czerwony` | #CC1220 | skos „koniec”, oddajesz, usuwanie |
| `--zielony` | #00703C | dostajesz, rozliczone |
| `--bialy` | #FFFFFF | panele, obwódki |
| `--szary` | #55626A | tekst drugorzędny (min. 4.5:1 na tle) |

Pismo: `Overpass Variable` do wszystkiego, `Overpass Mono Variable` tylko na paragonie. Skala: 13, 15, 17, 22, 30, 56 px. Kwoty 700–800, cyfry równej szerokości. Overpass siedzi za wysoko: wyśrodkuj optycznie górnym odstępem.
Rogi: tablice 14 px z białą obwódką 3 px odsuniętą 4 px, tarcze 6, przyciski 10, znaki kategorii 5. Pole dotyku min. 44 px. Wszystko działa od 320 px i przy tekście 200%.

## Elementy
- **Tablica** (`.tablica`): niebieska, biała obwódka do środka.
- **Tarcza osoby** (`.tarcza`): numer drogi zamiast awatara, 2 litery imienia, biała obwódka. Kolory w `KOL` (ui.js); „Ty” biała z czarnym.
- **Znak kategorii** (`znak()`): kwadrat jak znaki informacyjne. Przejazd ma auto.
- **Droga**: pas asfaltu z białą przerywaną linią, przy nim postoje; dzień to słupek kilometrowy z zieloną górą.
- **Koniec**: rozliczony wyjazd lub miesiąc (gdy miał wydatki) to biała tablica z czerwonym skosem.
- **Pylon stacji**: asfalt, wielkie cyfry z małą trzecią, najtańsza na żółtym.
- **Naklejka kraju**: owalna, biała (A, D, CZ, FL). Bez flag.
- **Drogowskaz** (`.drg`): małe niebieskie gotowe miejsca.
- **Jeden żółty przycisk na ekranie.** Wyjątek: „Przejazd” i „Wydatek” w pobycie są równorzędne, ta sama szerokość, kolor i waga, każdy z ikoną.

## Ekrany
**Start.** „Paliwo”, ikona auta, dystrybutora (mapa) i danych. Tablice na dwóch szarych słupkach: nazwa, tarcze, z prawej kwota i „dostajesz”/„oddajesz”; rozliczone na końcu, niższe. Żadnego stanu zapisu: tylko czerwona kropka przy danych, gdy trzeba coś zrobić z kodem lub logowaniem. Na dole skromny pasek Mountained, gdy konto nie jest połączone, i żółty „Nowy wyjazd”. Gdy jest pobyt, na dole są „Przejazd” i „Wydatek” dla ostatnio używanego (okno mówi „Dodajesz do” i pozwala zmienić), a „Nowy wyjazd” to biała tablica na końcu listy. Uruchomienie bez adresu otwiera pobyt używany w ostatnich 7 dniach. Pusto: jedna duża tablica „Dokąd jedziesz?”.

**Auto.** Asfalt z autem z góry na miejscu parkingowym: jedno zdanie o stanie, otwarte części czerwone i odchylone, kłódka, pod spodem zasięg i licznik. Pola, których auto nie podaje, nie ma. Potem kilometry do przypisania, „Znajdź auto”, a zwinięte: poprawka licznika i surowe dane.

**Jazdy.** Najpierw jedna podpowiedź na asfalcie: cel ze znakiem zapytania, jednym zdaniem jak pewna, kształt drogi (żółta ta jazda, szara zwykła) i pod spodem fakty: zakręty, miejsce, czas, spalanie, kto obok. „Tak, dodaj” wypełnia okno przejazdu, nic nie zapisuje się samo. Niżej inne rozpoznane, zwykle pomijane i reszta z polami do zaznaczenia. Gdy jest podpowiedź, dolny przycisk nie jest żółty.

**Wszystkie jazdy.** Rok na asfalcie, cele, potem każda jazda dzień po dniu z małym kształtem; dotknięcie otwiera jedną jazdę z dużym kształtem, faktami i polem „To było tu”.

**Trasa z mapy.** Jedno pole na cel albo link. Wynik: trasa szara, najbliższa jazda żółta na niej, niżej jazdy od najbardziej podobnej z procentem wspólnej drogi; dotknięcie zaznacza i pokazuje ją na rysunku.

**Gdzie stoi auto.** Biała tablica na górze startu: cel albo adres i godzina danych; cała prowadzi do auta pieszo w Google Maps.

**Wyjazd.** Tablica na pełną szerokość aż pod pasek stanu: wstecz, wyślij, edytuj, nazwa, tarcze, kwota 56 px (mniejsza, gdy długa). Pod nią przelewy z „Oddane”, między innymi osobami osobno (tarcza, strzałka, tarcza); „Bilans osób” i oddane zwinięte. Potem „Wydatki” z sumą i droga: znak, nazwa, kto zapłacił i na kogo pełnymi słowami, kwota.

**Pobyt.** Pod nazwą przewijany pasek miesięcy z saldem przy każdym: wybrany biały, rozliczony przekreślony na czerwono (stuknięcie w wybrany: okno wszystkich miesięcy), niżej „6 przejazdów, 312 km”. Domyślnie bieżący miesiąc, po zapisie wpisu przeskakuje na jego miesiąc. Długi z innych miesięcy pod przelewami („Zaległe”). Pod drogą zwijany, domyślnie otwarty panel „Razem z każdym”. „Rozlicz [miesiąc]” zapisuje wszystkie spłaty naraz. „Paliwo” to słupek na miesiąc, „Podsumowanie” to tablica do wysłania. Wpis przesunięty w lewo odsłania „Zmień” i „Usuń”.

**Krótki wyjazd w pobycie.** Jak Wyjazd, ale kwota to koszt całości, pod nią „W ramach: …”, udział każdego (bez „Oddane”, oddaje się w miesiącu pobytu) i zwinięte „Inne wpisy z tych dni” do dołożenia. W pobycie lista „Krótkie wyjazdy”, przy wpisie niebieska nazwa. Na starcie biała tablica, gdy trwa. Nowy krótki wyjazd pyta „Czy to część dłuższego wyjazdu?”, bez domyślnej odpowiedzi.

**Wydatek.** Wyświetlacz: asfalt, wielka biała kwota, waluta z prawej. Nowy wydatek zaczyna się od dużych znaków; potem kwota, znaki w jednym rzędzie i nazwa; przy paliwie „Policz z trasy” z „Tam i z powrotem”. „Kto zapłacił” i „Na kogo” jako duże tarcze. Data jako przycisk, kurs tylko dla obcej waluty. Dół przyklejony.

**Przejazd.** Trzy stuknięcia na parkingu: cel, osoby, „Dodaj”. „Z:” domyślnie „Tu, gdzie jestem”, bez zgody stały start; „Zmień” rozwija gotowe starty i szukanie, „Ustaw jako stały” zapisuje. „Dokąd”: najpierw własne trasy, potem gotowe cele w jednym przewijanym rzędzie, podpowiedzi od 3 znaków. Kilometry i cena wpisują się same, bez skakania układu, i **nigdy nie nadpisują tego, co wpisano ręcznie** ani zapisanego przejazdu. Spalanie wpisuje się samo tylko z „Moje auto”; bez niego okno pyta „Ile paliło auto?”, a poprzednie wartości są do dotknięcia. Cena jako mały pylon z podpisem, skąd i z kiedy, i jednym porównaniem („Liechtenstein 1,78 CHF…: drożej o…”). Płaci domyślnie „Ty”, zwinięte. Na górze „Powtórz” (trzy ostatnie trasy po dzisiejszej cenie), pod kwotą rachunek w wierszach. Wpis o tej samej kwocie, walucie i dniu pyta, czy to nie ten sam.

**Do dokończenia.** Gdy w przejeździe czegoś brakuje, przy błędzie pojawia się „Dokończę później”. Szkic to biała tablica na starcie („Dokończ: Laax, 43 km”, pod spodem czego brakuje) i rząd „Do dokończenia, nie wliczone” w wyjeździe. „Rozlicz [miesiąc]” pyta o niego raz.

**Wybór osób.** W pobycie od ostatnio jeżdżących, pierwsze 8, reszta pod „Pokaż wszystkich”; nad nimi do 3 ostatnich składów. „+ Osoba” w tym samym oknie; osoba trafia do wyjazdu dopiero z zapisanym wpisem.

**Osoba.** Kwota, udziały, zapłacone, oddane; „Wyślij” i „Oddane”. Tylko dane tego wyjazdu. W pobycie rozbicie na miesiące i „Oddane za wszystko”.

**Wyślij.** Pod tytułem podgląd paragonu, pod nim wybór: wszyscy albo osoba, język PL EN DE, „Wyślij obraz” i „Wyślij tekst”. Ostatnia linia paragonu drobnym drukiem „mountained.pl”.

**Ustawienia.** Kod do bazy ze stanem zapisu i starszymi wersjami, Mountained, kopia do pliku, na dole język. Mountained i klucze cen są zwinięte, w nagłówku ich stan.

**Oddane.** Kwota; gdy płacisz komuś, telefon tej osoby i „Kopiuj” przy numerze, kwocie i tytule.

**Mountained.** Połączony wyjazd ma znak gór z podpisem. Nazwa, waluta i osoby tylko do odczytu; „Odłącz” zostawia wyjazd tutaj, „Usuń” usuwa tylko stąd i tak jest napisane. Cudzy wydatek otwiera się do podglądu.

## Mapa paliw
Pełny ekran, stonowane tło OpenFreeMap, na dole arkusz do przeciągania. „Lista” prowadzi do zwykłej listy cen.
- **Stacja z ceną ma zawsze pierwszeństwo.** Na mapie pylony (najtańsza żółta), reszta to kropki. Średnia kraju nigdy nie udaje ceny stacji; własna cena jest odróżniona i ma datę, stara cena też.
- **W okolicy:** pyta po zatrzymaniu mapy, lista od najtańszej, niżej średnie krajów.
- **W trasie:** niebieska tablica skąd i dokąd, drugi wiersz „Przez” zawsze jednowierszowy, do 5 punktów (na mapie małe niebieskie numery, przytrzymanie palca: „Jedź tędy”). Ranking „Najtaniej z objazdem”; ponad 150 km „Plan tankowania” jako droga z postojami i sumą. „Otwórz w Google Maps” prowadzi przez stacje z planu i punkty, najwyżej 3; pominięte są wypisane.
- **Wybór tankowania:** cały postój w planie otwiera „Gdzie tankujesz?” ze stacjami w pobliżu: z ceną na pylonie, bez ceny na białym panelu, dotknięcie wybiera, strzałka obok otwiera kartę. „Dodaj tankowanie” zaczyna od suwaka po trasie. Stacja wybrana ręcznie ma niebieski znak z ptaszkiem „Twój wybór”, taki sam na mapie, i jest wiążąca; różnica do planu automatycznego od 1 €.
- **Bez cen na żywo** (np. Czechy, Polska, Niemcy, Szwajcaria): „zwykle tanio”, „przeciętnie”, „zwykle drogo”. Zawsze słowem, kolor tylko pomaga; raz w sekcji „Ocena po marce i położeniu, nie aktualna cena”. Na trasie trzy grupy: lekki zjazd zwykle tanio (do 10 km), przy samej trasie, lekki zjazd (do 5 km), po 4 stacje równo po drodze, filtr tanich. Na mapie tanie to małe żółte znaki z marką (do 14), przeciętne szare kropki, drogie jaśniejsze. Tank ONO wyróżnione z nazwy.
- **Karta stacji:** cena albo ocena z powodem, objazd, „Nawiguj”, „Użyj ceny” (gdy z przejazdu), „Sprawdź cenę w Google Maps” i na końcu mały link „Wpisz cenę”. Nigdzie indziej nie zachęcamy do wpisywania.

## Gęstość
Tekst to 90% rozmiaru z telefonu, odstępy zwarte; przyciski nie mniejsze niż 44 px, pola co najmniej 16 px.

## Ruch
Tylko odpowiada na czynność: kwota przewija się jak licznik dystrybutora, skos „koniec” rysuje się raz po oddaniu ostatniego długu, tablica ze startu przechodzi w nagłówek (`startViewTransition`), okno wjeżdża od dołu i tak samo zjeżdża, nowy wpis rozsuwa drogę, przelewy wyjeżdżają po oddaniu ostatniego długu, tarcza się wciska. Nic nie rusza się samo przy otwarciu. `prefers-reduced-motion`: bez ruchu.

## Teksty
Krótko, zdania zwykłą literą, bez tłumaczenia oczywistości, bez wersalików w etykietach, bez „ · ”. Angielski brytyjski, niemiecki austriacki na „du”.

## Zabezpieczenia, które zostają
Kopia przed zamianą danych, „Cofnij”, brudnego okna nie zamyka stuknięcie obok, `esc()` na każdym obcym tekście, ręczny kurs nie jest nadpisywany (`fm`), plik kopii, starsze wersje z bazy.
