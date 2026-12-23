# Globemory • optymalizacja katalogu miejsc

Dalsze pomiary, aktualny budżet dysku i rekomendację przedstawia [raport C+](catalog-plus.md).

Badanie z 21 grudnia 2026 obejmuje 464 639 miejsc. W Polsce, Czechach i na Słowacji katalog zawiera pełniejsze dane regionalne. Dla pozostałych krajów przeważają miejscowości z wcześniejszego importu. [Skrypty pomiarowe](../scripts/catalog-lab/README.md) działają na lokalnej bazie deweloperskiej. Produkcja dostarczyła wyłącznie statystyki i sumy kontrolne.

## Miejsce na dysku

| Wariant | Katalog z indeksami | Same indeksy | Oszczędność wobec świeżej bazy |
|---|---:|---:|---:|
| Produkcja w dniu pomiaru | 716,4 MiB | 434,2 MiB | — |
| Świeża baza referencyjna | 632,1 MiB | 345,3 MiB | — |
| A · uproszczone indeksy | 554,7 MiB | 267,9 MiB | 12,2% |
| B · słownik słów i pary liczb | 547,0 MiB | 270,4 MiB | 13,5% |
| C · słownik z listami identyfikatorów | 512,5 MiB | 244,7 MiB | 18,9% |
| D · C ze zwartym zapisem metadanych | 479,4 MiB | 235,6 MiB | 24,2% |

Świeża baza ma ten sam zestaw indeksów wyszukiwania co aplikacja. Odtworzenie tabel w ustalonej kolejności i budowa indeksów po załadowaniu danych wyjaśniają różnicę 84,3 MiB względem działającego katalogu. Zysk po ponownych aktualizacjach może być mniejszy. Próba dotyczy warstwy katalogu, bez prywatnych danych i pełnej obsługi ograniczeń referencyjnych aplikacji.

A usuwa osobny indeks prefiksów nazw. Wyszukiwanie po początku słowa wykorzystuje klucz złożony ze słowa w porządku C i identyfikatora miejsca. Plany EXPLAIN potwierdziły użycie tego klucza. B zyskuje tylko 7,6 MiB względem A. Spośród 908 632 słów aż 749 480 występuje tylko raz, więc dodatkowy słownik pochłania większość oszczędności.

C grupuje powiązania w uporządkowane bloki do 1 024 identyfikatorów. D dodaje cztery zmiany. Odtworzenie oczywistych przypisań GeoNames z dodatnich identyfikatorów oszczędza 22,2 MiB. Numeryczny zapis OSM daje kolejne 2,5 MiB, wspólny słownik kontekstu 4,7 MiB, a NULL zamiast pustej listy aliasów 4,0 MiB. D nadal zwraca pustą listę tam, gdzie oczekuje jej aplikacja. Pomiary poszczególnych tabel obejmują ich indeksy.

## Prognoza globalna

Poniższe wartości w GiB wynikają z liniowego przeliczenia zmierzonej liczby bajtów na miejsce. Zmiana liczby języków, gęstości nazw, powtórzeń słów i wielkości partii zmieni wynik. Scenariusze liczebności są założeniami do budżetowania.

| Wariant | 10 mln | 15 mln | 20 mln |
|---|---:|---:|---:|
| Referencja | 13,28 | 19,93 | 26,57 |
| A | 11,66 | 17,49 | 23,32 |
| B | 11,50 | 17,25 | 22,99 |
| C | 10,77 | 16,16 | 21,54 |
| D | 10,08 | 15,11 | 20,15 |

Na początku dostępne było 17,45 GiB. Po odjęciu rezerwy 8 GiB i doliczeniu zajmowanych już 0,70 GiB katalogu zostaje około 10,15 GiB na docelowy katalog, jeśli stara wersja zostanie zwolniona. Najmniejszy scenariusz D pozostawia zaledwie około 0,07 GiB na pozostałe operacje. Przy 15 mln miejsc D potrzebowałby około 5 GiB więcej na same dane z indeksami. Nie ma podstaw, aby zakładać bezpieczną obsługę całego świata na tym dysku.

Rozbicie prognozy w GiB. W każdej kolumnie pierwsza liczba obejmuje dane tabel, druga indeksy. Zaokrąglenia mogą dać różnicę 0,01 GiB.

| Wariant | 10 mln | 15 mln | 20 mln |
|---|---:|---:|---:|
| Referencja | 6,03 + 7,26 | 9,04 + 10,89 | 12,06 + 14,51 |
| A | 6,03 + 5,63 | 9,04 + 8,44 | 12,06 + 11,26 |
| B | 5,81 + 5,68 | 8,72 + 8,53 | 11,63 + 11,37 |
| C | 5,63 + 5,14 | 8,44 + 7,71 | 11,26 + 10,28 |
| D | 5,13 + 4,95 | 7,69 + 7,43 | 10,25 + 9,90 |

Dla każdego scenariusza planować osobno 1 GiB na pobierany wyciąg, 3 GiB na operacje robocze z PostgreSQL i poprzednią partię oraz 8 GiB rezerwy. Są to założenia z roadmapy, które wymagają weryfikacji na dużych krajach. Pełną kopię bezpieczeństwa przechowywać poza VPS. Bez zakładania kompresji na jedną kopię katalogu przeznaczyć tam drugi taki sam budżet jak w pierwszej tabeli prognoz. Kopia na VPS wymaga doliczenia tej samej kwoty lokalnie. Dane podróży i zdjęcia wymagają oddzielnego budżetu.

Przy 15 mln miejsc i wariancie C potrzeba 28,16 GiB na katalog, operacje i rezerwę. Obecnie do wykorzystania na te trzy cele jest około 18,15 GiB wraz z miejscem obecnego katalogu. Brakuje około 10 GiB przed uwzględnieniem dalszego wzrostu zdjęć, plików pośrednich i wolnego miejsca wewnątrz tabel po aktualizacjach. Rozmiary z pierwszej budowy traktować jako punkt wyjścia.

## Szybkość

Mediana z trzech p95 w milisekundach, 100 pomiarów w serii, pięciu równoczesnych klientów. Pomiary dotyczą zapytania aplikacji na lokalnej bazie, bez ruchu HTTP. Serie wykonywano kolejno, rotując kolejność wariantów. Łącznie 4 500 mierzonych wywołań.

| Wariant | Prefiks | Zamiana sąsiednich liter | 100 punktów GPS | Ocena szybkości |
|---|---:|---:|---:|---|
| Referencja | 25,1 | 407,8 | 801,4 | Literówki powyżej 400 ms |
| A | 30,4 | 429,7 | 735,1 | Prefiksy wolniejsze o 21%, literówki powyżej limitu |
| B | 32,8 | 357,1 | 685,7 | Prefiksy wolniejsze o 31% |
| C | 24,3 | 32,1 | 694,1 | Wszystkie trzy progi spełnione |
| D | 32,7 | 32,5 | 804,1 | Prefiksy wolniejsze o 30% |

Progi bezwzględne wynoszą odpowiednio 200, 400 i 2 000 ms. Obowiązuje również limit 10% spowolnienia wobec referencji. Dla prefiksów granica wyniosła 27,6 ms. Rozrzut p95 samej referencji od 21,8 do 35,0 ms sugeruje powtórzenie pomiarów przed wdrożeniem.

Grupa literówek zawiera pięć różnych przestawień sąsiednich liter. Dla innego rodzaju pomyłki, np. „Lazienkz”, wyszukiwarka korzysta z podobieństwa trigramów. Jednorazowe EXPLAIN ANALYZE drugiej próby dla C zajęło około 481 ms przy współbieżnym obciążeniu. Wynik 32,1 ms nie obejmuje tego scenariusza. Przed publikacją należy osobno zweryfikować p95 dla zamiany, usunięcia i dodania litery. GPS mierzono dla trasy mieszanej z punktami miejskimi, górskimi i pustym obszarem, więc wyników nie należy porównywać wprost z wcześniejszą serią warszawską.

## Trafność i zgodność

Sumy kontrolne każdej z pięciu tabel lokalnych i produkcyjnych były zgodne. Wszystkie cztery warianty zachowały identyczne odpowiedzi dla 1 049 zapytań tekstowych oraz zestawu 10 punktów GPS względem referencji ze stałym rozstrzyganiem remisów. Porównanie obejmuje kolejność, identyfikatory, aliasy, pozycje i puste odpowiedzi. Każdy wariant przeszedł także osobny test Wenezueli z czterema zapytaniami i GPS w Caracas.

Na świeżo zbudowanej bazie oryginalny kod i ustabilizowana referencja dały cztery różne listy. Dotyczyło to „Canaima” i „Lazienkz” w dwóch konfiguracjach języka i kraju. Dla „Canaima” na ostatnie miejsce wśród 12 słów kandyduje 18 równie podobnych słów. Dla „Lazienkz” na cztery miejsca przypada osiem słów. Oryginalny LIMIT nie określa kolejności przy równym dystansie. Wybranie dodatkowego kryterium sortowania wpływa na dalsze wyniki. Osobny katalog Wenezueli zawiera park Canaima, a na głównej kopii przy tej nazwie włącza się korekta.

Kontrola oryginalnego zapytania aplikacji na lokalnych tabelach bez przebudowy potwierdziła 1 045 zgodnych odpowiedzi tekstowych z 1 049. Zmiana obejmuje również pierwszą pozycję. W tym przebiegu dla „Canaima” było to Zhengzhou w oryginale i Vientiane po stabilizacji, dla „Lazienkz” odpowiednio Łaziska Górne i Łazy. To słabe dopasowania w obu wersjach. Zmiana polityki korekt wymaga decyzji produktowej. Nie traktujemy zmiany kolejności jako zaakceptowanej poprawy.

## Aktualizacja regionalna i bezpieczeństwo

Wykorzystano przygotowany wcześniej plik Słowacji. Czasy dotyczą podmiany rekordów w PostgreSQL po załadowaniu pliku do osobnego schematu. Pomijają pobieranie, konwersję OSM i przygotowanie archiwum. W każdej próbie sprawdzono przerwanie transakcji po usunięciu miejsc, dwa zapisy 33 809 wpisów, zatwierdzone wycofanie do 873 wcześniejszych wpisów i ponowne przywrócenie 33 809. Test słowa „sv” sprawdził zachowanie powiązań poza Słowacją. Sprawdzono także dodanie i wycofanie nowego słowa.

| Wariant | Pierwszy zapis | Drugi zapis | Wycofanie | Przywrócenie | Rozmiar po dwóch zapisach |
|---|---:|---:|---:|---:|---:|
| Referencja | 9,8 s | 8,0 s | 3,3 s | 7,1 s | 697,7 MiB |
| A | 8,9 s | 6,2 s | 2,4 s | 6,7 s | 598,9 MiB |
| B | 8,5 s | 6,9 s | 3,4 s | 6,3 s | 588,3 MiB |
| C | 11,3 s | 9,3 s | 5,5 s | 8,5 s | 551,9 MiB |
| D | 9,7 s | 8,9 s | 4,8 s | 8,2 s | 515,2 MiB |

Pierwszą próbę zapisu referencji przerwano po wykryciu kosztownych odczytów GiST dla pojedynczych słów. W wersjach referencyjnej i A przed czyszczeniem słownika dodano analizę tabeli tymczasowej oraz wyłączono zagnieżdżone pętle na czas ostatniej operacji transakcji. Tabela pokazuje zakończone przebiegi. Po aktualizacjach sprawdzono pełną logiczną zawartość wszystkich pięciu tabel. Żadna wersja nie utraciła danych ani identyfikatorów. Lokalna tabela przystanków była pusta. Zgodność powiązań oceniono przez kompletność identyfikatorów. Nie testowano edycji prywatnych podróży.

## Zasoby

| Wariant | Budowa | CPU podczas budowy | Szczyt pamięci anon | Przyrost zajętości dysku | WAL budowy | Pliki tymczasowe budowy |
|---|---:|---:|---:|---:|---:|---:|
| Referencja | 36,4 s | 44,1 s | 112 MiB | 632 MiB | 718 MiB | 330 MiB |
| A | 32,0 s | 38,3 s | 40 MiB | 555 MiB | 649 MiB | 241 MiB |
| B | 36,2 s | 74,6 s | 133 MiB | 548 MiB | 688 MiB | 303 MiB |
| C | 40,7 s | 95,6 s | 291 MiB | 513 MiB | 619 MiB | 192 MiB |
| D | 84,2 s | 291,6 s | 881 MiB | 852 MiB | 1 050 MiB | 379 MiB |

Część budów nakładała się na testy poprawności innych kopii. CPU i RAM obejmują cały kontener deweloperski, a RAM tylko pamięć anonimową. Odczyty co trzy sekundy nie gwarantują wykrycia krótkich skoków. D obejmuje przygotowanie tabel pomocniczych do niezależnego pomiaru oszczędności metadanych. Najniższy zaobserwowany zapas dysku wyniósł 14,2 GiB. Po usunięciu 12 schematów testowych pozostało 17,43 GiB wolnego miejsca. Dane surowe do porównania, w tym czasy kolejnych rund, WAL i pliki tymczasowe dla aktualizacji, zawiera [zestawienie JSON](catalog-optimization.json).

## Decyzja

Żaden wariant nie spełnia łącznie wymagań zgodności i wydajności. Najlepszym kandydatem do dalszej próby jest **C**. Jedyny spełnił oba kryteria szybkości w każdej z trzech badanych kategorii na podstawie mediany p95. D oszczędza dodatkowe 33,1 MiB, ale przekracza dozwolone spowolnienie prefiksów. Wariant B daje tylko 1,4% oszczędności wobec prostszego A.

Przy utrzymaniu wymagania pełnej zgodności pozostawić obecną wersję. W kolejnej próbie C warto zachować istniejący mechanizm doboru słów dla korekt, odizolować zmianę struktury powiązań od zmiany remisów i powtórzyć test na oryginalnym indeksie. Przed zmianą reguł rankingowych rozstrzygnąć, czy przy słabych korektach aplikacja ma pokazywać brak pewnego wyniku. Nie podjęto decyzji o zakupie dysku ani wdrożeniu.
