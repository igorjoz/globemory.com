# Globemory • audyt przed ostatnią publikacją

23 grudnia 2026, pomiary na VPS w godzinach 12:58–13:05 UTC. Rozmiary podano w GiB (2³⁰ bajtów). Pomiary były tylko do odczytu. Nie usunięto danych ani nie zmieniono produkcji.

**Rekomendacja.** Przed lokalną kopią i publikacją zwiększyć dostępne miejsce do co najmniej 12 GiB. Przy obecnych 10,27 GiB nie ma wystarczającego marginesu, aby utrzymać 8 GiB rezerwy podczas całej operacji. Po odzyskaniu około 2 GiB przez archiwizację zakup dodatkowego dysku może okazać się zbędny.

## Stan dysku

Partycja ma 71,60 GiB. Zajęte jest około 61,31 GiB. Największe obszary to /var (28,62 GiB), /home (23,56 GiB), plik swap (6 GiB) i /usr (3,10 GiB). W /var mieszczą się między innymi wolumeny Dockera (21,16 GiB) i containerd (5,88 GiB). VPS obsługuje także inne projekty. Poniższe wartości są już uwzględnione w tych sumach.

| Zasób Globemory | GiB | Uwagi |
|---|---:|---|
| Wolumen produkcyjny PostgreSQL | 14,75 | Baza 13,72 i ok. 1 GiB WAL oraz pliki klastra |
| Wolumen deweloperski PostgreSQL | 4,14 | Baza 3,06 i ok. 1 GiB WAL oraz pliki klastra |
| Katalog projektu | 7,60 | W tym 6,48 w .cache/places |
| Prywatne kopie i rejestry identyfikatorów | 1,69 | Poza katalogiem projektu, na tym samym dysku |

Nie wliczono pamięci tmpfs /tmp do pojemności dysku. Nie zakładano odzyskania miejsca ze swapu, plików WAL, innych aplikacji ani całych wolumenów Docker.

## Prognoza ostatniej publikacji

[Manifest](remaining-postgresql.json) zawiera 58 pakietów krajowych i pięć uzupełnień. Przecięcie zbiorów identyfikatorów miejsc z tabel incoming oraz live w rem-audit/audit.sqlite wynosi 15 358. Stan live odpowiada 9 096 520 miejscom po [publikacji Azji i Oceanii](asia-oceania-release.json). Przy zachowaniu obecnych identyfikatorów i bez dalszych scaleń otrzymujemy 9 096 520 + 687 799 − 15 358 = **9 768 961 miejsc**. Przyrost netto wynosi 672 441.

W plikach SQL policzono 974 763 wiersze nazw, 1 428 830 par token–miejsce i 566 342 różne tokeny. Przeliczenie rozmiarów tabel i indeksów na wiersz dla bieżącego katalogu daje około 0,89 GiB przyrostu. Rzeczywista zmiana rozmiaru bazy przy poprzednim imporcie z 8 068 MiB do 13,72 GiB, przeskalowana na liczbę nowych miejsc, daje 1,07 GiB. Przyjmuję zakres **0,9–1,25 GiB**, czyli bazę około **14,6–15,0 GiB** po publikacji. Jest to prognoza, bez próby pełnego importu na kopii.

Największa paczka zawiera 63 543 miejsca. Scenariusz zakłada import kolejno po jednym kraju i usuwanie jego roboczego schematu po publikacji. Zakładam dodatkowo 1 GiB na schemat roboczy, sortowanie, wahania WAL i pozostałe zapisy na VPS. To budżet planistyczny, nie gwarantowana górna granica. Obecny 1 GiB WAL jest już uwzględniony w wykorzystaniu dysku. Pełnego klonu bazy nie zmieszczono w tym budżecie.

Pełny strumień `pg_dump -Fc` miał 1 112 010 595 bajtów (1,036 GiB). Pomiar zakończył się pomyślnie. Dane skierowano do licznika bajtów, więc przed publikacją wciąż trzeba wykonać i zweryfikować kopię.

| Scenariusz | Wolne miejsce przed operacją | Szacowane minimum podczas importu |
|---|---:|---:|
| Lokalna kopia przy obecnym stanie | 10,27 | 6,98 GiB |
| Kopia przesyłana bezpośrednio poza VPS | 10,27 | 8,02 GiB |
| Lokalna kopia po odzyskaniu 1,81 GiB | 12,08 | 8,79 GiB |
| Kopia poza VPS po odzyskaniu 1,81 GiB | 12,08 | 9,83 GiB |

Obliczenia korzystają z górnej prognozy 1,25 GiB i dodatkowego 1 GiB na pracę. Przy obecnym stanie nawet wariant z kopią poza VPS ma za mały margines na zmiany obciążenia. Po przygotowaniu miejsca należy zmierzyć je ponownie, zweryfikować kopię i monitorować zużycie podczas ładowania. Przed każdą kolejną paczką uwzględnić rozmiar największej pozostałej transakcji i nie rozpoczynać jej, jeżeli prognozowana przestrzeń spadnie poniżej 8 GiB.

## Kolejność optymalizacji

| Czynność do rozważenia | Odzysk w GiB | Warunek |
|---|---:|---|
| Przenieść poza VPS archiwalne before-borders i starsze regions/*/work.sqlite.zst | 1,31 | Potwierdzić sumy kontrolne i możliwość przywrócenia. Nie przenosić rejestrów identity.sqlite ani bieżących plików pozostałych regionów. |
| Skompresować ao-audit/audit.sqlite i zachowaną nieudaną bazę roboczą Niemiec | 0,32 | Zmierzono strumień Zstandard na poziomie 6. Zachować ścieżki, zweryfikować odczyt i SHA-256 przed wymianą. |
| Współdzielić identyczne kopie index.json i wyciągów PBF | 0,18 | Porównano SHA-256. Preferować archiwizację lub dowiązania twarde tylko dla niezmiennych plików przy atomowej wymianie. |
| **Razem** | **1,81** | Nie obejmuje opcji poniżej. |

Alternatywnie po potwierdzeniu kopii poza VPS można przenieść gotowe archiwa TAR (0,37 GiB). Sprawdzono zgodność wszystkich 197 zawartych w nich plików SQL z lokalnymi paczkami i manifestami SHA-256. Zachować co najmniej jedną odtwarzalną kopię. W szczególności nie usuwać lokalnych paczek wymaganych przez skrypt publikacji. Łączna możliwa kompresja obu nowych baz audytowych, wszystkich nieskompresowanych baz roboczych i nieudanego pliku to 0,65 GiB. Ta wartość obejmuje już powyższe 0,32 GiB i wymagałaby rozpakowania części danych przed ponownym audytem.

Jeżeli nie ma miejsca na archiwum poza VPS, dodatkowe 5 GiB dysku dałoby ok. 11,98 GiB wolnego w scenariuszu obciążenia szczytowego przy lokalnej kopii. To wariant z zapasem. Nie ma podstaw do czyszczenia całego Dockera ani usuwania kopii potrzebnych do wycofania publikacji.

## PostgreSQL i jakość wyszukiwania

W public jest 9,80 GiB tabel i indeksów, w catalog_c3 kolejne 3,69 GiB. W poprzednich schematach regionalnych zapisano tylko 0,20 GiB. W projekcie nie warto tracić mechanizmu wycofania dla tak małej oszczędności.

Trzy tabele public.place_names, public.place_tokens i public.place_sources zajmują łącznie 6,66 GiB z indeksami. Jest to **górna granica brutto**, a nie prognoza natychmiastowego odzysku. Aplikacja czyta C+3, lecz publikacja i odtwarzanie nadal korzystają z pierwotnych tabel. Indeks word_similarity jest także używany w trybie C+3 przy remisach dla literówek. Nie rekomenduję usuwania indeksów na podstawie samego licznika odczytów.

Po ostatnim imporcie warto na oddzielnym środowisku sprawdzić wariant, w którym C+3 staje się podstawowym zapisem, a dane potrzebne do wycofania pozostają w archiwum. Warunkiem są poprawna aktualizacja i odtwarzanie katalogu, identyczne wyniki nazw, aliasów, literówek i GPS, najwyżej 10% spowolnienia oraz p95 do 200 ms, 400 ms i 2 s dla 100 punktów GPS. Ten audyt nie obejmował benchmarku ani migracji.
