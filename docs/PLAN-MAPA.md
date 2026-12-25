# Plan: mapa cen i tankowanie po drodze (jeszcze nie zrobione)

**Dane po krajach.** AT: stacje z ceną (E-Control, 10 najbliższych punktu, ceny tylko najtańszych). DE: stacje z ceną dopiero z własnym kluczem Tankerkönig. CZ, PL, SK, IT, CH, LI: średnia kraju z `ceny.json`, stacje bez cen z OpenStreetMap (Overpass).
**Mapa.** MapLibre (`lib/` z Mountained, ładowane dopiero po otwarciu mapy) i kafelki OpenFreeMap. Ceny jako małe pylony, najtańsza żółta, stacje bez ceny jako szare punkty. Po przesunięciu mapy dociąga stacje (opóźnienie, pamięć siatki, limit zapytań).
**Trasa.** Skąd (domyślnie `dom`), dokąd: linia z OSRM (`overview=simplified&geometries=geojson`), kraje na trasie z granic (Natural Earth, odchudzone), punkty co ok. 9 km w Austrii do pobrania stacji.
**Gdzie zatankować.** Opłacalność z objazdem: cena litrów + koszt dojazdu (OSRM `table`, jedno zapytanie). Długa trasa: pojemność baku, ile jest teraz, zapas; algorytm zachłanny „do najbliższego tańszego miejsca w zasięgu, inaczej do pełna”. Wynik: lista postojów „km 212, Czechy, ok. 35 l” i oszczędność wobec tankowania na starcie.
**Warstwa danych:** `droga.js` z testami; ekran: Opus na niskim trybie według `docs/WYGLAD.md`.
