# C+3 — importy i procedury awaryjne, 23 grudnia 2026

**Stan produkcji.** Nadal działa podwójny zapis. VPS ma jeden dysk i około 6,08 GiB dostępnej przestrzeni przy rezerwie 8 GiB. Strumień pełnego pg_dump -Fc z bazy globemory miał 1 171 604 751 bajtów. pg_restore odczytał go do końca i wygenerował SQL do /dev/null. Nie zachowano archiwum i nie odtworzono pełnej bazy. Wynik wcześniejszego [porównania wszystkich 9 768 961 miejsc](c3-only-rehearsal.md) dotyczy zgodności istniejących danych w odczycie.

## Co sprawdzono

Próba w oddzielnym PostgreSQL 17 z pamięcią tmpfs użyła tych samych plików publikacyjnych dla wariantu referencyjnego i C+3. Rozpoznanie trybu zależy od tego, czy public.place_tokens jest tabelą, czy widokiem. Filtr paczek zachowuje indeksy i klucze w tabelach wejściowych. Procedury zapisu z scripts/c3-writer.sql instalowano wyłącznie w kopii. Nie zmieniono produkcyjnego schematu ani danych.

- W bazie początkowej było 78 799 miejsc. Po scaleniu i cofnięciu uzupełnień Pacyfiku oraz obu Ameryk potwierdzono identyczny stan początkowy. Po pięciu ostatnich uzupełnieniach i dodaniu Wysp Heard i McDonalda było 84 683 miejsc oraz 145 wyjątków źródłowych.
- Przeprowadzono odświeżenie i wycofanie Nigerii, największego regionu próbki. Osobno sprawdzono zmienioną nazwę, alias, wieloblokowy token, błąd przed zatwierdzeniem oraz blokadę usunięcia miejsca powiązanego z przystankiem.
- Wymiana globalna użyła dodatkowych 100 003 wierszy testowych wyłącznie na czas tej próby. Sprawdzono odrzucenie niezgodnego mapowania, dostęp roli API, odmowę cofnięcia przy aktywnym powiązaniu i przywrócenie poprzedniego katalogu po usunięciu testowej referencji.
- Odtworzono archiwa próbne sprzed zmiany oraz po przełączeniu. Odbudowano starsze tabele i wykonano import oraz cofnięcie dotychczasową ścieżką. W trzech porównaniach po 99 zapytań C+3, 15 rezerwowych i 100 punktów GPS nie stwierdzono różnic w odpowiedziach.

## Wydajność próbki

Mediana p95 w ms z trzech rund, po 100 zapytań w każdej grupie i pięciu klientów po rozgrzewce. W obu wariantach API odczytywało C+3. Porównanie sprawdza skutki zmiany zapisu. Globalny zestaw pytań nie ma pełnego pokrycia na próbce. W każdej rundzie po 5 prób prefiksów i 15 prób literówek miało pustą odpowiedź w obu wariantach.

| Pomiar | Podwójny zapis | Tylko C+3 |
|---|---:|---:|
| Prefiksy | 28,44 | 26,92 |
| Literówki | 28,92 | 30,37 |
| GPS po 100 punktów | 120,74 | 121,78 |

Szczyt zajętości klastra próbnego wyniósł 645 260 KiB, około 630 MiB w 593 odczytach. Obejmuje dwie bazy, WAL, pliki tymczasowe i syntetyczną wymianę globalną. Archiwa trzymane poza klastrem w pamięci procesu są wyłączone. Ani czasu odpowiedzi, ani szczytu zajętości tej próby nie należy przeliczać liniowo na cały świat.

## Warunek pełnej próby

Podłączyć prywatny, trwały wolumen z osobnym systemem plików. Zalecany zapas to 40 GiB. [Procedura](../scripts/catalog-lab/only/README.md) wykonuje pełną kopię PostgreSQL i próbę odtworzenia, migrację na kopii, porównanie pięciu relacji, pomiary przed i po, ponowne odtworzenie i odświeżenie największego kraju. Próbkowanie zużycia wolumenu odbywa się co sekundę. Sprawdzono składnię skryptu i odmowę pracy na dysku systemowym. Uruchomienie na docelowym wolumenie, pomiar szczytu pełnej migracji i decyzja o przełączeniu produkcji pozostają otwarte.

[Surowe wyniki i czasy](c3-writer-tests.json)
