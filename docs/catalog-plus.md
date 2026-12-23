# Globemory • eksperymenty C+ z 21 grudnia 2026

**Rekomenduję C+3 jako wariant docelowy.** Tylko on przeszedł wszystkie ustalone testy zgodności i czasu. Przed przełączeniem potrzebna jest próba migracji na kopii zachowującej fizyczny indeks produkcyjny. [Wyniki rund i operacji w JSON](catalog-plus.json) oraz [instrukcja odtworzenia](../scripts/catalog-lab/README.md) uzupełniają raport.

Po decyzji o wdrożeniu należy przygotować równoległe tabele, uruchomić porównanie odpowiedzi obu ścieżek przed i po aktualizacji kraju oraz sprawdzić wydajność na szerszym zestawie literówek z remisami. Warunkiem przełączenia jest zero różnic, zachowanie limitów p95 i rezerwy miejsca. Na czas przełączania wstrzymać importy i zachować możliwość powrotu do poprzedniego odczytu. W razie różnic lub regresji wrócić do starego odczytu przed wznowieniem importów.

## Zakres i kryteria

Porównanie obejmuje 464 639 miejsc na kopii deweloperskiej. Pełniejsze dane regionalne obejmują Polskę, Czechy i Słowację. [Poprzednie badanie A–D](catalog-optimization.md) zawiera dokładniejsze informacje o danych. W tym badaniu punktem odniesienia jest oryginalne zapytanie z istniejącym lokalnym indeksem GiST. Produkcja pozostała bez zmian.

Wszystkie trzy wersje przechowują uporządkowane bloki do 1 024 identyfikatorów miejsc, tekstowy kontekst i skrócone identyfikatory źródeł. Puste aliasy zajmują w tabeli wartość NULL, a widok odtwarza pustą listę. Warunkiem odtwarzania identyfikatorów GeoNames jest zachowanie powiązania każdego dodatniego ID z GeoNames.

- **C+1** (`plus`) wiąże blok z numerem słowa i rozstrzyga remisy leksykograficznie.
- **C+2** (`direct`) kluczuje bloki słowem i numerem bloku. Przy korekcie korzysta z istniejącego słownika i indeksu GiST.
- **C+3** (`fast`) dodaje do C+2 indeks GIN i upraszcza punktację pojedynczego słowa przy pierwszym wyszukiwaniu. GIN zawęża listę kandydatów, po czym zapytanie sprawdza podobieństwo co najmniej 0,35. Przy remisie słów na pozycjach 12 i 13 powtarza wybór przez GiST. Próg operatora `%` musi wynosić najwyżej 0,35. Plan dla „Lazienkz” potwierdził użycie obu indeksów.

## Jak mierzyliśmy

Pięciu klientów wykonało po rozgrzewce łącznie 100 zapytań na grupę w każdej z trzech rund, razem 4 800 pomiarów. Tabela pokazuje mediany z trzech p95 w ms. Wliczamy kod wyszukiwania i połączenie z lokalnym PostgreSQL. Pomijamy HTTP i wyświetlanie. Kolejność oryginału, C+1 i C+2 zmieniała się co rundę. C+3 badano później osobno. Obciążenie hosta i stan pamięci podręcznej mogły wpływać na różnice.

W każdej grupie wymagamy spełnienia limitu bezwzględnego i najwyżej 10% spowolnienia względem oryginału. Dla obu grup literówek obowiązuje 400 ms. Grupa mieszana łączy 85 przestawień sąsiednich liter z pięcioma powtórzeniami każdej z trzech pisowni „bialowiesxi”, „bialowieskki” i „bialowiski”. To próba wrażliwości na rodzaj błędu. Nie znamy częstości tych błędów u użytkowników. W szczególności wynik grupy mieszanej nie gwarantuje szybkości dla zapytań z remisem.

| Wariant | Prefiks | Przestawione litery | Mieszane literówki | 100 punktów GPS |
|---|---:|---:|---:|---:|
| Oryginał lokalny | 29,4 | 232,3 | 916,5 | 889,3 |
| C+1 | 29,7 | 51,3 | 475,8 | 909,1 |
| C+2 | 38,9 | 36,1 | 450,7 | 773,0 |
| **C+3** | **24,3** | **32,6** | **44,1** | **681,6** |
| Próg z uwzględnieniem 10% | 32,3 | 255,5 | 400 | 978,2 |

Tylko C+3 spełnił oba kryteria czasowe dla wszystkich grup. W trzech rundach mieszanych literówek uzyskał 38,1, 44,1 i 44,7 ms. C+2 dodatkowo spowolnił prefiksy o około 32%. Wyniki oryginału dla mieszanych literówek wahały się od 583,5 do 1 087,5 ms. Przy takiej zmienności nie należy przypisywać całej różnicy zmianom kodu.

## Zgodność i ryzyko migracji

Sprawdzamy pełną zawartość i kolejność odpowiedzi. Referencję odtworzono z wyników i różnic poprzedniego badania dla 1 049 przypadków w dwóch konfiguracjach języka i kraju. Dodatkowo wykonano dziewięć bezpośrednich porównań z lokalnym oryginałem, test 10 punktów GPS oraz osobną próbę na danych Wenezueli z czterema zapytaniami i GPS w Caracas.

W C+2 i C+3 zgadzały się wszystkie 1 049 odpowiedzi, dziewięć dodatkowych kontroli i GPS. Po przywróceniu Słowacji ponownie porównano 20 wyszukiwań i trasę ze 100 punktami GPS. C+2 i C+3 nie wykazały różnic. W C+1 zmieniło się pięć z 20 wyszukiwań. Trasa GPS zgadzała się w każdej wersji.

W podstawowej próbie C+1 zmienił cztery odpowiedzi dla „Canaima” i „Lazienkz”. Po przebudowie GiST w C+2 zmieniły się dwa z dziewięciu wyników kontrolnych. Dla „Canaima” pierwsze miejsce zmieniło się z Zhengzhou na Vientiane, a dla „Lazienkz” z Łazisk Górnych na Aprilię. Przypadek „Canaima” dotyczy katalogu bez pełnej partii Wenezueli. Po załadowaniu tej partii testy odnalazły właściwy park. Zachowanie zgodności odtwarza także słabe dopasowania.

Równość danych w tabelach nie gwarantuje tej samej kolejności przy remisie. Warianty C+2 i C+3 korzystały przy odczycie z zachowanego lokalnego GiST, a próby aktualizacji modyfikowały odrębny słownik w schemacie testowym. W C+3 również GIN działał na osobnej kopii. Przed przełączeniem trzeba sprawdzić oba indeksy na jednym słowniku, zachować dotychczasowy GiST i porównać wyniki z rzeczywistym indeksem produkcyjnym także po imporcie. Kolejność może zmienić się również przy limicie 200 miejsc na słowo, ponieważ oryginalne zapytanie nie wskazuje tam kolejności.

## Rozmiar i aktualizacje

| Wariant | Świeża kopia | Szacunek przy wyszukiwaniu | Kopia po dwóch aktualizacjach | Budowa | Import SK | Powtórzenie | Wycofanie | Przywrócenie |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| C+1 | 484,1 MiB | 484,1 MiB | 525,8 MiB | 37,3 s | 16,7 s | 11,8 s | 6,4 s | 13,1 s |
| C+2 | 473,1 MiB | 485,3 MiB | 512,4 MiB | 38,2 s | 8,8 s | 8,5 s | 4,0 s | 7,2 s |
| C+3 | 503,8 MiB | 516,1 MiB | 543,1 MiB | 54,2 s | 6,7 s | 6,5 s | 3,8 s | 6,9 s |

Rozmiary obejmują tabele i indeksy. Przy wyszukiwaniu w C+2 i C+3 liczymy jeden zachowany słownik zamiast świeżo zbudowanego. GIN dodaje 30,8 MiB. Oszczędność C+3 względem świeżej referencji 632,1 MiB wynosi około 116 MiB (18,3%). Względem wcześniejszego pomiaru produkcji 716,4 MiB różnica wynosi około 200 MiB, ale część wynika z samej przebudowy tabel. Wzrost świeżej kopii C+3 po dwóch zapisach wyniósł 7,8%. Nie można zakładać, że taka zmiana powtarza się po każdej partii.

Wszystkie warianty przeszły porównanie pięciu tabel logicznych przed próbą i po niej, ponowny zapis Słowacji, wycofanie do 873 miejsc, przywrócenie 33 809 miejsc i test przerwanej transakcji. Część budowy C+3 pokrywała się z próbami zapisu pozostałych wersji. Czasy operacji są orientacyjne.

## Pojemność VPS

Przed próbą było wolne 34,05 GiB. Najniższy pomiar podczas testów wyniósł 31,97 GiB. Po usunięciu ośmiu schematów testowych pozostało 33,82 GiB. Sumy kontrolne pięciu tabel źródłowych nie zmieniły się. Po odłożeniu 8 GiB rezerwy, 1 GiB na plik regionalny i 3 GiB na operacje zostaje około 21,82 GiB na nowy katalog obok obecnego. Zakładamy kopie zapasowe poza VPS. Dla większych regionów trzeba ponownie sprawdzić rozmiary pliku i miejsca roboczego.

| Liczba miejsc | C+1 | C+2 | C+3 |
|---|---:|---:|---:|
| 10 mln | 10,18 GiB | 10,20 GiB | 10,85 GiB |
| 15 mln | 15,26 GiB | 15,30 GiB | 16,27 GiB |
| 20 mln | 20,35 GiB | 20,40 GiB | 21,69 GiB |

To scenariusze liniowe z kosztu na miejsce. Nie znamy końcowej liczby miejsc na świecie ani rozkładu aliasów i długości nazw. Przy 20 mln miejsc C+3 zostawiłby tylko 0,13 GiB ponad zakładany budżet rezerw. Wzrost o 7,8% oznaczałby około 23,38 GiB i przekroczenie tego budżetu. Przy 15 mln taki sam scenariusz daje około 17,54 GiB. Na razie można odłożyć zakup dysku. Przed każdą większą partią warto przeliczyć prognozę na podstawie faktycznego przyrostu i wstrzymać import, jeśli podczas operacji grozi naruszenie 8 GiB rezerwy.
