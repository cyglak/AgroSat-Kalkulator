Rola: Jesteś ekspertem Full-Stack z głęboką wiedzą o Google Earth Engine (Python API), systemach GIS (Leaflet.js) oraz budowaniu aplikacji SaaS dla rolnictwa precyzyjnego.

Kontekst i Zadanie: Przekazuję Ci moje gotowe pliki front-endowe kalkulatora rolniczego (index.html, style.css, app.js). Chcę przekształcić to w aplikację SaaS typu Client-Server. Moim celem jest dodanie interaktywnej mapy, która zaciąga dane satelitarne z Google Earth Engine, pozwala rolnikowi zlokalizować strefę stresu roślin, obrysować ją poligonem i automatycznie zasilić kalkulator pobranymi wartościami wskaźników.

Wymagania dla Back-endu (FastAPI + GEE Python API):

Stwórz serwer w pliku main.py. Zainicjalizuj połączenie z GEE za pomocą Service Account (ee.Initialize()).

Stwórz endpoint GET /api/layers. Ma on znaleźć najświeższe, maksymalnie wolne od chmur zdjęcie Sentinel-2 (z ostatnich 30 dni) dla sztywnego obszaru (Środa Wielkopolska, współrzędne: 17.279, 52.228, bufor 10 km).

Dla tego zdjęcia oblicz wskaźniki: NDVI, NDMI, EVI oraz NDRE (B8 - B5)/(B8 + B5). Zwróć JSON zawierający tile_fetcher.url_format (Tile URLs) dla tych 4 warstw, używając getMapId() z odpowiednimi paletami kolorów.

Stwórz endpoint POST /api/stats, który przyjmuje z front-endu obiekt GeoJSON (wielokąt subAOI narysowany przez użytkownika). Użyj reduceRegion z reduktorem ee.Reducer.mean(), aby policzyć i zwrócić jako JSON średnie wartości NDVI i NDRE tylko dla tego obrysowanego obszaru, bazując na tym samym, najświeższym zdjęciu.

Wymagania dla Front-endu (Modyfikacja dostarczonych plików HTML/JS):

W index.html zintegruj biblioteki Leaflet.js oraz Leaflet.draw. Stwórz kontener na mapę, tak aby dobrze komponował się z moim obecnym designem (obok panelu kalkulatora).

W app.js po załadowaniu strony odpytaj /api/layers i załaduj zwrócone warstwy GEE na mapę Leaflet (domyślnie włącz NDVI).

Dodaj natywny kontroler warstw (L.control.layers), aby użytkownik mógł przełączać podgląd między NDVI, NDRE, EVI i NDMI.

Zbuduj suwak przezroczystości (Opacity Slider) w interfejsie mapy, sterujący aktywną warstwą GEE, aby użytkownik mógł widzieć mapę satelitarną pod spodem.

Uruchom narzędzie rysowania poligonów. Scenariusz użycia: Użytkownik widzi słabszy obszar na mapie NDVI, rysuje tam poligon.

Po zakończeniu rysowania, wyślij współrzędne GeoJSON do /api/stats. Pokaż loader/informację o przeliczaniu.

Gdy backend zwróci wynik, wstrzyknij wartości automatycznie w moje pola HTML o identyfikatorach ndvi-input oraz ndre-input. Pola te mają być domyślnie zablokowane dla edycji ręcznej (readonly), z opcją ich odblokowania (np. mały checkbox obok).

Po wstrzyknięciu danych wywołaj moją główną funkcję kalkulatora (upewnij się, że nie popsujesz logiki mojego algorytmu nawozowego).

Zasady pisania kodu:

Backend ma być asynchroniczny, a kod w Pythonie odporny na błędy (np. brak bezchmurnych zdjęć). Pamiętaj o CORS w FastAPI.

Front-end ma zachować swój obecny styl (używaj moich zmiennych z style.css).

Zwróć jako wynik kompletny main.py oraz uaktualnione wersje app.js i index.html. Wskaż wyraźnie miejsca, w których dodałeś swój kod.