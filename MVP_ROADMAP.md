# Globemory — roadmapa MVP

**Cel pierwszej wersji** — użytkownik tworzy prywatny atlas podróży, dodaje do niego własne zdjęcia i wraca do wspomnień na telefonie lub komputerze. Pierwszą wersję udostępniamy grupie 30–50 osób w zamkniętej becie.

**Pierwsze dwie minuty** — po zalogowaniu można zaznaczyć kilka odwiedzonych krajów albo od razu zapisać podróż z jednym miejscem i zdjęciem. Mierzymy, ile czasu zajmuje każda ścieżka. Użytkownik może później uzupełnić szczegóły.

## Plan prac

- [x] **1. Atlas i demo** — otworzyć demo lub rozpocząć pracę z pustym atlasem.
  - [x] **1.1. Topografia atlasu** — pokazać szczegółową rzeźbę terenu, granice i wody od z4 oraz poziomice od z8. [Porównania siedmiu regionów](docs/screenshots/topography/README.md).
- [x] **1.2. Ekran ładowania** — Living Cartography w trybie dziennym i nocnym, z porównaniem [trzech animacji](docs/screenshots/loading/comparison.jpg) pod adresem `/design-lab/loading`.
- [x] **2. Konta i zapis** — korzystać z prywatnego konta i trwale zapisywać dane dziennika.
  - [x] **2.1. Wiadomości i aktywacja jednym kliknięciem** — potwierdzić adres e-mail i odzyskać dostęp do konta.
  - [x] **2.2. Rejestracja i logowanie** — ułatwić założenie konta z zaproszenia i powrót do własnego atlasu.
- [x] **3. Odwiedzone kraje** — zaznaczać kraje na globusie lub liście i przeglądać historię wizyt według lat.
- [x] **4. Podróże i miejsca** — zapisywać i edytować wyjazdy bez zdjęć oraz prowadzić listę krajów do odwiedzenia.
- [x] **5. Zdjęcia** — dodać zdjęcia z telefonu i zobaczyć je na globusie.
- [x] **5.1. Podróże ze zdjęć** — tworzyć i uzupełniać podróże z galerii bezpośrednio na globusie.
- [x] **5.2. Lokalizacja zdjęć z telefonu** — odzyskiwać lokalizację z oryginału i wyjaśniać brak GPS.
- [x] **5.3. Bezpieczny zapis zdjęć** — wskazać brakujące dane i chronić istniejącą trasę.
- [x] **5.4. Mobilny atlas** — udostępnić wysuwany panel oraz mapę ulic i dzielnic.
- [x] **6. Przeglądanie wspomnień** — odnaleźć wyjazd i odtworzyć go na mapie.
- [x] **7. Lokalizacja PL/EN** — korzystać z polskiej lub angielskiej wersji aplikacji i wiadomości e-mail.
- [ ] **8. Statystyki podróży** — zobaczyć, jak z każdym rokiem powiększał się atlas, i sprawdzić postęp na globusie.
- [ ] **9. Zamknięta beta** — korzystać z aplikacji na własnym koncie poza środowiskiem testowym.

Etapy 1–2 tworzą podstawę obu ścieżek. Po etapie 3 można przetestować szybkie zaznaczanie krajów. Po etapie 5.1 można przeprowadzić pierwszy pełny test ze zdjęciami na kontach testowych. Etapy 6–9 przygotowują aplikację do przyjęcia prywatnych danych uczestników bety.

## Etap 1. Jeden atlas i osobne demo

Strona główna prowadzi do [demo](docs/screenshots/demo/390x844.jpg) pod adresem `/demo` oraz do [pustego atlasu](docs/screenshots/atlas/390x844.jpg) pod adresem `/atlas`. Design Lab jest dostępny pod `/design-lab`. Na tym etapie obie akcje w pustym atlasie otwierają podglądy. Zaznaczanie krajów powstanie w etapie 3, a edycja podróży w etapie 4.

- Na stronie głównej pokazać Signature Atlas i dwie akcje „Utwórz mój globus” oraz „Zobacz demo”. Wybór pięciu prototypów pozostawić pod osobnym adresem do porównań.
- Wprowadzić osobne widoki dla pustego atlasu, ładowania, błędu pobierania i braku wyników wyszukiwania. Na pustym globusie pokazać akcje „Zaznacz kraje” i „Dodaj podróż”.
- Rozdzielić przykładowy dziennik i dane użytkownika za pomocą istniejącego `JournalRepository`. Przygotować dane testowe dla pustego konta, jednego kraju i podróży bez fotografii.

**Warunek ukończenia** — na telefonie można obejrzeć demo, przejść do pustego atlasu i wybrać sposób rozpoczęcia. Awaria pobierania danych wyświetla możliwość ponowienia próby. Przykładowe wyjazdy są widoczne wyłącznie w demo.

## Etap 2. Konta i trwały zapis

Na globemory.com działają publiczne demo i ekran konta dla zamkniętych testów. Dostęp do prywatnego atlasu wymaga potwierdzenia adresu z listy testerów. Obie akcje w pustym atlasie pozostają podglądami do etapów 3–4.

- [x] Uruchomić REST API w Node.js i TypeScript z Fastify, Drizzle ORM i PostgreSQL oraz podłączyć repozytorium użytkownika.
- [x] Dodać rejestrację, potwierdzenie adresu, logowanie, wylogowanie i odzyskiwanie hasła. Sprawdzić przepływ wiadomości lokalnie w Mailpit.
- [x] Zapisywać osobno oznaczenia krajów, podróże, uporządkowane przystanki i metadane zdjęć. Weryfikować właściciela na serwerze i w bazie.
- [x] Sprawdzić izolację dwóch kont przez API i widoczność podróży w dwóch sesjach przeglądarki. Rozszerzać testy przy każdej nowej operacji na danych.
- [x] Wdrożyć frontend, API i PostgreSQL na globemory.com. Sprawdzić przez HTTPS działanie demo i ochronę prywatnych danych.
- [x] Skonfigurować [SMTP i listę testerów](deploy/README.md#private-configuration). Potwierdzić połączenie TLS i logowanie do Titan z działającego kontenera API.
- [x] Sprawdzić na globemory.com rejestrację, aktywację konta, logowanie i reset hasła na komputerze i telefonie.

**Warunek ukończenia** — użytkownik może założyć konto, zalogować się i odzyskać dostęp. API trwale zapisuje wpisy i uniemożliwia innym użytkownikom ich odczyt, zmianę oraz usunięcie.

### Etap 2.1. Wiadomości i aktywacja jednym kliknięciem

- [x] Przygotować w stylu Signature Atlas wersje HTML i tekstowe wiadomości o [aktywacji konta](docs/screenshots/mail/verify-email-390.png) i [zmianie hasła](docs/screenshots/mail/reset-password-390.png).
- [x] Po kliknięciu linku automatycznie potwierdzić adres i otworzyć logowanie bez dodatkowego przycisku i bez tworzenia sesji.
- [x] Pokazać adres odbiorcy, możliwość jego poprawienia i odliczanie do ponownej wysyłki. Dodać podgląd hasła i sprawdzanie zgodności obu pól przy resecie.
- [x] Sprawdzić w Mailpit i Playwright treść wiadomości, aktywację, ponowne otwarcie linku, błąd sieci i reset hasła.
- [x] Potwierdzić odbiór obu nowych wiadomości, aktywację konta i odzyskanie dostępu przez reset hasła na globemory.com.

### Etap 2.2. Rejestracja i logowanie

Przed zamkniętą betą wyraźnie rozdzielić pierwszą wizytę i powrót do atlasu. Zachować styl Signature Atlas oraz adresy `/register` i `/login`.

- [x] **[Zaproszenie](docs/tester-invitation.md).** Wyjaśnić, że zaproszona osoba musi założyć konto przy użyciu adresu, na który otrzymała wiadomość. Przycisk „Create my account” powinien prowadzić do `/register`.
- [x] **Strona główna i demo.** Zastąpić „Create my globe” przyciskiem „Create account”. Obok udostępnić link „Already have an account? Sign in”.
- [x] **Formularze.** Nad polami umieścić przełącznik „Sign in” / „Create account” z wyraźnie zaznaczoną aktywną opcją. Przy zmianie formularza zachować adres e-mail i wyczyścić hasło.
- [x] **Treść.** Przy rejestracji pokazać „Create your account”, wskazówkę o adresie z zaproszenia i pole „Create password”. Przy logowaniu użyć „Sign in” i „Password” oraz umieścić „Forgot password?” przy polu hasła.
- [x] **Pomyłki.** Po nieudanym logowaniu podpowiedzieć nowym osobom, jak założyć konto. Po próbie rejestracji wskazać też możliwość logowania i resetu hasła. Nie obiecywać wysyłki linku, jeśli wiadomość mogła nie zostać wysłana. Komunikaty nie powinny ujawniać, czy dany adres ma konto.
- [x] **Weryfikacja lokalna.** W Playwright na komputerze i w emulacji telefonu sprawdzić rejestrację z zaproszenia, aktywację, ponowne logowanie i zmianę formularza po pomyłce. W Playwright uwzględnić też próbę ponownej rejestracji istniejącego konta.

**Warunek ukończenia** — zaproszona osoba samodzielnie zakłada konto, potwierdza adres i otwiera atlas. Po wylogowaniu potrafi wrócić do atlasu. Jeśli wybierze niewłaściwy formularz, może go zmienić bez ponownego wpisywania adresu.

**Do decyzji po próbie** — jeśli ponowne wpisywanie hasła po aktywacji utrudnia dostęp, ocenić automatyczne logowanie po potwierdzeniu adresu. Uwzględnić otwarcie linku na innym urządzeniu i przez skaner poczty.

## Etap 3. Szybkie zaznaczanie odwiedzonych krajów

[Edytor na telefonie](docs/screenshots/mark-countries/390x844.jpg) i [wypełniony atlas na komputerze](docs/screenshots/my-travels/1440x900.jpg) korzystają z tego samego katalogu 239 krajów i terytoriów. [Zasady podziału](DESIGN_DECISIONS.md#countries-and-territories) wyjaśniają, dlaczego Wyspy Alandzkie należą do Finlandii, a Grenlandia i Hongkong są osobno. W etapie 4 podgląd „Dodaj podróż” zastępuje edytor.

- [x] Udostępnić tryb „Mark countries” z wyszukiwaniem po nazwie i kodzie, wyborem na globusie i automatycznym zapisem.
- [x] Pozwolić dodać, poprawić i usunąć wiele lat wizyt. Usunięcie ostatniego roku pozostawia kraj oznaczony. Cofnięcie ręcznego oznaczenia zachowuje podróże.
- [x] Aktualizować kolory i liczniki po każdej zmianie. Każdy kraj liczyć raz, uwzględniając również przystanki podróży.
- [x] Pokazać całą historię oraz wybrane lata. Kolor zielony zależy od ostatniej znanej wizyty, a bursztynowy oznacza brak roku. Nie tworzyć fikcyjnych dat ani zdjęć.
- [x] Sprawdzić w Playwright zapis, odświeżenie, dwie sesje, konflikt zmian, ponowienie zapisu oraz pełną obsługę listy bez WebGL.
- [x] Wdrożyć migrację, API i frontend na globemory.com. Sprawdzić dostępność aplikacji oraz ochronę prywatnych danych przez HTTPS.
- [x] Potwierdzić [scenariusz na dwóch urządzeniach](ARCHITECTURE.md#two-device-check) na koncie testowym na globemory.com z fizycznym telefonem i zmierzyć czas zaznaczenia pięciu krajów.

**Warunek ukończenia** — użytkownik zaznacza pięć krajów, podaje rok dla dwóch, odświeża stronę i nadal widzi pięć krajów. Po wybraniu konkretnego roku widzi wyłącznie pasujące wizyty. Całą operację może wykonać także bez WebGL.

## Etap 4. Podróże i miejsca

[Edytor na telefonie](docs/screenshots/journey-editor/390x844.jpg) i [widok trasy na komputerze](docs/screenshots/journey/1440x900.jpg) działają w prywatnym atlasie. Przełącznik „Visited” i „Want to visit” rozdziela odbyte wizyty od planów.

- [x] Wymagać jedynie co najmniej jednego miejsca. Nazwa, obie daty, typ wyjazdu i notatki są opcjonalne. Podróż bez nazwy wyświetlać pod nazwą pierwszego miejsca.
- [x] Wyszukiwać miejscowości z regionem i krajem we własnej kopii GeoNames. Pozwolić wpisać nazwę, kraj i współrzędne ręcznie.
- [x] Dodać podróż z poziomu kraju, zmieniać kolejność przystanków, edytować wyjazd i usuwać go po potwierdzeniu. Pokazywać na globusie ponumerowane miejsca i linię poglądową bez dystansu i przewyższenia.
- [x] Przy oddalaniu globusa ukrywać numery i podpisy przystanków, zostawiając [małe punkty](docs/screenshots/journey/zoom-out.png). Po przybliżeniu przywracać numery tam, gdzie jest dość miejsca.
- [x] Liczyć każdy kraj i każde miejsce raz w wybranym okresie, również przy kolejnych wizytach i ręcznych oznaczeniach.
- [x] Pokazać osobny globus i listę planowanych krajów z notatkami. Po wizycie przenieść plan do „Completed”, zachować notatkę i umożliwić ponowne otwarcie.
- [x] Sprawdzić w Playwright zapis bez zdjęć, edycję, konflikt dwóch sesji, utratę odpowiedzi, powtórne wizyty i obsługę bez WebGL.
- [x] Wdrożyć migrację, katalog, API i frontend na globemory.com i sprawdzić prywatne endpointy przez HTTPS.
- [x] Potwierdzić [scenariusz na dwóch urządzeniach](ARCHITECTURE.md#two-device-journey-check) na koncie testowym, w tym edycję na fizycznym telefonie i zachowanie ręcznego oznaczenia Włoch po usunięciu podróży na komputerze.

**Weryfikacja** — podczas próby na globemory.com wyszukiwarka znalazła wszystkie trzy miejscowości. Dla zapytania „Mediolan” wyświetliła „Milan”, czyli nazwę z katalogu. Test na telefonie i komputerze potwierdził poprawność liczników i zapis zmian kolejności przystanków oraz notatki. Po usunięciu podróży na komputerze Włochy pozostały oznaczone.

**Warunek ukończenia** — po ręcznym oznaczeniu Włoch użytkownik dodaje wyjazd Mediolan – Como – Bellagio bez zdjęć. Na licznikach atlasu widzi jeden kraj, jedną podróż i trzy miejsca. Po usunięciu wyjazdu Włochy pozostają oznaczone do czasu cofnięcia ręcznego wyboru.

## Etap 5. Własne zdjęcia na globusie

[Podgląd na telefonie](docs/screenshots/photos/390x844.png) pokazuje okładkę podróży przy wybranym przystanku. [Instrukcja wdrożenia](deploy/README.md#private-journey-photos) opisuje wolumen, limity, kopie i przywracanie poprzedniej wersji.

- [x] Wybór wielu zdjęć JPEG, PNG, WebP i HEIC, przypisanie do przystanku, jedna okładka na podróż, zmiana miejsca i usuwanie.
- [x] Prywatne oryginały, walidacja i limity, uwzględnienie orientacji oraz dwie wersje WebP bez EXIF.
- [x] Zapis podróży przed wysyłką, postęp i ponowienie pojedynczego pliku po utracie połączenia.
- [x] Kadrowanie globusa na przystanku z okładką, powrót do zwykłych znaczników po usunięciu zdjęć oraz galeria dostępna bez WebGL.
- [x] Sprawdzenie izolacji kont, dwóch sesji, utraty odpowiedzi, wznowienia przetwarzania po restarcie i usuwania plików w środowisku testowym.

**Warunek ukończenia** — zdjęcia przesłane z telefonu otwierają się na komputerze. Przerwanie i ponowienie wysyłki nie tworzy duplikatów. Drugie konto nie ma dostępu do plików ani miniatur.

## Etap 5.1. Podróże ze zdjęć

- [x] Otworzyć galerię przyciskiem „Dodaj zdjęcia” przy globusie lub przeciągnąć pliki na atlas.
- [x] Odczytać lokalny czas i GPS z EXIF w przeglądarce. Odnaleźć miejscowości we własnym katalogu GeoNames i sprawdzić duplikaty na koncie.
- [x] Zaproponować przystanki w kolejności wykonania zdjęć, osobne wyjazdy po przerwie ponad 7 dni oraz dopasowanie do zapisanych podróży. Zdjęcia bez daty pokazać osobno.
- [x] Przed wysłaniem oryginałów umożliwić korektę miejsc i dat, zbiorcze przypisanie zdjęć, zmianę okładki, podział i łączenie propozycji oraz zatwierdzenie każdej podróży osobno.
- [x] Sprawdzić limity przed zapisem i użyć istniejącej kolejki wysyłania. Zachować identyfikatory, notatki i okładkę przy dopisywaniu miejsc.
- [x] Wdrożyć migrację 0006, API i frontend na globemory.com. Sprawdzić przez HTTPS pliki wydania, trasy i wymóg logowania dla obu nowych endpointów.

**Weryfikacja 19 grudnia 2026** — Playwright potwierdził utworzenie i uzupełnienie trasy, zachowanie notatek i okładki przy konflikcie, odzyskanie wyniku po utracie odpowiedzi, pomijanie duplikatów oraz podział, scalanie i anulowanie importu. W osobnej próbie w Chromium z pełnym lokalnym katalogiem i symulowanym kontem 200 małych plików zostało przeanalizowanych w dwóch partiach po 100. Aplikacja zablokowała zapis ponad limit jednej podróży.

**Warunek ukończenia** — użytkownik wybiera zdjęcia z Mediolanu, Como i Bellagio. Zatwierdza trasę bez ręcznego wpisywania miejsc. Kolejny import dopisuje zdjęcia i nowe przystanki bez duplikatów. Celem jest pierwszy zapis w ciągu dwóch minut od logowania.

## Etap 5.2. Lokalizacja zdjęć z telefonu

- [x] Czytać GPS z EXIF i XMP niezależnie od daty. Rozróżniać brak współrzędnych, niepoprawne dane, błąd odczytu, brak miejscowości i awarię wyszukiwarki.
- [x] Udostępnić „Wybierz z plików” i ponowny wybór pojedynczego oryginału bez usuwania pozostałych zdjęć oraz ręcznych zmian w podróży.
- [x] Przy braku GPS otworzyć wyszukiwarkę i pokazać informacje o zdjęciu. Zaproponować do potwierdzenia miejsce ze zdjęć z tego samego dnia i wyjazdu lub przystanek pasującej podróży.
- [x] Wdrożyć frontend na globemory.com i zweryfikować pliki przez HTTPS. W Chromium z symulowanym Androidem potwierdzić ponowny wybór oryginału, zachowanie nazwy podróży, kontrolę duplikatów, sugestie i ponawianie wyszukiwania.

**Warunek ukończenia** — gdy przeglądarka udostępnia GPS, aplikacja proponuje miejscowość lub wyjaśnia brak wyniku. Przy braku GPS użytkownik może ponowić wybór pliku lub wskazać miasto bez utraty dotychczasowych zmian.

## Etap 5.3. Bezpieczny zapis zdjęć

- [x] Pokazać „Uzupełnij dane” i listę przyczyn. Po kliknięciu otworzyć odpowiednie pole, przystanek lub zdjęcie. W trakcie zapisu i wysyłania pokazać postęp.
- [x] Rozróżnić brak miejsca, niedokończone wyszukiwanie, sugestię do potwierdzenia, pominięte pliki, duplikaty, daty i limity. Umożliwić zapis zdjęć z potwierdzonym miejscem po pominięciu pozostałych.
- [x] Zachować przystanki przy zmianie podróży docelowej. Tworzyć nową podróż bez identyfikatorów poprzedniej. W API wymagać dokładnej listy usuwanych przystanków.
- [x] Wdrożyć API i interfejs na globemory.com po sprawdzeniu szyfrowanej kopii bazy i zdjęć. W Chromium zweryfikować polski widok 320 px z symulowaną sesją oraz przejście do pola miejsca bez zapisu.

**Warunek ukończenia** — użytkownik może przejść od komunikatu do problemu, poprawić dane i zapisać podróż bez utraty wcześniejszej trasy.

## Etap 5.4. Mobilny atlas i mapa ulic

- [x] Udostępnić zwijany panel dla podróży, krajów i planów. Zachować osobny start pustego atlasu i dostęp do listy bez WebGL.
- [x] Po zapisaniu podróży pokazać mapę i panel do połowy z nazwą, datą i zdjęciami. Umożliwić przybliżenie przystanku oraz powrót do trasy.
- [x] Pobrać ulice i dzielnice przez serwer Globemory z pamięcią podręczną. Sprawdzić zachowanie przy awarii dostawcy i przygotować niezależne przełączniki.
- [x] Porównać [widoki telefonu](docs/screenshots/mobile-atlas/README.md) w Chromium.
- [x] Wdrożyć na globemory.com po weryfikacji szyfrowanej kopii bazy i zdjęć. Sprawdzić panel i pobieranie kafli na produkcji z testową sesją.

## Etap 6. Powrót do wspomnień

- [x] **6.1. Ulubione** — zapisywać oznaczenie podróży na koncie i zachować je po edycji oraz ponownym logowaniu.
- [x] **6.2. Wyszukiwarka i oś czasu** — wyszukiwać kraje, podróże i przystanki po nazwie, dacie lub notatce. Filtrować po roku, miesiącu, historii, braku daty i ulubionych.
- [x] **6.3. Album i kraj** — przeglądać gotowe zdjęcia oraz historię wizyt. W rozdziale kraju pokazywać lokalne miejsca i zdjęcia, a w szczegółach całą podróż.
- [x] **6.4. Wspomnienie dnia i opowieść** — wybierać rocznicę lub wspomnienie na dany dzień. Otwierać pełnoekranową historię również dla jednego miejsca bez zdjęcia i opisu.
- [x] **6.5. Odtwarzanie** — odtwarzać kolejne przystanki podróży oraz podróże z wybranego kraju lub całego widocznego atlasu.
- [x] **6.6. Powrót** — zachować zapytanie, filtry, przewinięcie, wysokość panelu i kamerę. Aktualizować widoki po zmianach w dzienniku.
- [x] **6.7. Telefon i dostępność** — umieścić „Dodaj podróż” obok importu zdjęć. Udostępnić listę, album, historię i odtwarzanie bez WebGL w wersji PL i EN.

[Atlas na komputerze](docs/screenshots/memories/atlas.jpg) · [Panel telefonu](docs/screenshots/memories/mobile.jpg) · [Odtwarzanie trasy](docs/screenshots/memories/replay.jpg)

**Warunek ukończenia** — użytkownik znajduje podróż po nazwie miejsca, otwiera zdjęcie, odtwarza kolejność przystanków i wraca do poprzedniego widoku. Po edycji lub usunięciu podróży mapa, wyszukiwarka i album pokazują spójne dane.

## Etap 7. Lokalizacja PL/EN

- [x] Wybrać pierwszy obsługiwany język przeglądarki. Jeśli żaden nie pasuje, użyć angielskiego.
- [x] Udostępnić tryb automatyczny, polski i angielski na stronie głównej, ekranach konta, w prywatnym atlasie oraz ustawieniach demo. Zapamiętać wybór w przeglądarce.
- [x] Przetłumaczyć interfejs, nazwy krajów, 18 historii demo, e-maile i wzór zaproszenia. Zachować oryginalną treść prywatnych wpisów oraz nazwy miejscowości z katalogu.
- [x] Dopasować daty, liczby i odmianę słów. Wyszukiwać kraje po nazwach polskich, angielskich i kodach, również bez znaków diakrytycznych.

**Warunek ukończenia** — użytkownik może po polsku założyć konto, potwierdzić adres, zapisać podróż ze zdjęciem i odzyskać hasło. Zmiana języka zachowuje otwarty widok i wpisane dane. Design Lab i pozostałe prototypy działają po angielsku.

## Etap 8. Statystyki podróży

Zakładkę „Statystyki” można otworzyć z nawigacji lub liczników w prywatnym atlasie. Zobacz [widok na komputerze](docs/screenshots/statistics/1440x900.jpg), [na telefonie](docs/screenshots/statistics/390x844.jpg) i [na małym ekranie](docs/screenshots/statistics/320x568.jpg). Pierwsze wyniki są dostępne po ręcznym zaznaczeniu krajów.

- [x] **Dwie miary odkrywania świata.** Pokazać liczbę i procent odwiedzonych krajów i terytoriów z katalogu (obecnie 239), liczbę pozostałych oraz łączną powierzchnię lądową odwiedzonych krajów w km² i jej udział w lądach atlasu. Wyjaśnić przy wyniku, że liczymy całe terytorium każdego odwiedzonego kraju.
- [x] **Tempo zwiedzania.** Na wykresie słupkowym podzielić kraje odwiedzone w danym roku na pierwsze odnotowane wizyty i powroty. Na wykresie liniowym pokazać, ile różnych krajów znalazło się w atlasie do końca kolejnych lat. Po wyborze roku pokazać pasujące kraje na liście i globusie.
- [x] **Kontynenty.** Pokazać liczbę odwiedzonych kontynentów oraz postęp na każdym z nich jako ułamek i procent krajów z katalogu. Po wyborze kontynentu obrócić globus i pokazać kraje odwiedzone, pozostałe oraz te z listy marzeń.
- [x] **Rekordy.** Wyróżnić rok z największą liczbą odwiedzonych krajów oraz rok z największą liczbą nowych krajów. Pokazać największy i najmniejszy odwiedzony kraj, kraj z wizytami w największej liczbie różnych lat oraz kraj z największą liczbą zapisanych miejsc.
- [x] **Lista marzeń.** Pokazać liczbę planów zrealizowanych i otwartych oraz procent zrealizowanych wśród wszystkich planów. Uwzględnić ponowne otwarcie planu. Osobno pokazać, jaki procent katalogu użytkownik odwiedzi po realizacji pozostałych planów, bez podwójnego liczenia krajów.
- [x] **Powrót do wspomnień.** Ze statystyk przechodzić do podróży, miejsc i zdjęć z wybranego okresu. Po powrocie zachować filtr. Aktualizować liczbę zdjęć po ich dodaniu i usunięciu.
- [ ] **Po etapie 6.** Po edycji lub usunięciu podróży sprawdzić zgodność statystyk z wyszukiwarką i albumem.
- [ ] **Telefony.** Przed zamknięciem etapu sprawdzić na fizycznym iPhonie i Androidzie rozwijanie panelu, wybór roku i kontynentu oraz powrót ze zdjęcia do przefiltrowanych wyników.

### Zasady liczenia

- Korzystać z tych samych danych co globus. Łączyć ręczne oznaczenia i przystanki po kodzie kraju. W danym roku liczyć kraj raz, a pierwszą wizytę ustalać z całej historii przed zastosowaniem filtra. Zgodnie z obecną logiką przypisywać przystanki do roku rozpoczęcia wyjazdu, a przy braku daty rozpoczęcia do roku zakończenia. Filtr roku zmienia liczniki, kontynenty, wspomnienia i globus. Wykresy i rekordy obejmują całą historię, a lista marzeń pokazuje aktualny stan planów.
- Kraje bez znanego roku uwzględniać w podsumowaniu całej historii. Obok wykresów pokazać, ile krajów czeka na uzupełnienie roku, z przejściem do edycji. Odróżnić brak danych od zerowego wyniku, także przy pustej liście marzeń.
- [Powierzchnie lądów](ASSET_CREDITS.md#land-area-estimates) to szacunki z granic Natural Earth 1:10m v5.1.2. Mianownikiem jest suma powierzchni wszystkich pozycji katalogu z Antarktydą, po odjęciu jezior widocznych w danych. Przy niepełnym katalogu ukryć procent i rekordy powierzchni.

**Warunek ukończenia** — użytkownik zaznacza Włochy w 2022 i 2024 roku, dodaje podróż do Włoch i Francji w 2024 roku oraz zaznacza Japonię bez daty. Widzi trzy kraje ogółem, w 2024 roku jeden nowy kraj i jeden powrót, a do końca 2024 roku dwa kraje ze znanym rokiem. Po dopisaniu Japonii roku 2023 wykres rośnie do trzech krajów, a łączna powierzchnia pozostaje bez zmian. Wyniki i listy są dostępne również bez WebGL.

## Etap 9. Wdrożenie i zamknięta beta

1. **Próba na środowisku testowym.** Uruchomić testy interfejsu i API oraz sprawdzić pełną ścieżkę na fizycznym iPhonie i telefonie z Androidem. Przetestować wolne połączenie, ponowienie wysyłki, brak WebGL i zmianę konta.
2. **Ochrona danych.** Przygotować informację o prywatności, usuwanie konta wraz z plikami, kopie bazy i zdjęć. Przećwiczyć odtworzenie przykładowego atlasu z kopii.
3. **Wdrożenie produkcyjne.** Rozszerzyć [obecną procedurę publikacji](deploy/README.md) o API, migracje bazy i kolejkę przetwarzania zdjęć. Sprawdzić możliwość powrotu do poprzedniej wersji bez utraty nowych wpisów. Monitorować błędy zapisu i przesyłania.
4. **Próba z pięcioma osobami.** Zacząć od samego zaproszenia i obserwować, jak uczestnicy docierają do atlasu bez podpowiedzi (etap 2.2). Poprosić o samodzielne dodanie kraju, zapis wyjazdu ze zdjęciem i odnalezienie go po ponownym zalogowaniu. Sprawdzić, jak uczestnicy interpretują oba procenty i czy potrafią odnaleźć na globusie kraje odwiedzone po raz pierwszy w wybranym roku. Zebrać trudności i poprawić błędy blokujące te zadania.
5. **Otwarcie bety dla 30–50 osób.** Rozszerzyć grupę po udanej próbie. Wstrzymać kolejne zaproszenia w razie utraty danych lub dostępu do cudzych wspomnień.

**MVP jest gotowe**, gdy obie ścieżki działają na produkcji, użytkownicy mogą wrócić do własnych danych na innym urządzeniu, a zespół potrafi odtworzyć atlas z kopii. Uczestnicy mają dostęp do usuwania konta i zgłaszania problemów.

### Jak ocenimy betę

Poniższe wartości to hipotezy do sprawdzenia. Dla małej grupy zapiszmy też liczbę osób i powody rezygnacji. Do pomiaru wystarczą identyfikator testowy, rodzaj zdarzenia i czas. Pomijamy treść wspomnień, nazwy miejsc i zdjęcia.

Dla etapu 2.2 zanotować, ile zaproszonych osób najpierw próbuje się zalogować, ile zmienia formularz po nieudanej próbie i ile samodzielnie otwiera atlas. Porównać wyniki kolejnych grup, podając też liczebność każdej grupy. W pierwszej próbie zakładamy, że co najmniej 4 z 5 osób od razu wybiorą właściwy formularz, a wszystkie samodzielnie otworzą atlas.

| Pytanie | Proponowany cel |
| --- | --- |
| Czy użytkownicy zaczynają zapełniać globus? | 70% nowych kont ma co najmniej jeden odwiedzony kraj w pierwszej sesji, z oznaczenia lub podróży |
| Czy łatwo stworzyć pierwszą pamiątkę? | 50% nowych kont zapisuje podróż ze zdjęciem w pierwszej sesji. Mediana czasu od pierwszego logowania do takiego zapisu wynosi do 2 minut w tej grupie |
| Czy użytkownicy chcą dodawać kolejne wyjazdy? | 30% nowych kont ma co najmniej dwie podróże w ciągu 7 dni |
| Czy wracają do wspomnień? | 20% nowych użytkowników otwiera atlas ponownie w dniach 1–7 po rejestracji |

### Kontrola zdjęć i atlasu na telefonach przed betą

- [ ] **Etap 5** — Potwierdzić na fizycznym iPhonie i Androidzie wybór zdjęć z biblioteki, odczyt na komputerze i czas do pierwszego zapisu.
- [ ] **Etap 5.1** — Sprawdzić import z fizycznego iPhone’a i Androida, odczyt na komputerze oraz czas od logowania do pierwszego zapisu. Powtórzyć próbę z 200 zdjęciami.
- [ ] **Etap 5.2** — Sprawdzić oryginalne zdjęcie z 17 grudnia 2026 na Androidzie. Porównać galerię, Zdjęcia Google i plik z DCIM/Camera w Chrome i Samsung Internet, a następnie oryginał na komputerze. Na iPhonie sprawdzić w Safari JPEG i HEIC.
- [ ] **Etap 5.3** — Sprawdzić przewijanie i klawiaturę ekranową na fizycznych telefonach w Chrome, Samsung Internet i Safari.
- [ ] **Etap 5.4** — Sprawdzić gesty, obrót ekranu i klawiaturę na fizycznych telefonach z Androidem i iOS.

## Po MVP — opcjonalne funkcjonalności

Kolejność warto ustalić po obserwacji bety. Jeśli użytkownicy kończą na zaznaczeniu krajów, najpierw sprawdźmy, co utrudnia dodanie zdjęć. Jeśli tworzą albumy i chcą je komuś pokazać, zacznijmy od udostępniania.

| Priorytet | Funkcja | Pierwsza użyteczna wersja |
| --- | --- | --- |
| Wysoki | Udostępnianie jednej podróży | Link do podglądu bez konta, wybór widocznych zdjęć i miejsc, możliwość wyłączenia linku |
| Wysoki | Eksport własnego archiwum | Pobranie zdjęć i dziennika z datami, opisami i współrzędnymi w jednym archiwum |
| Średni | Wspólny formularz z adresem e-mail | Po potwierdzeniu dostępu do skrzynki skierować użytkownika do logowania lub rejestracji, bez wcześniejszego ujawniania istnienia konta |
| Średni | Logowanie linkiem bez hasła | Przy pierwszym użyciu linku z wiadomości utworzyć konto, przy kolejnych logować do atlasu. Sprawdzić czas dostarczania wiadomości i obsługę wygasłych linków |
| Średni | Logowanie przez Google lub Apple | Skrócić rejestrację i umożliwić powiązanie z istniejącym kontem |
| Średni | Rocznice podróży | Opcjonalne przypomnienie ze zdjęciem i odnośnikiem do wspomnienia |
| Średni | Planowanie podróży | Zapisać przyszły wyjazd z opisem, proponowanymi datami i uporządkowanymi miejscami. Po powrocie przekształcić plan w odbytą podróż |
| Średni | Import GPX | Pokazać zarejestrowany ślad, dystans i profil wysokości dla wycieczek pieszych lub rowerowych |
| Średni | Film z podróży | Wyeksportować odtwarzanie trasy z wybranymi zdjęciami do krótkiego wideo |
| Późniejszy | Wspólny album | Zaprosić współpodróżnika do dodawania zdjęć i notatek do wybranego wyjazdu |
| Późniejszy | Publiczny atlas | Udostępnić wybrane podróże pod własnym adresem z podglądem tego, co zobaczą inni |
| Późniejszy | Praca bez internetu | Zapisać wpis w podróży i zsynchronizować go po odzyskaniu połączenia |

### Rozwój statystyk po MVP

Poniższe pomysły rozwijają etap 8. Po becie warto wybrać te, do których użytkownicy najchętniej wracają. Przy każdym wskaźniku pokazać, z jakich wpisów wynika i jakich danych brakuje.

#### Historia podróży i plany

- **Atlas w czasie.** Suwakiem odtwarzać stan globusa na koniec każdego roku razem z licznikami i wykresami. Pozwolić przełączyć się między przyrostem atlasu a wizytami tylko w wybranym roku.
- **Rytm odkrywania.** Pokazać liczbę lat z wizytami, średnią liczbę nowych krajów rocznie, najdłuższą serię lat z nowym krajem, ostatni nowy kierunek i najdłuższą przerwę między wizytami w tym samym kraju. Ustalić, jak w średniej traktować lata bez wpisów i trwający rok. Czas od pierwszej wizyty w ostatnio odkrytym kraju podawać w dniach tylko przy znanej dacie.
- **Kontynenty i regiony.** Dodać udział powierzchni lądów, pierwszy i ostatni odwiedzony kraj oraz liczbę podróży i miejsc na kontynencie. Rozważyć mniejsze regiony, np. Bałkany, Karaiby i Azję Południowo-Wschodnią. Opisać zasady przypisania krajów leżących na kilku kontynentach.
- **Od marzenia do wyjazdu.** Pokazać kontynent z największą liczbą planów, najdłużej oczekujący kierunek i średni czas od dodania planu do wizyty. Sprawdzić dostępność obu dat i ustalić, jak liczyć ponownie otwarte plany. Na globusie dać podgląd atlasu po realizacji listy.

#### Styl podróżowania i rekordy

- **Odkrywanie i powroty.** Pokazać udział pierwszych wizyt i powrotów wśród wszystkich par kraj–rok. Porównać częstotliwość wyjazdów oraz udział podróży po jednym i wielu krajach.
- **Kalendarz podróży.** Pokazać wyjazdy według miesięcy i pór roku, średnią i maksymalną długość wyjazdu, udział krótkich i długich podróży oraz liczbę i procent dni roku w podróży. Uzgodnić progi długości i definicję pór roku. Dni liczyć raz przy nakładających się wyjazdach, dzielić je na granicy lat i wskazać wyjazdy bez daty zakończenia.
- **Rekordy tras.** Wyróżnić podróże z największą liczbą krajów i miejsc. Zaznaczyć na globusie skrajne miejsca w czterech kierunkach świata, parę najbardziej oddalonych miejsc i najdalszy punkt od domu. Ustalić sposób prezentacji długości geograficznej przy południku 180°.
- **Dystans.** Oszacować długość trasy po powierzchni Ziemi między kolejnymi przystankami. Pokazać sumę, średnią na podróż, najdłuższy odcinek, liczbę okrążeń Ziemi i odpowiednik części drogi na Księżyc. Rozważyć opcjonalny punkt domowy i wybór, czy doliczać wyjazd i powrót. Odróżnić szacunek od dystansu ze śladu GPX.

#### Pamiątki i osiągnięcia

- **Stemple paszportowe.** Pokazać najbliższy kamień milowy i brakujący postęp. Pomysły na stemple obejmują pierwszy kraj, 10, 25, 50 i 100 krajów, wszystkie kontynenty, miejsca po obu stronach równika lub za kołem podbiegunowym, dystans równy obwodowi Ziemi i wizyty w jednym kraju w pięciu różnych latach. Odznaki geograficzne oprzeć na współrzędnych miejsc. Ustalić, co dzieje się ze stemplem po korekcie historii.
- **Globemory Wrapped.** Złożyć prywatne podsumowanie roku z animowanym globusem, zdjęciami i rekordami. Uwzględnić nowe kraje i powroty, podróże, miejsca, dni, zdjęcia, szacowany dystans i najaktywniejszy miesiąc. Dostosować historię do dostępnych danych, także bez zdjęć. W ramach udostępniania umożliwić wybór treści, podgląd i zapis pionowej grafiki do relacji.

#### Pomysły do sprawdzenia na prototypie

| Pomysł | Co warto sprawdzić |
| --- | --- |
| Siatka odwiedzonych miejsc | Podzielić globus na komórki o zbliżonej powierzchni, np. 100 km². Pokolorować komórki z zapisanymi miejscami i policzyć udział ich części lądowej w lądach Ziemi. Sprawdzić wpływ rozmiaru komórek i wyjaśnić, że wynik opisuje rozmieszczenie wpisów, a faktycznie przebyty obszar pozostaje nieznany |
| Geograficzny środek podróży | Pokazać na globusie, jak środek odwiedzonych miejsc przesuwał się przez lata. Porównać wynik dla unikalnych miejsc i dla wszystkich wizyt. Uwzględnić kulistość Ziemi |
| Udział ludności świata | Pokazać, jaka część ludności świata mieszka w odwiedzonych krajach. Wybrać źródło i wspólny rok danych dla krajów i świata, unikając podwójnego liczenia terytoriów zależnych |
