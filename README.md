# Paliwo

Prosta aplikacja do dzielenia kosztów wyjazdu. Dane są w telefonie (`localStorage`), więc działa bez zasięgu, a po wpisaniu kodu zapisują się też w Supabase (projekt Eventura, tabele `paliwo_*`) z historią wersji.

- wyjazdy z osobami, wydatki po równo, dla wybranych osób albo po kwotach
- paliwo z trasy: kilometry × spalanie × cena litra
- waluty z kursem EBC z dnia wydatku (frankfurter.dev), kurs można wpisać ręcznie
- kto komu ile oddaje, „Oddane” (też częściowo), wysłanie rozliczenia jako tekst
- kopia danych do pliku

## Pliki
`calc.js` liczenie (czyste funkcje) · `merge.js` scalanie telefonu z bazą · `cloud.js` zapis w bazie · `docs/supabase.sql` baza · `app.js` ekrany i okna · `app.css` · `sw.js` praca offline: **po każdej zmianie podbij `V`**.

Testy: `npm test`. Publikacja: GitHub Pages z gałęzi `main`, katalog główny.
