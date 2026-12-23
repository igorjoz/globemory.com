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
- [ ] **9. Wyszukiwanie i dodawanie miejsc** — znaleźć park lub atrakcję i wskazać własne miejsce na mapie.
- [ ] **10. Zamknięta beta** — korzystać z aplikacji na własnym koncie poza środowiskiem testowym.
- [x] **11. Przestrzeń i kompozycja atlasu** — lepiej wykorzystać dostępną przestrzeń ekranu, zachowując centralną rolę globusa.
- [ ] **12. Przewijanie i ergonomia panelu** — zapewnić naturalną nawigację i przewijanie bez konfliktów pomiędzy stroną, mapą oraz panelem.
- [x] **13. Legenda kartograficzna** — wyjaśnić znaczenie kolorów, znaczników i sposobu prezentowania historii wizyt.
- [x] **14. Pełnoekranowa eksploracja** — umożliwić swobodne odkrywanie własnego atlasu bez dominującego interfejsu.
- [x] **15. Żywa strona główna** — zaprezentować ideę Globemory poprzez animowaną demonstrację atlasu.

Etapy 11–15 dopracowują UI/UX przed otwarciem zamkniętej bety dla 30–50 osób.

Etapy 1–2 tworzą podstawę obu ścieżek. Po etapie 3 można przetestować szybkie zaznaczanie krajów. Po etapie 5.1 można przeprowadzić pierwszy pełny test ze zdjęciami na kontach testowych. Etapy 6–10 przygotowują aplikację do przyjęcia prywatnych danych uczestników bety.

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

## Etap 9. Wyszukiwanie i dodawanie miejsc

**Stan prac** — [wyszukiwarka](docs/screenshots/place-search/390x844.jpg) i [pinezka](docs/screenshots/place-pin/1440x900.jpg) są dostępne w edytorze. [Procedura budowy i publikacji katalogu](deploy/README.md#stage-9-place-catalog) obejmuje oba źródła. Próba regionalna w osobnym schemacie PostgreSQL objęła 47 665 miejsc w Wenezueli. Import połączył 901 rekordów i pozostawił 19 niejednoznacznych dopasowań do sprawdzenia. Wszystkie cztery zapytania z warunku ukończenia przeszły na danych regionalnych.

**Weryfikacja lokalna** — Playwright potwierdził zapis, ponowne otwarcie i przesunięcie własnej pinezki w widokach 390 × 844 i 1440 × 900 na testowym katalogu. Dla regionalnego katalogu pięciu klientów wykonało łącznie po 25 prób na scenariusz. P95 wyniosło 80 ms dla prefiksu, 94 ms dla literówki i 1027 ms dla partii 100 punktów GPS. Przełączenie i wycofanie wersji katalogu sprawdzono w izolowanych schematach na danych testowych.

### 9.1. Rozszerzenie katalogu GeoNames

- [ ] Z pełnego zbioru `allCountries.zip` importować miejscowości, w tym małe osady, oraz wybrane obiekty geograficzne i turystyczne. Uwzględnić parki miejskie i narodowe, rezerwaty, góry, wyspy, jeziora, wodospady, plaże i zabytki. Zachować typ, źródło, identyfikator i wielojęzyczne nazwy miejsca.
- [x] Wyszukiwać po początku dowolnego słowa nazwy, uwzględniać literówki oraz pozwolić dopisać miasto lub kraj. W kolejności wyników uwzględnić trafność nazwy, typ obiektu i preferowany kraj, aby miejsca bez mieszkańców łatwo było znaleźć.
- [x] Pokazać ikonę, typ miejsca po polsku lub angielsku, nazwę, region i kraj. Przy imporcie zdjęć z GPS proponować również pobliskie atrakcje.
- [ ] Po aktualizacji katalogu sprawdzić, czy istniejące podróże zachowały nazwy, współrzędne i powiązania z miejscami.

### 9.2. Uzupełnienie katalogu danymi OpenStreetMap

- [ ] Uzupełnić brakujące atrakcje, zabytki, muzea, punkty widokowe i lokalne parki. Uwzględnić nazwy oficjalne i potoczne.
- [ ] Łączyć nazwy tego samego obiektu z obu źródeł, aby pokazywać jeden wynik i liczyć miejsce raz w statystykach.

### 9.3. Własne miejsce na mapie

- [x] W edytorze podróży umożliwić ustawienie i przesunięcie pinezki na mapie, także gdy wyszukiwarka nie zwróci wyników. Uzupełnić współrzędne z pinezki i pozwolić użytkownikowi podać nazwę oraz wybrać kraj.
- [ ] Sprawdzić na telefonie i komputerze zapis i edycję własnego miejsca. Zachować możliwość ręcznego wpisania współrzędnych.

### 9.4. Odbiór pełnego katalogu

- [ ] Zbudować globalny katalog, zweryfikować raport dopasowań i powiązania istniejących podróży oraz zmierzyć rozmiar, czas importu i zużycie pamięci.
- [ ] Zmierzyć p95 przy pięciu równoczesnych klientach. Cele wynoszą 200 ms dla prefiksów, 400 ms dla literówek i 2 s dla 100 punktów GPS.
- [ ] Sprawdzić przełączenie i przywrócenie wersji katalogu na środowisku testowym oraz zapis i edycję na fizycznych urządzeniach.

### 9.5. Globalny katalog miejsc — automatyczny import regionalny

Połączyć globalny GeoNames z regionalnymi wyciągami OpenStreetMap z [Geofabrik](https://download.geofabrik.de/). Przetwarzać po jednym regionie, aby na VPS nie trzeba było przechowywać całego pliku OSM Planet. Import regionalny ogranicza szczytowe zajęcie dysku. Łączny transfer dla całego świata nadal może być duży. Wyszukiwanie i dopasowanie zdjęć GPS pozostają lokalne.

**Pilotaż Polski z 20 grudnia 2026** — [procedura importu i wycofania](deploy/README.md#regional-release-for-poland). Wersja `ab523f06d40596f3` zawiera 134 760 miejsc, w tym 47 719 miejscowości. Zachowano wszystkie 3 870 poprzednich identyfikatorów GeoNames. Pliki OSM dla 16 województw miały łącznie 2,17 GB, największy 304 MB. Po filtracji zostało 21,4 MB. Pobieranie i filtrowanie trwało ok. 7 min 47 s przy szczytowym RSS procesu 2,02 GiB. Osobny polski katalog z indeksami zajął 130 MiB w PostgreSQL.

- [x] Połączyć polskie dane GeoNames z 85 866 źródłami OSM. Pominięto 2 217 powtórzeń między wyciągami, a 2 362 obiekty połączono z istniejącymi wpisami. Ponowny import z pamięci podręcznej dał identyczny rejestr identyfikatorów. Wycofanie w bazie deweloperskiej odtworzyło poprzedni katalog.
- [x] Sprawdzić wyszukiwanie m.in. Łodzi, Białowieży, Łazienek Królewskich w Warszawie, Wawelu i Morskiego Oka. W bazie deweloperskiej z dotychczasowym katalogiem świata i rozszerzoną Polską pięciu klientów uzyskało p95 równe 97 ms dla prefiksu, 362 ms dla literówki i 1 680 ms dla 100 punktów GPS w Warszawie. To pomiar dla pilotażu.
- [ ] Przejrzeć 41 niejednoznacznych dopasowań z `review.csv` i 4 pominięte geometrie. Zweryfikować punkty przy granicy kraju oraz trafność przypisania najbliższej miejscowości.

**Czechy i Słowacja, 20 grudnia 2026** — [procedura wdrożenia](deploy/README.md#czechia-and-slovakia). Każdy kraj ma oddzielny rejestr identyfikatorów i kopię poprzednich wpisów.

| Kraj | Wersja | Miejsca przed importem | Miejsca po imporcie | Parki narodowe | Katalog z indeksami |
|---|---|---:|---:|---:|---:|
| Czechy | `3cf5d1fa8b9401a2` | 2 781 | 65 746 | 4 | 61 MiB |
| Słowacja | `9430a30d454b51e0` | 873 | 33 809 | 9 | 32 MiB |

- [x] Wznowić import Czech od dziesiątego wyciągu. Połączyć podzielone obrysy z sąsiednich wyciągów. Odtworzono 20 geometrii, w tym park Šumava. Sprawdzić jeden identyfikator Mostu Karola dla nazw w trzech językach oraz wyszukiwanie i GPS w Pradze i Bratysławie.
- [ ] Przejrzeć 6 niejednoznacznych dopasowań w Czechach i 71 na Słowacji w raportach `review.csv`. Sprawdzić 8 niekompletnych czeskich obrysów, które pozostały po łączeniu wyciągów.

**Kolejność dalszych prac** — przed budową globalną sprawdzić pojemność i wykonać pomiary z punktu 9.4.

- [ ] Z [indeksu Geofabrik](https://download.geofabrik.de/index-v1-nogeom.json) wybrać kraje i mniejsze regiony. Preferować pliki do 1 GB. Sprawdzić pokrycie terytoriów i unikać pobierania jednocześnie regionu nadrzędnego i jego części.
- [ ] Zoptymalizować PostgreSQL. Usunąć powtarzające się aliasy, ograniczyć powielanie nazw regionów i zmierzyć rozmiar indeksów. Dla obiektów powierzchniowych zapisywać reprezentatywny punkt wewnątrz obiektu.
- [ ] Pobierać, filtrować i zapisywać każdy region osobno. Zachować pozostałe regiony i istniejące podróże. Usuwać pliki robocze po sprawdzeniu i zatwierdzeniu zapisu.
- [ ] Łączyć obiekty z nakładających się wyciągów według typu i identyfikatora OSM. Przy dopasowaniu do GeoNames uwzględniać identyfikatory źródłowe, Wikidata, nazwy, kategorię i położenie. Zachować stabilne `placeId` i raportować niejednoznaczne dopasowania.
- [ ] Zapisywać wersję danych i postęp dla każdego regionu. Sprawdzić wznowienie po przerwaniu importu oraz ponowne przetworzenie regionu bez duplikatów.
- [ ] Ograniczyć zużycie CPU i pamięci, uruchamiać import poza godzinami największego ruchu i kontrolować wolne miejsce przed pobraniem oraz w trakcie zapisu. Wstrzymać pracę, zanim naruszona zostanie rezerwa dysku.

- [x] Szwajcaria została opublikowana 21 grudnia 2026. Partia `f85a8e749bf03fc9` zawiera 44 301 miejsc, w tym 1 901 dotychczasowych. Połączono 5 366 źródeł OSM, a 61 niejednoznacznych pozostawiono do oceny. Sprawdzono wyszukiwanie i GPS dla CHE, POL, CZE i SVK oraz wycofanie na kopii.
- [x] 21 grudnia 2026 zakończono [import czterech krajów](deploy/README.md#switzerland-germany-united-kingdom-and-united-states) na dotychczasowym schemacie. Po Szwajcarii opublikowano Niemcy (349 533 miejsca), Wielką Brytanię z Irlandią Północną (157 479) oraz USA (814 203). Łącznie 1 788 465 miejsc na świecie. Pięć tabel katalogu z indeksami zajmuje 2 014 MiB. Pozostało 29,14 GiB wolnego miejsca. Przetestowano wycofanie na kopii oraz wyszukiwanie i GPS dla siedmiu krajów na produkcji.
- [ ] Zweryfikować przypisanie dziesięciu obiektów na wybrzeżu zapisanych w POL i powtórzonych w DEU, w tym Kap Arkona. Sprawdzić prezentację bliskich wyników o tej samej nazwie i różnych kategoriach (Statua Wolności). Uzupełnić 21 niekompletnych obszarów międzyregionalnych w DE, GB i US.

**Próba regionalna**

| Kraj | Co sprawdzić |
|---|---|
| Wenezuela | Powtórzyć wyszukiwanie obu parków z warunku ukończenia etapu 9. |
| Polska | Sprawdzić polskie znaki, małe miejscowości i duplikaty na granicach województw. |
| Włochy | Wyszukać zabytki i potwierdzić zachowanie zapisanej trasy Mediolan – Como – Bellagio. |
| Islandia | Sprawdzić wodospady, wulkany i inne obiekty przyrodnicze. |
| Japonia | Wyszukać te same miejsca po nazwach japońskich i zapisanych alfabetem łacińskim. |

**Wstępny budżet VPS** — przy 21,1 GiB wolnego miejsca w chwili pomiaru przyjąć jako cele 5 GiB na katalog z indeksami, 1 GiB na pobrany region, 3 GiB na pliki robocze i operacje PostgreSQL oraz 8 GiB rezerwy. Pozostałe 4,1 GiB współdzielą zdjęcia i inne usługi. Zweryfikować te założenia przed importem globalnym.

- [ ] Dla każdego kraju zmierzyć transfer, czas, szczytowe zajęcie dysku i pamięci, liczbę miejsc, połączeń i niejednoznacznych dopasowań oraz przyrost bazy z indeksami. Oszacować rozmiar katalogu światowego i maksymalne zapotrzebowanie na dysk podczas aktualizacji.
- [ ] Uruchomić import globalny po potwierdzeniu, że budowa, aktualizacja i wycofanie zmian zachowają rezerwę dysku. Jeśli pomiary przekroczą budżet, przenieść przetwarzanie poza VPS i ponownie sprawdzić pojemność na gotowy katalog.
- [ ] Przygotować kwartalne odświeżanie GeoNames i OSM oraz aktualizację wybranego kraju na żądanie. Sprawdzić wycofanie błędnej partii bez utrzymywania dwóch pełnych kopii katalogu na VPS. Opisać procedurę w instrukcji wdrożenia.

#### Europa i obie Ameryki — 22 grudnia 2026

- [x] [49 paczek europejskich](docs/europe-audit.json) po korekcie granic zawiera 2 407 549 miejsc. Zachowano 192 brakujące wpisy GeoNames i wyłączono 2 296 źródeł OSM opublikowanych wcześniej w innych krajach. Kontrola identyfikatorów względem bieżącej produkcji oraz między paczkami wykazała zero konfliktów. W izolowanych schematach PostgreSQL sprawdzono 294 punkty GPS i tyle samo zapytań tekstowych. W 292 wynikach znaleziono oczekiwany identyfikator, a dla nazw „озеро Моховое” i „Långskär” wszystkie miejsca w pierwszej dwunastce miały pasującą nazwę lub alias.
- [x] [22 grudnia opublikowano 49 partii](docs/europe-publication.json). Zastąpiono 79 633 wpisy przez 2 407 549 miejsc. Produkcja zawiera 4 116 381 miejsc. Sprawdzono każdą partię po przełączeniu oraz zgodność nazw, źródeł i powiązań słów C+3. Zachowano osobne identyfikatory dla 1 254 niejednoznacznych dopasowań. Pominięto 24 niepełne geometrie w wyciągach. Skorygowano kraj 2 214 miejsc bez zmiany ich ID. Dla 45 kolidujących źródeł zachowano poprzednią przynależność ze względu na GeoNames, niezgodność źródeł lub bliskość granicy.
- [ ] Przy kolejnych aktualizacjach uwzględnić przeniesione identyfikatory z europe_ownership.original, zgodnie z [procedurą odtwarzania](deploy/README.md#european-publication-and-ownership-corrections).
- [x] [Pobrano i sprawdzono dane obu Ameryk](docs/americas-downloads.json) dla 56 krajów i terytoriów. Wykorzystano 52 istniejące części USA i pobrano 78 kolejnych części OSM. Oprócz wyciągów miejsc zapisano krajowe archiwa GeoNames i aliasów. [Instrukcja weryfikacji](deploy/README.md#europe-and-americas-regional-batches).
- [x] 23 grudnia przygotowano [56 paczek PostgreSQL obu Ameryk](docs/americas-postgresql.json). Archiwum `.cache/places/americas-postgresql.tar` zawiera 52 paczki krajowe, w tym kopię USA, i cztery uzupełnienia. Wszystkie przeszły próbę w bazie deweloperskiej, 336 testów tekstowych i 336 GPS.
- [x] 23 grudnia opublikowano 51 paczek krajowych i scalono GF, GP, MQ i BQ z katalogami Francji i Holandii. Zachowano 81 istniejących miejsc i ich aliasy. Zweryfikowano 1 613 niejednoznacznych dopasowań. Z 14 niepełnych geometrii odtworzono 11 do kontroli granic, trzy pominięto. Spośród 660 źródeł z USA przeniesiono 613 powiązanych z 610 miejscami do Kanady i Meksyku. Wszystkie wcześniejsze identyfikatory źródeł zachowano. Katalog liczy 5 432 946 miejsc. [Wyniki kontroli](docs/americas-release.json).
- [x] 23 grudnia [pobrano i sprawdzono 76 zestawów dla Azji i Oceanii](docs/asia-oceania-downloads.json), obejmujących 133 wyciągi OSM oraz dane i aliasy GeoNames. Wykorzystano wcześniejsze pokrycie Rosji, Turcji, Cypru i Kaukazu.
- [x] 23 grudnia przygotowano [78 paczek PostgreSQL dla Azji i Oceanii](docs/asia-oceania-postgresql.json) zawierających 3 722 448 miejsc. W bazie deweloperskiej sprawdzono 468 zapytań tekstowych i 468 GPS. W Jemenie jedna nazwa odpowiadała 58 miejscom. Zachowano 14 dotychczasowych wpisów i 620 niejednoznacznych dopasowań jako osobne miejsca. [Raport kontroli granic](docs/asia-oceania-frontiers.json).
- [x] [Sprawdzono 63 pozostałe zestawy regionalne](docs/remaining-downloads.json), w tym Afrykę, Antarktydę i terytoria zależne. Wykorzystano ponownie wyciąg Svalbardu i Jan Mayen z pakietu Norwegii.
- [x] 23 grudnia [opublikowano Azję i Oceanię](docs/asia-oceania-release.json). Po scaleniu 72 paczek krajowych i sześciu uzupełnień katalog urósł z 5 432 946 do 9 096 520 miejsc. Zgodność z C+3 i powiązania źródeł sprawdzono w całym katalogu. Z dziesięciu niepełnych geometrii sześć odtworzono i potwierdzono we właściwych krajach. Cztery australijskie obszary morskie pozostały bez pełnej geometrii.
- [x] [Audyt zajętości VPS przed ostatnią publikacją](docs/storage-audit-2026-12-23.md). Po uwzględnieniu wspólnych identyfikatorów prognoza wynosi 9 768 961 miejsc. Kopia produkcji w formacie pg_dump -Fc zajmuje około 1,04 GiB.
- [x] [Weryfikacja przed publikacją świata](docs/world-baseline.md). Odzyskano 0,96 GiB, zweryfikowano pełną kopię produkcji i porównano warianty wyszukiwarki przy 9 096 520 miejscach. Przećwiczono scalenie pięciu uzupełnień i jego wycofanie w izolacji.
- [x] Po zwolnieniu miejsca ponownie zweryfikowano sumę kontrolną kopii, archiwum i migawkę przypisań źródeł. Przed startem było wolne 10,34 GiB przy rezerwie 8 GiB.
- [x] [Publikacja świata i globalne testy](docs/world-release.json). Katalog obejmuje 9 768 961 miejsc w 240 regionach. W próbie po jednym miejscu na region wszystkie nazwy dały właściwy pierwszy wynik i wszystkie punkty GPS zostały rozpoznane.
- [x] [Analiza opóźnień, wdrożenie i audyt miejsca](docs/catalog-performance.md). Mediana p95 po rozgrzewce wynosi 55 ms dla prefiksów, 102 ms dla literówek i 244 ms dla 100 punktów GPS.
- [ ] Skrócić pierwsze wyszukanie literówki przy remisie GiST bez zmian składu ani kolejności wyników. W próbie bez rozgrzewki p95 wyniosło 2641 ms. Eksperyment z GiST siglen 64 odrzucono.
- [x] [Próba zapisu wyłącznie w C+3](docs/c3-only-rehearsal.md) na wydzielonym zbiorze do 84 602 miejsc. Sprawdzono zgodność całego katalogu w odczycie, a na kopii import, awarie, wyszukiwanie i powrót do podwójnego zapisu.
- [x] [Procedury zapisu C+3](docs/c3-writer-tests.md). Zweryfikowano importy, uzupełnienia, globalną wymianę na danych testowych, odtwarzanie i pomiary na próbce. Eksport całej bazy odczytano strumieniowo bez utrwalenia kopii.
- [x] [Przejście na wyłączny zapis C+3 na produkcji](docs/c3-cutover.md). 23 grudnia 2026 wykonano lokalną kopię bazy i porównano trzy pełne zbiory danych przed wycofaniem dotychczasowych tabel. Baza zmalała o 7,00 GiB. Po uwzględnieniu kopii na tym samym dysku przybyło 5,91 GiB wolnego miejsca.
- [ ] Przy dostępnej niezależnej przestrzeni odtworzyć pełną bazę na osobnym środowisku i zmierzyć aktualizację największego regionu. Poprzednie próby odtworzenia i aktualizacji były ograniczone do próbki.
- [ ] Zmierzyć wydajność wyszukiwania na kopii powiększonego katalogu.
- [x] [Przygotowano 63 paczki PostgreSQL pozostałych regionów](docs/remaining-postgresql.json) dla 687 799 miejsc. Wszystkie 378 testów nazw i 378 prób GPS zakończyło się pomyślnie. Zachowano pięć starszych wpisów GeoNames i mapowania 1 612 norweskich źródeł OSM. [Kontrola niejednoznacznych dopasowań](docs/remaining-frontiers.json).
- [x] Opublikowano 58 paczek regionalnych i scalono pięć uzupełnień z Norwegią, Francją i Wielką Brytanią. Przeniesiono 127 miejsc z Wysp Kokosowych i Wyspy Bożego Narodzenia z AUS do IOA. Potwierdzono zgodność 10 191 359 powiązań źródeł, miejsc i regionów oraz zgodność nazw, tokenów i źródeł z C+3.

### 9.6. Optymalizacja katalogu miejsc

- [x] 21 grudnia 2026 porównano warianty A–D na kopiach 464 639 miejsc. [Raport i rekomendacja](docs/catalog-optimization.md) zawierają wyniki 1 049 zapytań tekstowych, testów GPS, 4 500 pomiarów wydajności oraz aktualizacji i wycofania Słowacji.
- [x] Wariant C zajmuje 512,5 MiB wobec 632,1 MiB po świeżej budowie referencji. Spełnił cele szybkości dla badanych scenariuszy. Wariant D zajmuje 479,4 MiB, ale spowalnia prefiksy ponad ustalony próg.
- [x] [Porównano trzy warianty C+](docs/catalog-plus.md) w 4 800 pomiarach. C+3 zachował 1 049 odpowiedzi, testy GPS i zgodność po przywróceniu Słowacji. Uzyskał p95 44,1 ms dla mieszanych literówek przy szacowanym rozmiarze 516,1 MiB.
- [x] Zaakceptowano wariant C+3 do wdrożenia.
- [x] 21 grudnia 2026 przełączono produkcję na C+3 dla 1 788 465 miejsc. [Pomiary i procedura powrotu](docs/catalog-c3.md). Sprawdzono 1 071 zapytań tekstowych, 500 punktów GPS oraz wycofanie regionalne na kopii.
- [x] Przełączono regionalne i globalne procedury zapisu na C+3. Dawne tabele publiczne zastąpiono widokami. Próbę odbudowy poprzedniej struktury wykonano na odizolowanym zbiorze.

**Warunek ukończenia etapu 9** — użytkownik znajduje Parque Nacional Canaima po wpisaniu „Canaima”, „Caniama” lub „Canaima Venezuela” oraz park w Caracas po wpisaniu „Parque del Este Caracas”. Dodaje oba parki do podróży i wskazuje pinezką trzeci przystanek spoza katalogu. Po ponownym otwarciu podróży widzi trzy miejsca z właściwymi nazwami i położeniem.

## Etap 10. Wdrożenie i zamknięta beta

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

## Etap 11. Przestrzeń i kompozycja atlasu

- [x] Porównać Refined Balance, Globe First i Adaptive Atlas. Dopasować mapę i szerokość panelu do treści.
- [x] Porównać listę krajów od 320 × 568 do 2560 × 1440. Przejść ścieżki albumu, statystyk i edycji w testach przeglądarkowych.

**Warunek ukończenia** — Globus rośnie na dużych ekranach, a wszystkie akcje pozostają dostępne. [Porównania i weryfikacja](docs/screenshots/refinement/README.md).

## Etap 12. Przewijanie i ergonomia panelu

- [x] Zapewnić jeden obszar przewijania treści i dopasować paski do obu motywów. Zachować pozycję po powrocie.
- [x] Sprawdzić dostęp do ostatniego wpisu, powrót z podróży i statystyk, panel z etapu 5.4 oraz zmianę orientacji w Chromium.
- [ ] Przed betą sprawdzić przewijanie touchpadem i dotykiem, paski Firefox i Safari, klawiaturę ekranową i zmienną wysokość przeglądarki na fizycznych telefonach.

**Warunek ukończenia** — Mapa pozostaje stabilna, strona i panel nie przewijają się równocześnie. [Porównania i weryfikacja](docs/screenshots/refinement/README.md).

## Etap 13. Legenda kartograficzna

- [x] Porównać legendę kompaktową, rozwijaną i skalę. Użyć progów mapy, opisów PL/EN i oznaczeń planów.
- [x] Sprawdzić lata graniczne, brak daty, filtry, listę marzeń, oba motywy i klawiaturę.

**Warunek ukończenia** — Opis odpowiada aktywnym warstwom i jest zrozumiały bez rozpoznawania barw. [Porównania i weryfikacja](docs/screenshots/refinement/README.md).

## Etap 14. Pełnoekranowa eksploracja

- [x] Ukryć panel, udostępnić podgląd, legendę i powrót. Obsłużyć opcjonalny pełny ekran przeglądarki.
- [x] Wielokrotnie wejść i wyjść także przez Escape. Porównać kamerę, canvas, filtry, fokus i położenie panelu.

**Warunek ukończenia** — Kontekst i instancja mapy pozostają zachowane również na telefonie. [Porównania i weryfikacja](docs/screenshots/refinement/README.md).

## Etap 15. Żywa strona główna

- [x] Porównać trzy sekwencje kolorowania i polaroidów z publicznego demo. Zatrzymać ruch przy interakcji.
- [x] Sprawdzić wszystkie fazy, opóźnienie ładowania mapy, ograniczony ruch, brak WebGL i przejście do atlasu.

**Warunek ukończenia** — Widać związek podróży ze zdjęciami i kolorem krajów. Przyciski działają od początku, a dane demo pozostają osobne. [Porównania i weryfikacja](docs/screenshots/refinement/README.md).

## Po MVP — opcjonalne funkcjonalności

Kolejność warto ustalić po obserwacji bety. Jeśli użytkownicy kończą na zaznaczeniu krajów, najpierw sprawdźmy, co utrudnia dodanie zdjęć. Jeśli tworzą albumy i chcą je komuś pokazać, zacznijmy od udostępniania.

| Priorytet | Funkcja | Pierwsza użyteczna wersja |
| --- | --- | --- |
| Wysoki | Udostępnianie jednej podróży | Link do podglądu bez konta, wybór widocznych zdjęć i miejsc, możliwość wyłączenia linku. Wybrać też daty i opisy, przygotować podgląd linku. |
| Wysoki | Eksport własnego archiwum | Pobranie zdjęć i dziennika z datami, opisami i współrzędnymi w jednym archiwum |
| Średni | Wspólny formularz z adresem e-mail | Po potwierdzeniu dostępu do skrzynki skierować użytkownika do logowania lub rejestracji, bez wcześniejszego ujawniania istnienia konta |
| Średni | Logowanie linkiem bez hasła | Przy pierwszym użyciu linku z wiadomości utworzyć konto, przy kolejnych logować do atlasu. Sprawdzić czas dostarczania wiadomości i obsługę wygasłych linków |
| Średni | Logowanie przez Google lub Apple | Skrócić rejestrację i umożliwić powiązanie z istniejącym kontem |
| Średni | Rocznice podróży | Opcjonalne przypomnienie ze zdjęciem i odnośnikiem do wspomnienia |
| Średni | Planowanie podróży | Zapisać przyszły wyjazd z opisem, proponowanymi datami i uporządkowanymi miejscami. Po powrocie przekształcić plan w odbytą podróż |
| Średni | Import GPX | Pokazać zarejestrowany ślad, dystans i profil wysokości dla wycieczek pieszych lub rowerowych |
| Średni | Film z podróży | Wyeksportować odtwarzanie trasy z wybranymi zdjęciami do krótkiego wideo. Cinematic Memories jako osobny tryb odtwarzania z wyborem okresu, zdjęć, przelotami i licencjonowaną muzyką. |
| Późniejszy | Wspólny album | Zaprosić współpodróżnika do dodawania zdjęć i notatek do wybranego wyjazdu |
| Późniejszy | Publiczny atlas | Udostępnić wybrane podróże pod własnym adresem z podglądem tego, co zobaczą inni. Opcjonalny profil, fragmenty globusa, statystyki i grafiki. Domyślnie wszystko prywatne. |
| Późniejszy | Praca bez internetu | Zapisać wpis w podróży i zsynchronizować go po odzyskaniu połączenia |

### Atlas i pamiątki do rozważenia po becie

- **Polaroidy.** Sprawdzić unoszenie, prostowanie, powiększanie, podgląd, stosy i grupowanie zależne od powiększenia. Przetestować kolizje przy wielu zdjęciach i powrotach w to samo miejsce.
- **Kartografia.** Dostosować zanikanie krawędzi, ulice i kontrolki do przybliżenia. Sprawdzić wygaszanie instrukcji po pierwszym geście i przejście do mapy lokalnej.
- **Globemory Postcards.** Połączyć zdjęcie, miejsce, datę, współrzędne, mapę, notatkę i znak marki. Porównać szablony PNG, JPG i formaty społecznościowe.
- **Plakat atlasu.** Przygotować grafikę świata lub kontynentu z polaroidami, także dla wybranego roku i do druku. Eksport archiwum pozostaje osobną funkcją.

### Rozwój statystyk po MVP

Rozważyć raport w formie opowieści ze zdjęciami ulubionych kierunków, globusem postępu, rekordami i rozróżnieniem ręcznych oznaczeń oraz udokumentowanych wizyt. Zachować zasady liczenia do osobnej analizy.

Poniższe pomysły rozwijają etap 8. Po becie warto wybrać te, do których użytkownicy najchętniej wracają. Przy każdym wskaźniku pokazać, z jakich wpisów wynika i jakich danych brakuje.

#### Historia podróży i plany

- **Atlas w czasie.** Suwakiem odtwarzać stan globusa na koniec każdego roku razem z licznikami i wykresami. Pozwolić przełączyć się między przyrostem atlasu a wizytami tylko w wybranym roku. Rozważyć histogram pod globusem z kolorowaniem i odtwarzaniem na podstawie filtrów z etapu 6.2.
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
- **Globemory Wrapped.** Złożyć prywatne podsumowanie roku z animowanym globusem, zdjęciami i rekordami. Uwzględnić nowe kraje i powroty, podróże, miejsca, dni, zdjęcia, szacowany dystans i najaktywniejszy miesiąc. Dostosować historię do dostępnych danych, także bez zdjęć. W ramach udostępniania umożliwić wybór treści, podgląd i zapis pionowej grafiki do relacji. Rozważyć udostępnianie wybranych ekranów animacji.

#### Pomysły do sprawdzenia na prototypie

| Pomysł | Co warto sprawdzić |
| --- | --- |
| Siatka odwiedzonych miejsc | Podzielić globus na komórki o zbliżonej powierzchni, np. 100 km². Pokolorować komórki z zapisanymi miejscami i policzyć udział ich części lądowej w lądach Ziemi. Sprawdzić wpływ rozmiaru komórek i wyjaśnić, że wynik opisuje rozmieszczenie wpisów, a faktycznie przebyty obszar pozostaje nieznany |
| Geograficzny środek podróży | Pokazać na globusie, jak środek odwiedzonych miejsc przesuwał się przez lata. Porównać wynik dla unikalnych miejsc i dla wszystkich wizyt. Uwzględnić kulistość Ziemi |
| Udział ludności świata | Pokazać, jaka część ludności świata mieszka w odwiedzonych krajach. Wybrać źródło i wspólny rok danych dla krajów i świata, unikając podwójnego liczenia terytoriów zależnych |
