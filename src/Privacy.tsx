import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { language, tr } from './i18n'
import { LanguagePicker } from './i18n/Language'
import { useRegistration } from './data/registration'
import './styles/start.css'
import './styles/privacy.css'

const contact = 'globemory@igorjoz.com'
const Mail = () => <a href={'mailto:' + contact}>{contact}</a>

type Mode = { invite: boolean; captcha: boolean }

function Polish({ invite, captcha }: Mode) {
  return (
    <>
      <h1>Polityka prywatności</h1>
      <p className="privacy-date">Obowiązuje od 23 grudnia 2026 r.</p>
      <p className="privacy-lead">
        Globemory to prywatny atlas podróży. Twoje wspomnienia, miejsca i zdjęcia widzisz tylko Ty.
        Nie sprzedajemy danych, nie wyświetlamy reklam i nie używamy narzędzi analitycznych ani
        śledzących.
      </p>

      <h2>1. Kto odpowiada za Twoje dane</h2>
      <p>
        Administratorem danych jest Igor Józefowicz, osoba prywatna, twórca Globemory. W sprawach
        prywatności napisz na adres <Mail />.
      </p>

      <h2>2. Jakie dane przetwarzamy i dlaczego</h2>
      <h3>Konto</h3>
      <p>
        Adres e-mail, hasło zapisane wyłącznie jako skrót kryptograficzny (scrypt), datę założenia
        konta i informację o potwierdzeniu adresu. Bez nich nie można założyć konta ani się
        zalogować. Podstawą jest umowa o świadczenie usługi (art. 6 ust. 1 lit. b RODO).
      </p>
      <h3>Dziennik podróży</h3>
      <p>
        Odwiedzone kraje i lata wizyt, plany z notatkami, podróże z nazwami, datami, typem,
        notatkami i oznaczeniem ulubionych oraz przystanki z nazwami i współrzędnymi. Zapisujemy je,
        aby pokazać Twój atlas na każdym urządzeniu (art. 6 ust. 1 lit. b RODO).
      </p>
      <h3>Zdjęcia</h3>
      <p>
        Przechowujemy oryginał każdego przesłanego zdjęcia w niezmienionej postaci, razem z
        metadanymi. Mogą one zawierać lokalizację GPS, datę wykonania i model urządzenia. Do
        wyświetlania tworzymy kopie w formacie WebP bez metadanych. Zapisujemy też skrót pliku
        (SHA-256), aby nie dodać tego samego zdjęcia dwa razy (art. 6 ust. 1 lit. b RODO).
      </p>
      <p>
        Przy imporcie przeglądarka odczytuje datę i lokalizację zdjęć na Twoim urządzeniu. Do
        serwera wysyła tylko współrzędne, aby znaleźć pobliskie miejscowości, oraz skróty plików do
        wykrycia duplikatów. Współrzędnych, skrótów ani wyszukiwanych nazw miejsc nie zapisujemy w
        logach.
      </p>
      <h3>Sesja i bezpieczeństwo</h3>
      <p>
        Po zalogowaniu zapisujemy identyfikator sesji, adres IP i nazwę przeglądarki. Usuwamy je po
        wylogowaniu, a najpóźniej godzinę po wygaśnięciu sesji, czyli 7 dni od logowania. Aby
        ograniczyć próby odgadnięcia hasła, serwer przez minutę przechowuje w pamięci liczbę żądań z
        danego adresu IP.
        {!invite &&
          ' Aby ograniczyć zakładanie kont przez boty, serwer przez dobę przechowuje w pamięci liczbę kont założonych z danego adresu IP.'}{' '}
        Logi błędów zawierają wyłącznie informacje techniczne, bez adresu IP, adresu e-mail i treści
        wpisów. Podstawą jest nasz prawnie uzasadniony interes w ochronie kont przed nadużyciami
        (art. 6 ust. 1 lit. f RODO).
      </p>
      <h3>Wiadomości e-mail</h3>
      <p>
        Wysyłamy wyłącznie wiadomości potrzebne do korzystania z konta: link aktywacyjny ważny przez
        godzinę i link do zmiany hasła ważny przez 30 minut. Nie wysyłamy newslettera ani wiadomości
        marketingowych.
      </p>
      {invite && (
        <>
          <h3>Zaproszenia do testów</h3>
          <p>
            W czasie zamkniętych testów przechowujemy adresy e-mail zaproszonych osób na liście
            testerów. Usuwamy adres z listy po zakończeniu testów albo wcześniej, jeśli o to
            poprosisz (art. 6 ust. 1 lit. f RODO).
          </p>
        </>
      )}

      <h2>3. Kto ma dostęp do danych</h2>
      <ul>
        <li>
          <strong>OVHcloud</strong>: dostawca serwera, na którym działa baza danych i są
          przechowywane zdjęcia. Serwer znajduje się w Unii Europejskiej.
        </li>
        <li>
          <strong>Titan</strong> (titan.email): dostawca poczty, przez którego wysyłamy wiadomości
          aktywacyjne i linki do zmiany hasła. Otrzymuje Twój adres e-mail i treść tych wiadomości.
        </li>
        {captcha && (
          <li>
            <strong>Cloudflare</strong> (Turnstile): przy zakładaniu konta formularz sprawdza, czy
            korzysta z niego człowiek, a nie bot. Przeglądarka łączy się wtedy z serwerami
            Cloudflare, które otrzymują Twój adres IP i informacje o przeglądarce. Cloudflare, Inc.
            ma siedzibę w USA i uczestniczy w programie EU-U.S. Data Privacy Framework. Podstawą
            jest nasz prawnie uzasadniony interes w ochronie usługi przed nadużyciami (art. 6 ust. 1
            lit. f RODO). Szczegóły opisuje{' '}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              polityka prywatności Cloudflare
            </a>
            .
          </li>
        )}
      </ul>
      <p>
        Mapy i rzeźbę terenu nasz serwer pobiera z OpenFreeMap oraz z publicznego zbioru Terrain
        Tiles w Amazon Web Services. Te serwisy nie otrzymują Twojego adresu IP ani danych konta.
        {captcha ? 'Poza formularzem rejestracji przeglądarka' : 'Przeglądarka'} nie łączy się z
        żadnymi serwisami zewnętrznymi, a czcionki są dostarczane z naszego serwera.
      </p>
      <p>
        Administrator ma techniczny dostęp do serwera. Nie przegląda Twoich wpisów ani zdjęć, chyba
        że jest to konieczne do rozwiązania zgłoszonego przez Ciebie problemu albo wymaga tego
        prawo. Dane udostępniamy organom publicznym tylko wtedy, gdy nakazuje to przepis prawa.
      </p>

      <h2>4. Jak długo przechowujemy dane</h2>
      <ul>
        <li>Konto, dziennik i zdjęcia: do czasu usunięcia konta.</li>
        <li>
          Po usunięciu konta: dane znikają z bazy od razu, a pliki zdjęć w ciągu kilku minut. Przed
          większą aktualizacją możemy zapisać na serwerze techniczną kopię bazy, bez plików zdjęć.
          Dane mogą w niej pozostać do czasu jej usunięcia.
        </li>
        <li>Sesje: do wylogowania, a najpóźniej godzinę po wygaśnięciu, czyli po 7 dniach.</li>
        <li>Linki w wiadomościach e-mail: godzinę (aktywacja) lub 30 minut (zmiana hasła).</li>
        <li>Konto, którego adresu nigdy nie potwierdzono: 7 dni od założenia.</li>
      </ul>

      <h2>5. Jak chronimy dane</h2>
      <p>
        Połączenia są szyfrowane (HTTPS). Hasła przechowujemy wyłącznie jako skróty. Zdjęcia i wpisy
        są dostępne tylko dla zalogowanego właściciela, a oryginały zdjęć nigdy nie są publiczne.
        Nie wykonujemy regularnych kopii zapasowych, dlatego zachowaj oryginały zdjęć na własnych
        urządzeniach.
      </p>

      <h2>6. Pliki cookie i pamięć przeglądarki</h2>
      <p>
        Po zalogowaniu używamy jednego niezbędnego pliku cookie z identyfikatorem sesji. Jest
        niedostępny dla skryptów na stronie i wygasa po 7 dniach. W pamięci przeglądarki zapisujemy
        wybrany język, tryb jasny lub ciemny oraz ustawienia mapy. Nie używamy plików cookie
        reklamowych, analitycznych ani pochodzących od innych firm, dlatego nie prosimy o zgodę na
        ich użycie.
      </p>

      <h2>7. Twoje prawa</h2>
      <p>Masz prawo do:</p>
      <ul>
        <li>dostępu do swoich danych i otrzymania ich kopii,</li>
        <li>sprostowania danych,</li>
        <li>
          usunięcia danych. Konto ze wszystkimi zdjęciami usuniesz sam w menu{' '}
          <strong>Moje konto → Usuń konto</strong>,
        </li>
        <li>ograniczenia przetwarzania,</li>
        <li>przeniesienia danych. Na prośbę prześlemy Ci dziennik i zdjęcia w jednym archiwum,</li>
        <li>sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie.</li>
      </ul>
      <p>
        Aby skorzystać z tych praw, napisz na adres <Mail />. Odpowiemy w ciągu miesiąca. Możesz też
        złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193 Warszawa (
        <a href="https://uodo.gov.pl" target="_blank" rel="noopener noreferrer">
          uodo.gov.pl
        </a>
        ).
      </p>

      <h2>8. Wiek</h2>
      <p>Globemory jest przeznaczone dla osób, które ukończyły 16 lat.</p>

      <h2>9. Zmiany polityki</h2>
      <p>
        O istotnych zmianach poinformujemy w aplikacji lub e-mailem przed ich wejściem w życie.
        Aktualna wersja jest zawsze dostępna pod adresem globemory.com/privacy.
      </p>
    </>
  )
}

function English({ invite, captcha }: Mode) {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="privacy-date">Effective 23 December 2026</p>
      <p className="privacy-lead">
        Globemory is a private travel atlas. Only you can see your memories, places and photos. We
        don’t sell data, show ads or use analytics or tracking tools.
      </p>

      <h2>1. Who is responsible for your data</h2>
      <p>
        The data controller is Igor Józefowicz, a private individual and the creator of Globemory.
        For privacy matters, write to <Mail />.
      </p>

      <h2>2. What we process and why</h2>
      <h3>Account</h3>
      <p>
        Your email address, your password stored only as a cryptographic hash (scrypt), the date you
        created the account and whether your address is confirmed. These are needed to create an
        account and sign in. The legal basis is the contract to provide the service (Article 6(1)(b)
        GDPR).
      </p>
      <h3>Travel journal</h3>
      <p>
        Visited countries and years, plans with notes, journeys with titles, dates, type, notes and
        favorites, and stops with names and coordinates. We store them to show your atlas on every
        device (Article 6(1)(b) GDPR).
      </p>
      <h3>Photos</h3>
      <p>
        We keep the original of every uploaded photo unchanged, including its metadata. It may
        contain GPS location, the time it was taken and the device model. For display we create WebP
        copies without metadata. We also store a file hash (SHA-256) so the same photo isn’t added
        twice (Article 6(1)(b) GDPR).
      </p>
      <p>
        During import your browser reads the date and location of photos on your device. It sends
        only the coordinates to our server, to find nearby places, and file hashes, to detect
        duplicates. We don’t record coordinates, hashes or place searches in logs.
      </p>
      <h3>Sessions and security</h3>
      <p>
        When you sign in we store a session identifier, your IP address and browser name. We delete
        them when you sign out, or at most an hour after the session expires, 7 days after sign-in.
        To limit password guessing, the server keeps a count of requests per IP address in memory
        for one minute.
        {!invite &&
          ' To limit sign-ups by bots, it also keeps a count of accounts created from each IP address in memory for one day.'}{' '}
        Error logs contain only technical details, without IP addresses, email addresses or journal
        content. The legal basis is our legitimate interest in protecting accounts from abuse
        (Article 6(1)(f) GDPR).
      </p>
      <h3>Email</h3>
      <p>
        We only send messages you need to use your account: an activation link valid for one hour
        and a password reset link valid for 30 minutes. We don’t send newsletters or marketing.
      </p>
      {invite && (
        <>
          <h3>Testing invitations</h3>
          <p>
            During closed testing we keep the email addresses of invited people on a tester list. We
            remove an address when testing ends, or earlier if you ask (Article 6(1)(f) GDPR).
          </p>
        </>
      )}

      <h2>3. Who has access</h2>
      <ul>
        <li>
          <strong>OVHcloud</strong>: provider of the server that runs the database and stores
          photos. The server is located in the European Union.
        </li>
        <li>
          <strong>Titan</strong> (titan.email): email provider that delivers activation and password
          reset messages. It receives your email address and the content of these messages.
        </li>
        {captcha && (
          <li>
            <strong>Cloudflare</strong> (Turnstile): when you create an account, the form checks
            that you are a person and not a bot. Your browser then connects to Cloudflare servers,
            which receive your IP address and browser information. Cloudflare, Inc. is based in the
            USA and participates in the EU-U.S. Data Privacy Framework. The legal basis is our
            legitimate interest in protecting the service from abuse (Article 6(1)(f) GDPR). See{' '}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Cloudflare’s privacy policy
            </a>
            .
          </li>
        )}
      </ul>
      <p>
        Our server fetches map and terrain tiles from OpenFreeMap and from the public Terrain Tiles
        dataset on Amazon Web Services. These services don’t receive your IP address or account
        data. {captcha ? 'Apart from the registration form, your browser' : 'Your browser'} doesn’t
        connect to any third-party services, and fonts are served from our own server.
      </p>
      <p>
        The controller has technical access to the server but doesn’t look at your entries or photos
        unless this is needed to solve a problem you reported or is required by law. We disclose
        data to public authorities only when the law requires it.
      </p>

      <h2>4. How long we keep data</h2>
      <ul>
        <li>Account, journal and photos: until you delete your account.</li>
        <li>
          After you delete your account: data is removed from the database immediately and photo
          files within minutes. Before a major update we may save a technical copy of the database
          on the server, without photo files. Data may remain in it until that copy is deleted.
        </li>
        <li>Sessions: until you sign out, or at most an hour after they expire after 7 days.</li>
        <li>Email links: one hour (activation) or 30 minutes (password reset).</li>
        <li>An account whose address was never confirmed: 7 days after it was created.</li>
      </ul>

      <h2>5. How we protect data</h2>
      <p>
        Connections are encrypted (HTTPS). Passwords are stored only as hashes. Photos and entries
        are available only to their signed-in owner, and original photos are never public. We don’t
        make regular backups, so keep your original photos on your own devices.
      </p>

      <h2>6. Cookies and browser storage</h2>
      <p>
        After you sign in we use one essential cookie with the session identifier. Scripts on the
        page can’t read it, and it expires after 7 days. In browser storage we keep your language,
        light or dark mode and map settings. We don’t use advertising, analytics or third-party
        cookies, so we don’t ask for consent.
      </p>

      <h2>7. Your rights</h2>
      <p>You have the right to:</p>
      <ul>
        <li>access your data and get a copy,</li>
        <li>correct your data,</li>
        <li>
          delete your data. You can delete your account with all photos yourself in{' '}
          <strong>My account → Delete account</strong>,
        </li>
        <li>restrict processing,</li>
        <li>data portability. On request we’ll send your journal and photos in one archive,</li>
        <li>object to processing based on legitimate interest.</li>
      </ul>
      <p>
        To use these rights, write to <Mail />. We’ll reply within one month. You can also lodge a
        complaint with the Polish data protection authority, Prezes Urzędu Ochrony Danych Osobowych,
        ul. Stawki 2, 00-193 Warsaw (
        <a href="https://uodo.gov.pl" target="_blank" rel="noopener noreferrer">
          uodo.gov.pl
        </a>
        ), or with the authority in your country.
      </p>

      <h2>8. Age</h2>
      <p>Globemory is intended for people aged 16 and over.</p>

      <h2>9. Changes</h2>
      <p>
        We’ll tell you about significant changes in the app or by email before they take effect. The
        current version is always available at globemory.com/privacy.
      </p>
    </>
  )
}

export default function Privacy() {
  const pl = language() === 'pl'
  const registration = useRegistration()
  const mode = {
    invite: registration?.registration !== 'open',
    captcha: !!registration?.turnstile,
  }
  return (
    <main className="privacy-page" lang={pl ? 'pl' : 'en'}>
      <title>{tr('privacy.title') + ' — Globemory'}</title>
      <header className="start-header">
        <Link to="/" className="start-logo" aria-label={tr('home.globemoryHome')}>
          <img width="40" height="40" src="/mark.svg" alt="" />
          Globemory
        </Link>
        <LanguagePicker compact />
      </header>
      <article className="privacy-content">
        <Link className="privacy-back" to="/">
          <ArrowLeft size={16} /> {tr('privacy.back')}
        </Link>
        {pl ? <Polish {...mode} /> : <English {...mode} />}
      </article>
    </main>
  )
}
