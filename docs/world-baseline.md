# Globemory • stan przed ostatnią publikacją, 23 grudnia 2026

Publikacja zatrzymała się na kontroli miejsca przed pierwszym krajem. Produkcja zawiera 9 096 520 miejsc. Stan źródeł i przypisania krajów jest zgodny z migawką Azji i Oceanii. Żadna z 63 ostatnich paczek nie została opublikowana.

## Pliki i kopia

Kompresja Zstandard odzyskała 770 904 064 bajty. Dowiązania twarde dla identycznych plików odzyskały 261 435 392 bajty. Razem to 0,96 GiB. Porównano SHA-256 po dekompresji i przed połączeniem plików. Ścieżki zapisano w prywatnym dzienniku .cache/places/world-audit/compact.log. Pliki z rozszerzeniem .zst należy rozpakować przed ponownym użyciem w historycznych audytach. Przy odświeżaniu połączonych wyciągów, indeksów i eksportów należy wymieniać pliki atomowo. Zapis w miejscu zmieniłby również inne dowiązania. Nie wysłano danych poza VPS.

Dostępne miejsce wzrosło z 10,27 do 11,23 GiB. Kompletna kopia logiczna bazy globemory w formacie pg_dump -Fc z kompresją Zstandard zajęła 973 070 754 bajty. Plik pre-world-20261223T145445Z.dump i suma SHA-256 znajdują się w prywatnym katalogu ~/.local/share/globemory/regions na tym samym serwerze. Sprawdzono sumę, spis 2 702 pozycji i odczyt wszystkich danych przez pg_restore do pustego wyjścia. Nie odtworzono całej bazy w osobnym klastrze.

Po kopii było 9,07 GiB wolnego. Poza kosztem kopii ubyło dodatkowe 1,25 GiB na współdzielonym VPS. Przy rezerwie 8 GiB i prognozie wzrostu o 0,9–1,25 GiB brakuje marginesu na WAL i pliki tymczasowe. Przed wznowieniem upewnić się, że nadal obowiązuje migawka i że po kopii jest co najmniej 10,25 GiB wolnego, najlepiej 11 GiB lub więcej. Sprawdzić stan dysku ponownie przed każdą paczką.

## Testy na obecnej produkcji

[Wyniki i próbki](world-baseline.json) pochodzą z modułu katalogu w kontenerze API, z połączeń tylko do odczytu. Pomiar nie obejmuje HTTP. Dla każdego z 237 kodów krajów i obszarów z danymi wybrano jedno miejsce według największej populacji. Wszystkie 237 znalazło się na pierwszej pozycji po nazwie i wśród trafień GPS. Trzy kody bez miejsc to ATA, HMD i IOA. Wyspy Kokosowe i Wyspa Bożego Narodzenia mają dotychczasowe przypisanie AUS.

Porównanie pełnych odpowiedzi C+3 i poprzedniego wariantu nie wykazało różnic dla 297 zapytań tekstowych i 242 punktów GPS, w tym biegunów i granicy daty. Dla 20 aliasów sprawdzono obecność wyników i zgodność wariantów. Dla 20 prefiksów i 20 literówek badano też obecność najlepszego wyniku pełnej nazwy w pierwszych 12 trafieniach. Wyniki to 13/20 i 15/20. To celowa próbka diagnostyczna, a nie oszacowanie skuteczności wszystkich zapytań użytkowników.

| Próba | Mediana p95 z 3 rund | Cel |
|---|---:|---:|
| Prefiksy | 55 ms | 200 ms |
| Literówki | 2 331 ms | 400 ms |
| GPS po 100 punktów | 2 003 ms | 2 000 ms |

Na rundę i grupę przypada 100 pomiarów po rozgrzewce, przy pięciu klientach. Nie ustalono względnego spowolnienia wobec starszego benchmarku, ponieważ zmieniły się zarówno dane, jak i próbki.

## Eksperymenty

Na bazie deweloperskiej z 1 788 465 miejscami porównano trzy pary tabel i widoków w obu kierunkach z uwzględnieniem powtórzeń. Nie znaleziono różnic. Trzy tabele zapisu zajmują 1,50 GiB. Przejście na wyłączny zapis C+3 wymaga przetestowania odświeżeń i rollbacku. Osobna próba scalenia 7 496 wpisów z pięciu terytoriów zachowała 145 dodatkowych źródeł GeoNames przy istniejących ID. Po wycofaniu nie było żadnych różnic miejsc, źródeł, nazw i tokenów.

Dla montrealx oraz airees wystąpił remis na 12. i 13. pozycji. Plan GIN potrzebował odpowiednio 182 i 46 ms, a dodatkowy wybór przez GiST dla zachowania zgodności kosztował 2 682 i 2 443 ms w osobnych pomiarach. Na produkcji nie zmieniono rankingu ani indeksów.

W próbie GiST na tymczasowej kopii 1 255 116 słów przetestowano siglen 12 i 64. Dla 8 zapytań po rozgrzewce w trzech powtórzeniach p95 wyniosło 503 i 521 ms. Oba indeksy zajęły około 83 MiB. Przy ostatnim powtórzeniu zmieniła się kolejność dla wszystkich ośmiu zapytań oraz skład pierwszej dwunastki dla pięciu. Odrzucono zmianę. Test zakończył się ROLLBACK.
