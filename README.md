# Paliwo

Prosta aplikacja do dzielenia kosztów wyjazdu. Dane są w telefonie (`localStorage`), więc działa bez zasięgu, a po wpisaniu kodu zapisują się też w Supabase (projekt Eventura, tabele `paliwo_*`) z historią wersji.

- pobyt rozliczany co miesiąc: szybkie przejazdy, stałe trasy, składy osób, zaległe miesiące
- wyjazdy z osobami, wydatki po równo, dla wybranych osób albo po kwotach
- paliwo z trasy: kilometry × spalanie × cena litra
- waluty z kursem EBC z dnia wydatku (frankfurter.dev), kurs można wpisać ręcznie
- kto komu ile oddaje, „Oddane” (też częściowo), wysłanie rozliczenia jako tekst
- kopia danych do pliku

## Pliki
`calc.js` liczenie (czyste funkcje) · `merge.js` scalanie telefonu z bazą · `cloud.js` zapis w bazie · `docs/supabase.sql` baza · `app.js` ekrany i okna · `ui.js` wspólne elementy · `znaki.js` znaki i ikony · `paragon.js` paragon do wysłania · `docs/WYGLAD.md` zasady wyglądu · `app.css` · `sw.js` praca offline: **po każdej zmianie podbij `V`**.

Testy: `npm test`, w przeglądarce `test/e2e/`. Publikacja: GitHub Pages z gałęzi `main`, katalog główny.
