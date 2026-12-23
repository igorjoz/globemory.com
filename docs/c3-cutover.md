# Produkcyjne przejście Globemory na C+3

23 grudnia 2026 przełączono katalog 9 768 961 miejsc w 240 regionach na wyłączny zapis C+3. API nadal korzysta z tego samego indeksu i rankingu. Trzy nazwy w schemacie public wskazują teraz na widoki zgodności. Importy korzystają z procedur w schemacie c3_writer.

| Miara | Przed | Po |
|---|---:|---:|
| Rozmiar PostgreSQL | 14,54 GiB | 7,54 GiB |
| Wolne miejsce na VPS | 6,10 GiB | 12,01 GiB |

Trzy wycofane tabele z indeksami zajmowały 7 518 339 072 bajty. Zmniejszenie bazy wyniosło 48,2%. Po uwzględnieniu archiwum o rozmiarze 1,09 GiB na tym samym wolumenie przybyło 5,91 GiB wolnego miejsca. Przed zwolnieniem miejsca odczytano 5,00 GiB dostępnej przestrzeni. Końcowy zapas ponad 8 GiB wynosi około 4 GiB.

## Przebieg i wyniki

- Pełną kopię logiczną PostgreSQL w formacie pg_dump -Fc zapisano jako before-c3-only-20261223T184257Z.dump w prywatnym katalogu kopii na VPS. Zweryfikowano listę tabel, odczyt przez pg_restore do końca archiwum oraz SHA-256. Pierwszą próbę przerwano przed zmianami z powodu odczytu jeszcze zapisywanego pliku sumy. Po poprawce powtórzono kontrolę. Pełnej bazy nie odtworzono na osobnym dysku. Awaria wolumenu może uszkodzić zarówno bazę, jak i kopię.
- Przy blokadzie zapisów do katalogu porównano posortowane strumienie źródeł, nazw z aliasami i tokenów z obu reprezentacji. Następnie przeniesiono oryginały do c3_retired i utworzono widoki oraz procedury. Przed usunięciem oryginałów ponownie porównano każdy widok z sumą sprzed przełączenia. Wszystkie trzy sumy są zgodne z publikacją świata.
- Porównano pełne uporządkowane odpowiedzi dla 310 zapytań tekstowych i 245 punktów GPS przed zmianą, po przełączeniu i po usunięciu oryginałów. Wszystkie trzy próby dały tę samą sumę. Dla każdej z 240 nazw regionalnych oczekiwane miejsce było pierwsze. Rozpoznano 240 punktów regionalnych, w pozostałych pięciu przypadkach sprawdzono granice geograficzne. Brak osieroconych przystanków podróży.
- Mediany p95 po rozgrzewce dla pięciu klientów wyniosły 52,31 ms dla prefiksów, 74,99 ms dla literówek i 237,38 ms dla 100 punktów GPS. W trzech rundach po 100 zapytań dla każdej grupy nie było pustych odpowiedzi. W osobnym pomiarze 20 literówek u jednego klienta p95 pierwszego wyszukania wyniosło 2485,50 ms, a powtórzenia 39,83 ms. Pierwsze wyszukanie nadal przekracza cel 400 ms.

[Wyniki pomiarów](c3-cutover.json) · [Procedury i ograniczenia odtwarzania](../deploy/README.md#completed-production-cutover)

Po usunięciu oryginałów szybki powrót przez zmianę nazw schematów jest już niedostępny. Odtwarzanie starszych tabel na podstawie C+3 i przywracanie archiwum przećwiczono na mniejszej kopii. Przy odtwarzaniu należy zabezpieczyć późniejsze wpisy użytkowników i zaplanować miejsce na indeksy, WAL i pliki tymczasowe. Nie należy nadpisywać całej bieżącej bazy archiwum sprzed migracji.
