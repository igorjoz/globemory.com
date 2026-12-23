# Próba zapisu wyłącznie w C+3, 23 grudnia 2026

**Rekomendacja.** Zachować obecne tabele produkcyjne do próby w pełnej skali na osobnym dysku. Zapis regionalny w C+3 przeszedł próbę na wydzielonym zbiorze. Na VPS dostępne było około 6,09 GiB przy wymaganej rezerwie 8 GiB. Produkcja służyła wyłącznie do odczytu. Bazy próbne i archiwa istniały w pamięci na czas testu.

## Cały katalog

Dla 9 768 961 miejsc porównano posortowane strumienie źródeł i ID, terminów z ID i aliasami oraz tokenów z ID po rozwinięciu tablic. Porównanie SHA-256 zachowuje powtórzenia. Wszystkie trzy pary były zgodne ze sobą i z [wynikiem publikacji świata](world-release.json). Każdy z 12 przystanków z przypisanym ID wskazywał istniejące miejsce. To kontrola danych w działającej bazie. Operacje zapisu i odtworzenia przetestowano na mniejszej kopii.

## Oddzielny PostgreSQL 17

W odizolowanym kontenerze powstały dwie bazy. Referencja korzystała z obecnego podwójnego zapisu. W drugiej bazie trzy tabele zastąpiły widoki. Nowy zapis przechowuje tylko reprezentację C+3 i przebudowuje zmienione bloki po 1024 identyfikatory, zachowując wpisy pozostałych regionów. Puste wzorce tabel zapewniają klucze i indeksy w paczkach wejściowych. Kontrolę konfliktów przyspieszono przez lokalne wyłączenie preferencji dla złączeń pętlą zagnieżdżoną w transakcji testowej.

| Etap | Miejsca | Wynik |
|---|---:|---|
| Nigeria, Antarktyda i istniejące wpisy sprzed scalenia | 78 718 | Te same dane po zmianie tabel na widoki |
| Gibraltar, Wyspa Bouveta, Svalbard i Jan Mayen, Reunion, Majotta | 84 519 | Zachowano wszystkie 145 wyjątków GeoNames |
| Wyspy Heard i McDonalda | 84 602 | 110 584 nazw, 155 772 powiązania tokenów i 85 980 źródeł |
| Cofnięcie regionu i pięciu uzupełnień | 78 718 | Identyczny stan początkowy |

Baza próbna przy 78 718 miejscach zmniejszyła się z 96 786 099 do 57 505 459 bajtów, o 40,6%. Na produkcji trzy starsze tabele wraz z indeksami zajmują 7 518 339 072 bajty z 15 611 311 795 bajtów całej bazy. To 7,00 GiB potencjalnej oszczędności brutto, około 48,2%. Rozmiar po migracji, wymagany zapas na WAL, pliki tymczasowe i czas blokad wymagają pomiaru na pełnej kopii.

## Odtwarzanie i wyszukiwanie

- Porównanie obejmuje posortowane wiersze miejsc, nazw, źródeł, tokenów, słownika, próbnych powiązań przystanków, złożonych bloków i wyjątków. Dane kont użytkowników i podróży nie były kopiowane.
- Test używa kodu z obrazu działającego API oraz roli journal_api. Obejmuje 87 zapytań C+3, 15 zapytań dotychczasowym trybem rezerwowym i 100 punktów GPS z biegunami i południkiem 180°. Miarą jest zgodność całych list, łącznie z kolejnością i pustą odpowiedzią kontrolną. To test funkcjonalny bez pomiaru p95.
- Odtworzenie archiwum pg_dump w formacie własnym PostgreSQL odbywa się do pustej bazy. Osobno sprawdzono odtworzenie trzech tabel z C+3, łącznie z kluczem obcym i sześcioma indeksami. Kopia sprzed przełączenia jest niezależną drogą powrotu.
- Symulacja obejmuje blokadę cofnięcia regionu powiązanego z przystankiem, błąd po modyfikacji danych przed zatwierdzeniem, podmianę nazwy, nowy alias i token współdzielony przez co najmniej trzy bloki oraz cofnięcie aktualizacji.

Po odbudowie tabel dotychczasowy importer opublikował region i cofnął jego publikację. Oba porównania z bazą referencyjną przeszły. Po imporcie C+3, po odtworzeniu archiwum oraz po powrocie do podwójnego zapisu testy API wykazały zero różnic. Symulowane awarie pozostawiły dane bez zmian.

## Przed decyzją o usunięciu tabel

1. Wydzielić przestrzeń poza obecnym wolumenem, odtworzyć aktualną pełną kopię z wdrożonym światem i zmierzyć szczyt użycia miejsca podczas aktualizacji największego regionu, tworzenia archiwum i powrotu.
2. Przenieść sprawdzony wariant zapisu z laboratorium do docelowych procedur. Uwzględnić wzorce dla paczek, importy uzupełniające, migracje i nadawanie uprawnień. Skrypty publish-places.sql i rollback-places.sql celowo przerywają pracę przy aktywnym schemacie catalog_c3. Wymagają osobnego rozwiązania dla wymiany globalnej.
3. Na pełnej kopii powtórzyć kontrole danych i API, również dla remisów GiST po odbudowie indeksów, oraz testy współbieżności, p95 i cofania. Zapewnić możliwość odtworzenia starszych tabel również wtedy, gdy lokalnie zabraknie miejsca. Decyzję produkcyjną podjąć po tych pomiarach.

[Instrukcja powtórzenia próby](../scripts/catalog-lab/only/README.md) · [Wyniki pomiarów](c3-only-rehearsal.json)
