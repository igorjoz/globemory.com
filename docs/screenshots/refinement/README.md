# Signature Atlas · porównania przed betą

Zrzuty pochodzą z lokalnego Chromium z programowym WebGL. Prywatny atlas korzysta z odpowiedzi testowych dla 16 krajów, w tym jednego bez daty. Strona główna i demo pokazują wyłącznie fikcyjne podróże z publicznego zestawu. Wszystkie wymiary dotyczą pikseli CSS.

## Przestrzeń i przewijanie

Pierwsze dwie kolumny prowadzą do zrzutów w tej samej rozdzielczości. Obszar mapy obejmuje kontrolki. Wysokość dokumentu powinna odpowiadać wysokości okna.

| Przed | Po | Mapa przed | Mapa po | Wysokość dokumentu przed → po |
| --- | --- | --- | --- | --- |
| [2560 × 1440](before/2560x1440.jpg) | [po](after/2560x1440.jpg) | 961 × 940 | 1456 × 1289 | 1440 → 1440 |
| [1920 × 1080](before/1920x1080.jpg) | [po](after/1920x1080.jpg) | 975 × 864 | 1102 × 950 | 1080 → 1080 |
| [1440 × 900](before/1440x900.jpg) | [po](after/1440x900.jpg) | 760 × 720 | 789 × 792 | 909 → 900 |
| [1366 × 768](before/1366x768.jpg) | [po](after/1366x768.jpg) | 721 × 614 | 749 × 676 | 839 → 768 |
| [1280 × 720](before/1280x720.jpg) | [po](after/1280x720.jpg) | 676 × 576 | 701 × 634 | 809 → 720 |
| [1024 × 768](before/1024x768.jpg) | [po](after/1024x768.jpg) | 511 × 553 | 560 × 676 | 816 → 768 |
| [768 × 1024](before/768x1024.jpg) | [po](after/768x1024.jpg) | 768 × 527 | 768 × 527 | 1024 → 1024 |
| [390 × 844](before/390x844.jpg) | [po](after/390x844.jpg) | 390 × 428 | 390 × 428 | 844 → 844 |
| [320 × 568](before/320x568.jpg) | [po](after/320x568.jpg) | 320 × 276 | 320 × 276 | 568 → 568 |

Przy 1366 × 768 dotychczasowa lista mieściła 228 z 847 px. Teraz rozwija się do pełnych 847 px w przewijanej kolumnie o wysokości 676 px. Przy 2560 × 1440 cały zestaw testowy mieści się w panelu. Mobilny panel zachowuje dotychczasową wysokość i osobny uchwyt.

## Porównanie wariantów

| Układ przy 1440 × 900 | Mapa | Obserwacja |
| --- | --- | --- |
| [A · Refined Balance](variants/layout-a.jpg) | 732 × 792 | Więcej miejsca na opisy, szerokość ogranicza średnicę globusa. |
| [B · Globe First](variants/layout-b.jpg) | 861 × 792 | Duży globus, przycisk konta przechodzi do następnego wiersza. |
| [C · Adaptive Atlas](variants/layout-c.jpg) | 789 × 792 | Wybrany wariant. Nawigacja mieści się w jednym wierszu, statystyki i wyszukiwanie mogą poszerzyć panel. |

Po porównaniu zwęziliśmy przycisk konta do ikony na małych laptopach. Przy 1024 × 768 odzyskaliśmy 48 px wysokości panelu. Nazwa przycisku pozostaje dostępna dla czytników ekranu.

[Legenda A](variants/legend-a.jpg) oddziela próbki kropkami, [B](variants/legend-b.jpg) pokazuje tylko przycisk, a [C](variants/legend-c.jpg) zestawia odcienie obok siebie. Wybraliśmy C z rozwijanym opisem i kompaktowym przyciskiem na telefonach. [Pełna legenda](public/atlas.jpg) · [telefon](public/atlas-mobile.jpg) · [telefon nocą](public/legend-night.jpg).

[Eksploracja na komputerze](variants/immersion.jpg) · [na telefonie](public/explore-mobile.jpg). Po zamknięciu legendy i opuszczeniu eksploracji Escape fokus wraca do przycisku mapy. Przywracamy go po aktualizacji układu, co potwierdził powtórzony test.

## Strona główna i demo

| Widok | Przed | Po |
| --- | --- | --- |
| Strona główna | [1440](before/home-1440.jpg) · [390](before/home-390.jpg) | [1440](public/home.jpg) · [390](public/home-mobile.jpg) |
| Demo | [1440](before/demo-1440.jpg) · [390](before/demo-390.jpg) | [1440](public/demo.jpg) · [390](public/demo-mobile.jpg) |

| Pokaz w Design Lab | Start | Pierwsze odkrycia | Wspomnienia | Finał |
| --- | --- | --- | --- | --- |
| A · The World Comes Alive | [0](landing/a0.jpg) | [2](landing/a2.jpg) | [4](landing/a4.jpg) | [6](landing/a6.jpg) |
| B · A Lifetime of Journeys | [0](landing/b0.jpg) | [2](landing/b2.jpg) | [4](landing/b4.jpg) | [6](landing/b6.jpg) |
| C · Quiet Memories | [0](landing/c0.jpg) | [2](landing/c2.jpg) | [4](landing/c4.jpg) | [6](landing/c6.jpg) |

Wybraliśmy A. W ciągu 6,8 s odsłania kolory i trzy zdjęcia bez automatycznych przelotów. B wcześniej wprowadza zdjęcia i przesuwa kamerę, C dłużej utrzymuje samą mapę. Zrzuty przedstawiają zatrzymane fazy ze wspólnym kadrem. Ruch można porównać w /design-lab/refinement. Wersja z ograniczonym ruchem pokazuje wynik od razu.

## Powtarzanie pomiarów

Uruchomić lokalny podgląd i podać jego adres jako drugi argument. Skrypt przechwytuje wywołania API w przeglądarce. Nie wymaga logowania ani importu danych. Wariant before wymaga podglądu wersji wyjściowej.

```sh
node scripts/refinement.mjs after http://127.0.0.1:5173
node scripts/refinement.mjs variants http://127.0.0.1:5173
node scripts/refinement.mjs public http://127.0.0.1:5173
node scripts/refinement.mjs landing http://127.0.0.1:5173
```

Dostępny jest parametr środowiskowy CHROMIUM_PATH. Tryb fallback odtwarza lokalne ilustracje bez WebGL z widoku demonstracyjnego. Trzeci argument pl wybiera polski wariant. Źródła i licencje zdjęć opisano w [wykazie zasobów](../../../ASSET_CREDITS.md).

## Weryfikacja z 21 grudnia 2026

**Automatyczne.** Przeszły 124 testy Vitest w 16 plikach oraz kompilacja produkcyjna TypeScript i Vite. Vite nadal zgłasza ostrzeżenie o rozmiarze pakietu mapy. Testy jednostkowe legendy obejmują progi wieku wizyt, wybrany rok, kolory specjalne, skalę ciepłą i zimną oraz przypisanie kolorów do lat.

**Chromium i emulacja.** Łącznie 26 różnych scenariuszy Playwright przeszło w kilku seriach, w tym 7 nowych z pliku `e2e/refinement.spec.ts`. Weryfikacja obejmowała m.in. zachowanie jednego canvasu, klawisz Escape, fokus, zoom, zmianę orientacji, album i wyszukiwanie, odtwarzanie, edycję, statystyki, zmianę języka, nocny motyw oraz brak WebGL. Testy rejestracji oraz odtwarzania na telefonie po przekroczeniu czasu przeszły w kolejnych uruchomieniach. Opóźnienie startu mapy zasymulowano przez wstrzymanie żądania modułu. Użyto lokalnego Chromium Headless Shell 1217 z programowym WebGL i testowego API na porcie 3102 dla scenariuszy wymagających konta.

**Pozostała weryfikacja.** Nie uruchomiono całej kolekcji E2E ani testów Firefoksa i WebKit. Przed betą pozostają próby na fizycznym iPhonie i Androidzie, szczególnie klawiatura ekranowa, zmiana wysokości paska adresu, obszary bezpieczne oraz gesty panelu i mapy. Na komputerze trzeba jeszcze sprawdzić rzeczywisty touchpad i systemowe paski przewijania.

**Pomiar strony startowej.** W pojedynczej próbie dla każdej kompilacji produkcyjnej w Chromium przy 1440 × 900 przyciski pojawiły się w DOM po 502 ms przed zmianą i 488 ms po zmianie. Pomiar nie obejmuje czasu do wyświetlenia ani gotowości do interakcji. Użycie sterty JavaScript głównego wątku wyniosło odpowiednio 12,4 i 13,5 MiB, bez pamięci GPU i wątków roboczych. W obu wersjach mapa miała jeden element canvas. Pokaz osiągnął końcową fazę 6. Dla trzech widocznych zdjęć przeglądarka odnotowała 5 wpisów Resource Timing z katalogu `/photos/` o łącznym `encodedBodySize` 147 944 B, wcześniej 0. Pojedyncza próba nie wystarcza do oceny zmiany szybkości strony.
