import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { language, tr } from './i18n'
import { LanguagePicker } from './i18n/Language'
import './styles/start.css'
import './styles/privacy.css'

const contact = 'globemory@igorjoz.com'
const Mail = () => <a href={'mailto:' + contact}>{contact}</a>

function Polish() {
  return (
    <>
      <h1>Regulamin</h1>
      <p className="privacy-date">Obowiązuje od 24 grudnia 2026 r.</p>
      <p className="privacy-lead">
        Regulamin określa zasady korzystania z Globemory, prywatnego atlasu podróży dostępnego pod
        adresem globemory.com. To hobbystyczny projekt, a korzystanie z niego jest bezpłatne.
      </p>

      <h2>1. Usługodawca</h2>
      <p>
        Usługodawcą jest Igor Józefowicz, osoba prywatna, twórca Globemory. Kontakt w każdej
        sprawie, w tym reklamacje i zgłoszenia nielegalnych treści: <Mail />. Zasady przetwarzania
        danych osobowych opisuje <Link to="/privacy">Polityka prywatności</Link>.
      </p>

      <h2>2. Zakres usług</h2>
      <ul>
        <li>
          <strong>Demo</strong>: przykładowy atlas dostępny bez zakładania konta.
        </li>
        <li>
          <strong>Konto</strong>: prywatny atlas, w którym można zaznaczać odwiedzone kraje,
          zapisywać podróże, przystanki, notatki i plany oraz przesyłać zdjęcia i oglądać je na
          mapie.
        </li>
      </ul>
      <p>
        Treści zapisane na koncie widzi wyłącznie ich właściciel. Globemory nie udostępnia ich innym
        użytkownikom ani publicznie.
      </p>

      <h2>3. Wymagania techniczne</h2>
      <ul>
        <li>
          Urządzenie z dostępem do internetu i aktualną przeglądarką (np. Chrome, Firefox, Safari
          lub Edge) z włączoną obsługą JavaScript.
        </li>
        <li>
          Do zalogowania przeglądarka musi przyjmować pliki cookie. Trójwymiarowy globus wymaga
          WebGL, a bez niego atlas działa w postaci list.
        </li>
        <li>Adres e-mail, na który można odebrać link aktywacyjny.</li>
        <li>
          Zdjęcia w formatach JPEG, PNG, WebP lub HEIC, do 25 MB każde. Na jednym koncie można
          zapisać do 200 zdjęć o łącznym rozmiarze oryginałów do 400 MB, a w jednej podróży do 100
          zdjęć. To górne limity, a nie gwarantowana przestrzeń. Możemy je zmienić. Gdy na serwerze
          zaczyna brakować miejsca, wstrzymujemy zakładanie nowych kont i przesyłanie zdjęć.
        </li>
      </ul>

      <h2>4. Konto i zawarcie umowy</h2>
      <p>
        Konto może założyć osoba, która ukończyła 16 lat. Przy rejestracji podajesz adres e-mail,
        wybierasz hasło i akceptujesz Regulamin. Umowa o prowadzenie konta zostaje zawarta na czas
        nieokreślony z chwilą potwierdzenia adresu e-mail. Konto, którego adresu nie potwierdzono w
        ciągu 7 dni, usuwamy.
      </p>
      <p>
        Hasło jest poufne. Jeśli podejrzewasz, że ktoś inny je zna, zmień je za pomocą funkcji
        resetowania hasła i napisz do nas.
      </p>

      <h2>5. Zasady korzystania</h2>
      <p>Korzystając z Globemory, nie wolno:</p>
      <ul>
        <li>dostarczać treści o charakterze bezprawnym,</li>
        <li>
          przesyłać treści, do których nie ma się praw, w tym cudzych zdjęć bez zgody autora lub
          osób na nich widocznych, gdy taka zgoda jest wymagana,
        </li>
        <li>
          zakłócać działania serwisu, obchodzić zabezpieczeń ani limitów, zakładać kont
          automatycznie ani pobierać danych za pomocą botów.
        </li>
      </ul>
      <p>
        Twoje zdjęcia, notatki i inne treści pozostają Twoje. Udzielasz nam niewyłącznej,
        nieodpłatnej licencji wyłącznie w zakresie potrzebnym do ich przechowywania oraz
        przygotowania pomniejszonych wersji do wyświetlania na Twoim koncie. Licencja wygasa po
        usunięciu treści lub konta.
      </p>

      <h2>6. Zgłaszanie nielegalnych treści</h2>
      <p>
        Jeśli uważasz, że w Globemory znajdują się nielegalne treści, napisz na adres <Mail />.
        Wyjaśnij, dlaczego treść jest nielegalna, i wskaż, gdzie się znajduje. Podaj swoje imię i
        nazwisko oraz adres e-mail, chyba że zgłoszenie dotyczy wykorzystywania seksualnego dzieci.
        Rozpatrzymy zgłoszenie bez zbędnej zwłoki i poinformujemy o decyzji. Jeśli usuniemy lub
        zablokujemy treść albo konto, przekażemy osobie, której to dotyczy, uzasadnienie i
        informację o możliwości odwołania.
      </p>

      <h2>7. Dostępność serwisu i przechowywanie danych</h2>
      <p>
        Globemory to hobbystyczny projekt. Dołożymy wszelkich starań, aby działało nieprzerwanie, a
        Twoje dane były bezpieczne, ale nie gwarantujemy:
      </p>
      <ul>
        <li>ciągłości działania, bo mogą zdarzyć się przerwy, awarie i błędy,</li>
        <li>dalszego prowadzenia serwisu,</li>
        <li>dostępności miejsca na zdjęcia w ramach limitów z punktu 3,</li>
        <li>zachowania oryginałów zdjęć ani innych zapisanych treści.</li>
      </ul>
      <p>
        <strong>
          Nie wykonujemy regularnych kopii zapasowych. Zachowaj oryginały zdjęć na własnych
          urządzeniach.
        </strong>{' '}
        Globemory nie zastępuje kopii zapasowej.
      </p>
      <p>
        Nie wyłączamy ani nie ograniczamy odpowiedzialności w zakresie, w jakim przepisy prawa na to
        nie pozwalają, w szczególności wobec konsumentów.
      </p>

      <h2>8. Rozwiązanie umowy</h2>
      <p>
        Możesz w każdej chwili usunąć konto w menu <strong>Moje konto → Usuń konto</strong>.
        Usunięcie konta rozwiązuje umowę i usuwa wszystkie zapisane treści.
      </p>
      <p>
        Możemy rozwiązać umowę z zachowaniem 30-dniowego okresu wypowiedzenia, przesyłając
        informację na adres e-mail konta, na przykład w razie zakończenia działalności serwisu. W
        tym czasie można poprosić o kopię swoich danych. W razie poważnego lub uporczywego
        naruszenia Regulaminu możemy zablokować konto lub rozwiązać umowę bez okresu wypowiedzenia,
        podając przyczynę.
      </p>

      <h2>9. Reklamacje</h2>
      <p>
        Reklamację dotyczącą działania Globemory wyślij na adres <Mail />. Opisz problem i podaj
        adres e-mail konta, jeśli dotyczy konta. Odpowiemy w ciągu 14 dni od otrzymania reklamacji,
        wiadomością e-mail.
      </p>

      <h2>10. Zmiany Regulaminu</h2>
      <p>
        Możemy zmienić Regulamin z ważnych przyczyn, takich jak zmiana przepisów, nowe funkcje lub
        względy bezpieczeństwa. O zmianach poinformujemy e-mailem lub w aplikacji co najmniej 14 dni
        przed ich wejściem w życie. Jeśli nie akceptujesz zmian, możesz przed tym terminem usunąć
        konto.
      </p>

      <h2>11. Postanowienia końcowe</h2>
      <p>
        Regulamin podlega prawu polskiemu. Wybór prawa nie pozbawia konsumenta ochrony, którą
        zapewniają mu bezwzględnie obowiązujące przepisy państwa, w którym ma miejsce zwykłego
        pobytu. Konsument może skorzystać z bezpłatnej pomocy miejskiego lub powiatowego rzecznika
        konsumentów oraz z pozasądowego rozwiązywania sporów, np. przed stałym polubownym sądem
        konsumenckim przy wojewódzkim inspektoracie Inspekcji Handlowej.
      </p>
    </>
  )
}

function English() {
  return (
    <>
      <h1>Terms of service</h1>
      <p className="privacy-date">Effective 24 December 2026</p>
      <p className="privacy-lead">
        These terms set out how you can use Globemory, a private travel atlas available at
        globemory.com. It is a hobby project and free to use.
      </p>

      <h2>1. Service provider</h2>
      <p>
        The service is provided by Igor Józefowicz, a private individual and the creator of
        Globemory. For any matter, including complaints and reports of illegal content, write to{' '}
        <Mail />. How we process personal data is described in the{' '}
        <Link to="/privacy">Privacy policy</Link>.
      </p>

      <h2>2. Services</h2>
      <ul>
        <li>
          <strong>Demo</strong>: a sample atlas available without an account.
        </li>
        <li>
          <strong>Account</strong>: a private atlas where you can mark visited countries, save
          journeys, stops, notes and plans, and upload photos and view them on the map.
        </li>
      </ul>
      <p>
        Content saved in an account is visible only to its owner. Globemory doesn’t share it with
        other users or publicly.
      </p>

      <h2>3. Technical requirements</h2>
      <ul>
        <li>
          A device with internet access and an up-to-date browser (such as Chrome, Firefox, Safari
          or Edge) with JavaScript enabled.
        </li>
        <li>
          Signing in requires cookies. The 3D globe requires WebGL. Without it the atlas works as
          lists.
        </li>
        <li>An email address that can receive the activation link.</li>
        <li>
          Photos in JPEG, PNG, WebP or HEIC format, up to 25 MB each. An account can hold up to 200
          photos with originals totalling up to 400 MB, and a journey up to 100 photos. These are
          upper limits, not guaranteed storage, and we may change them. When the server runs low on
          space, we pause new accounts and photo uploads.
        </li>
      </ul>

      <h2>4. Account and agreement</h2>
      <p>
        You must be at least 16 years old to create an account. To register, you enter your email
        address, choose a password and accept these terms. The agreement for an account is concluded
        for an indefinite period when you confirm your email address. We delete accounts whose
        address isn’t confirmed within 7 days.
      </p>
      <p>
        Keep your password confidential. If you think someone else knows it, change it using
        password reset and let us know.
      </p>

      <h2>5. Acceptable use</h2>
      <p>When using Globemory, you must not:</p>
      <ul>
        <li>provide unlawful content,</li>
        <li>
          upload content you have no rights to, including other people’s photos without the consent
          of the author or of the people shown, where such consent is required,
        </li>
        <li>
          disrupt the service, bypass its security or limits, create accounts automatically or
          collect data with bots.
        </li>
      </ul>
      <p>
        Your photos, notes and other content remain yours. You grant us a non-exclusive, free
        licence only as far as needed to store them and prepare smaller versions to display in your
        account. The licence ends when you delete the content or your account.
      </p>

      <h2>6. Reporting illegal content</h2>
      <p>
        If you believe there is illegal content on Globemory, write to <Mail />. Explain why the
        content is illegal and where it is. Give your name and email address, unless the report
        concerns child sexual abuse. We’ll handle the report without undue delay and tell you our
        decision. If we remove or block content or an account, we’ll give the person concerned the
        reasons and explain how to appeal.
      </p>

      <h2>7. Availability and data storage</h2>
      <p>
        Globemory is a hobby project. We will make every effort to keep it running and your data
        safe, but we don’t guarantee:
      </p>
      <ul>
        <li>uninterrupted service, as interruptions, outages and errors may occur,</li>
        <li>that the service will continue to operate,</li>
        <li>that photo storage up to the limits in section 3 will be available,</li>
        <li>that original photos or other saved content will be preserved.</li>
      </ul>
      <p>
        <strong>
          We don’t make regular backups. Keep your original photos on your own devices.
        </strong>{' '}
        Globemory is not a substitute for a backup.
      </p>
      <p>
        We don’t exclude or limit liability where the law doesn’t allow it, in particular towards
        consumers.
      </p>

      <h2>8. Ending the agreement</h2>
      <p>
        You can delete your account at any time in <strong>My account → Delete account</strong>.
        Deleting the account ends the agreement and removes all saved content.
      </p>
      <p>
        We may end the agreement with 30 days’ notice sent to the account’s email address, for
        example if the service closes. During that time you can ask for a copy of your data. In case
        of a serious or repeated breach of these terms we may block the account or end the agreement
        without notice, stating the reason.
      </p>

      <h2>9. Complaints</h2>
      <p>
        Send complaints about Globemory to <Mail />. Describe the problem and give the account’s
        email address if it concerns an account. We’ll reply by email within 14 days of receiving
        the complaint.
      </p>

      <h2>10. Changes</h2>
      <p>
        We may change these terms for important reasons, such as changes in the law, new features or
        security. We’ll tell you about changes by email or in the app at least 14 days before they
        take effect. If you don’t accept them, you can delete your account before then.
      </p>

      <h2>11. Final provisions</h2>
      <p>
        These terms are governed by Polish law. This choice doesn’t deprive consumers of the
        protection given by the mandatory laws of the country where they habitually live. The Polish
        version of these terms prevails in case of doubt.
      </p>
    </>
  )
}

export default function Terms() {
  const pl = language() === 'pl'
  return (
    <main className="privacy-page" lang={pl ? 'pl' : 'en'}>
      <title>{tr('terms.title') + ' — Globemory'}</title>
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
        {pl ? <Polish /> : <English />}
      </article>
    </main>
  )
}
