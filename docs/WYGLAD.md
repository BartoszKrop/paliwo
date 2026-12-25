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
