# Paliwo

Prosta aplikacja do dzielenia kosztów wyjazdu. Bez konta i bez serwera: dane są tylko w telefonie (`localStorage`), działa bez zasięgu.

- wyjazdy z osobami, wydatki po równo, dla wybranych osób albo po kwotach
- paliwo z trasy: kilometry × spalanie × cena litra
- waluty z kursem EBC z dnia wydatku (frankfurter.dev), kurs można wpisać ręcznie
- kto komu ile oddaje, „Oddane” (też częściowo), wysłanie rozliczenia jako tekst
- kopia danych do pliku

## Pliki
`calc.js` liczenie (czyste funkcje) · `app.js` ekrany i okna · `app.css` · `sw.js` praca offline: **po każdej zmianie podbij `V`**.

Testy: `npm test`. Publikacja: GitHub Pages z gałęzi `main`, katalog główny.
