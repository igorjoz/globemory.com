# C+3 w Globemory, 21 grudnia 2026

Na produkcji działa obraz `globemory-api:c3-20261221` oparty na dotychczasowym obrazie z wymienionym modułem katalogu. Zmienna `CATALOG_C3=1` wybiera nowy odczyt. Testy po przełączeniu objęły siedem krajów, literówkę i GPS. Wcześniej na produkcyjnym słowniku porównano pełne odpowiedzi 1 071 zapytań i 500 punktów GPS bez różnic. Tabela `public.place_words` zachowała GiST i otrzymała GIN. Próg podobieństwa pg_trgm musi być najwyżej 0,35.

## Pomiary 1 788 465 miejsc

Mediana z p95 w ms na kopii deweloperskiej na VPS. Pięciu klientów, każda runda po rozgrzewce obejmuje 100 żądań. Porównanie dotyczy kodu wyszukiwarki z bazą, bez HTTP. [Wyniki kolejnych rund](catalog-c3-rounds.json).

| Grupa | Poprzedni odczyt | C+3 | Limit |
|---|---:|---:|---:|
| Prefiksy | 27,9 | 21,6 | 200 |
| Przestawione litery | 2694,2 | 48,2 | 400 |
| Mieszane literówki | 3087,2 | 45,8 | 400 |
| 100 punktów GPS | 1121,8 | 837,9 | 2000 |

Dla tekstu porównano trzy pary rund. Dla GPS pierwsze dziewięć par z pierwotnym zapytaniem dało 833 i 975 ms. Po ograniczeniu kolumn i wstępnym filtrowaniu szerokości geograficznej porównano sześć nowych par. Wszystkie końcowe mediany spełniają również próg względny 110%. Obciążenie hosta zmieniało się, a próbka literówek obejmowała ograniczony zestaw słów. To nie jest prognoza p95 ruchu użytkowników.

## Utrzymanie

Przed pierwszym włączeniem zastosuj jako właściciel `psql -X -v ON_ERROR_STOP=1 -f scripts/install-c3.sql` na bazie z istniejącym katalogiem. Skrypt tworzy schemat tylko raz. Przygotuj kopię zapasową, zatrzymaj importy, sprawdź wolne miejsce i zachowaj 8 GiB rezerwy. Włącz flagę dopiero po porównaniu wyników. Do sprawdzenia użyj skryptów c3-runtime i c3-gps z scripts/catalog-lab oraz zestawu fixtures z poprzedniego badania. Do pomiarów służy bench.mjs z C3_TEST=1 i PLUS_LAB=1, wariant live z CATALOG_C3=0 oraz deployed z CATALOG_C3=1. Dla samego GPS ustaw C3_GPS_ONLY=1.

Na produkcji pięć poprzednich tabel zajmowało 2 013,6 MiB. Zestaw C+3 wraz ze wspólnymi tabelami zajmuje 1 315,6 MiB. Łącznie oba warianty zajmują 2 691,8 MiB. Zachowano oryginalne tabele jako źródło zapisu i drogę powrotu. Regionalny publish-region.sql aktualizuje obie struktury w jednej transakcji również przy wycofaniu. Na kopii przetestowano powrót Słowacji do 873 rekordów w transakcji zakończonej ROLLBACK. Globalna podmiana tabel wymaga wcześniejszego wyłączenia C+3 i wycofania schematu pomocniczego. Nie uruchamiaj starszych skryptów zapisu.

Aby przywrócić poprzedni odczyt, ustaw CATALOG_C3=0 w /etc/globemory/api.env i wykonaj `docker compose --env-file /etc/globemory/api.env -f deploy/compose.yaml up -d --wait --no-deps api`. Poprzedni obraz to `places-pl-20261220-02`. Sprawdź /api/health, wyszukiwanie i GPS. Nie usuwaj współdzielonego słownika ani indeksu GiST.
