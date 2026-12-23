# Wyszukiwarka po publikacji świata, 23 grudnia 2026

Wersja API `c3-perf-20261223` obsługuje 9 768 961 miejsc. Nie dodano tabel ani indeksów. [Pomiary i rozmiary relacji](catalog-performance.json) oraz [pomiar odniesienia](world-release.json).

## Wyniki na produkcyjnym katalogu

Mediana p95 w ms z trzech rund, każda po 100 zapytań w grupie przy pięciu klientach po rozgrzewce. Pomiar obejmuje funkcje katalogu w kontenerze API z połączeniem do bazy. Nie obejmuje HTTP ani przeglądarki. Użyto tych samych 20 zapytań na grupę tekstową i tego samego zestawu GPS co wcześniej.

| Grupa | Przed | Po | Cel |
|---|---:|---:|---:|
| Prefiksy | 60 | 55 | 200 |
| Literówki | 2451 | 102 | 400 |
| 100 punktów GPS | 2118 | 244 | 2000 |

**Pierwsze wyszukanie literówki nadal może przekroczyć cel.** W osobnym procesie z pustą pamięcią aplikacji jeden klient wykonał po dwa wyszukania 20 literówek. Pierwsze wywołania miały p95 2641 ms, powtórki 36 ms. Próg 400 ms przekroczyły za pierwszym razem Cairoo, Buenos Airees i Montrealx. Pamięci PostgreSQL i systemu nie czyszczono. Częstość powtórek w rzeczywistym ruchu pozostaje nieznana.

## Przyczyny i zmiany

- W planie dla montrealx wybór 13 kandydatów przez GIN trwał 215 ms. Przy remisie na granicy pierwszej dwunastki dodatkowe przejście GiST odczytało 45 097 bloków i zajęło 2946 ms. Dla airees czasy wyniosły 53 i 2111 ms. Ominięcie remisu mogłoby zmienić skład wyników.
- API współdzieli do 256 obliczeń słownikowych na obiekt połączenia z pulą. Klucz zawiera znormalizowane słowa do korekty, migawkę PostgreSQL i identyfikator pliku indeksu. Odczyty działają w transakcji tylko do odczytu z powtarzalnym odczytem. Zmiana migawki, również przy zapisach poza katalogiem, ogranicza ponowne użycie. Restart usuwa pamięć. Ranking, język i preferencja kraju są obliczane dla każdego żądania.
- Zapytanie GPS szacowało 668 912 lokalnych trafień przy 23 750 rzeczywistych i uruchamiało JIT dla 58 funkcji. W dwóch osobnych planach czas wykonania wyniósł 1292 ms z JIT i 130 ms bez niego. Wyłączenie JIT dotyczy tylko transakcji GPS w C+3. Nie zmieniono promieni, odległości ani kolejności.
- Test przed wdrożeniem porównał pełne odpowiedzi starego i nowego C+3 dla 35 zapytań, w tym powtórek, oraz 500 punktów GPS. Nie znaleziono różnic. W globalnym porównaniu z wersją rezerwową wszystkie 240 nazw dało prawidłowy pierwszy wynik i wszystkie 240 punktów rozpoznano. Nie zmieniły się również odpowiedzi dla pięciu punktów granicznych. Dla prefiksów i literówek oczekiwany wynik mieścił się w pierwszej dwunastce odpowiednio w 13 i 15 przypadkach na 20, tak samo jak przed zmianą. Dla aliasów sprawdzono brak pustych odpowiedzi i zgodność między wersjami.

## Audyt dysku

Baza zajmuje 14,54 GiB. Po pomiarach pozostało 9,37 GiB wolnego miejsca przy rezerwie 8 GiB. Wartości poniżej obejmują indeksy.

| Zasób | GiB | Zastosowanie |
|---|---:|---|
| public.place_names | 3,26 | Pełne nazwy i aliasy |
| public.place_tokens | 2,82 | Powiązania pojedynczych tokenów |
| public.place_sources | 0,92 | Źródła i identyfikatory |
| catalog_c3 | 3,91 | Zwarte odpowiedniki powyższych danych |
| Schematy previous_* | 0,22 | Cofanie publikacji regionów |

**7,00 GiB to górna granica oszczędności brutto** z wycofania trzech tabel publicznych. Samych indeksów w tych tabelach jest 4,00 GiB, wliczonych już w tę kwotę. Pozostałyby współdzielone places i place_words oraz C+3. Kontrola po publikacji potwierdziła zgodność sum posortowanych nazw z aliasami, tokenów i źródeł. Nie potwierdza to jeszcze bezpieczeństwa przyszłych zapisów.

Najpierw na oddzielnej kopii należy przestawić zapis, walidację, importy i procedury cofania na C+3, odtworzyć pełne tabele z widoków i porównać obie strony łącznie z powtórzeniami. Sprawdzić wyjątki GeoNames, stabilność ID, usuwanie i ponowne dodawanie regionów, przystanki oraz rolę API. Wymaga to również testu odtworzenia kopii i pomiaru szczytu użycia dysku. Przy obecnym zapasie na VPS nie ma miejsca na drugą pełną bazę. Nie usunięto żadnej tabeli, indeksu ani kopii.
