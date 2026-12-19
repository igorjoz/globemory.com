import type { Trip } from '../domain/model'
import { tr } from '../i18n'

// Trip IDs are independent of titles, dates displayed in the UI and array order.
type ChapterText = {
  title: string
  description: string
  reflection: string
  captions: [string, string, string]
}
const chapters: Record<string, ChapterText> = {
  '2017-05-04': {
    title: 'Czeskie światło',
    description:
      'Ruszyliśmy na południe wzdłuż Wełtawy, z notesem pełnym szkiców i dwoma biletami kolejowymi.',
    reflection:
      'Po powrocie na co drugiej stronie szkicownika widać było kółko po kawie. Gdzieś między Pragą a Krumlovem przestaliśmy próbować rysować rzekę prostą kreską.',
    captions: [
      'Patrzyliśmy, jak mosty nabierają złotego blasku.',
      'Kiedy dotarliśmy do zachodnich drzwi katedry, rozległy się dzwony.',
      'Ostatnie zakole rzeki przed powrotem do domu.',
    ],
  },
  '2017-09-10': {
    title: 'Od rzeki do morza',
    description:
      'Trzy poranki nad Tamizą, a potem powolnym pociągiem na wybrzeże, na rybę z frytkami.',
    reflection:
      'Kiedy usiedliśmy na plaży, papierowa torba wciąż była ciepła od frytek. Mewy zauważyły to przed nami.',
    captions: [
      'Różowe niebo w nasz pierwszy londyński wieczór.',
      'Poranny spacer przed godziną szczytu.',
      'Sól na kurtkach aż do samego domu.',
    ],
  },
  '2018-06-22': {
    title: 'Przez Tatry',
    description:
      'Dwie strony tych samych gór. Kiedy dotarliśmy nad jezioro, wreszcie przestało padać.',
    reflection:
      'W drodze powrotnej przez las rozmawialiśmy o tym, jak by tu było zimą. Między stronami przewodnika został jeden wilgotny liść.',
    captions: [
      'Chmury osiadły w dolinie pod nami.',
      'O świcie w wodzie odbijała się cała grań.',
      'Cichy brzeg po słowackiej stronie.',
    ],
  },
  '2018-10-05': {
    title: 'Okna na Atlantyk',
    description:
      'W pociągu na północ porównywaliśmy listy domów zdobionych kafelkami, do których moglibyśmy się wprowadzić choćby jutro.',
    reflection:
      'Przez trzy dni każda rozmowa zaczynała się od okna. Wolelibyśmy mieszkać za niebieskimi kafelkami czy za zielonymi okiennicami?',
    captions: [
      'Ostatni tramwaj z turkotem wspinał się na wzgórze.',
      'Jaskrawe ściany wyrastające spomiędzy drzew.',
      'Dla tego widoku przeszliśmy przez most dwa razy.',
    ],
  },
  '2019-04-15': {
    title: 'Rowerem po Katalonii',
    description: 'Wąskie drogi wśród sadów, długi podjazd i zjazd prosto w błękit.',
    reflection:
      'Mechanik w Gironie nie chciał pieniędzy za podciągnięcie hamulców. Zostawiliśmy mu dwie pomarańcze z naszych sakw.',
    captions: [
      'Niespieszny początek wśród palm.',
      'Domy nad rzeką wyglądały jak pudełko farb.',
      'Buty z nóg i do morza!',
    ],
  },
  '2019-08-02': {
    title: 'Południowe wybrzeże Islandii',
    description:
      'Małe auto, jedna droga i niekończący się ciąg wodospadów. Co chwilę zatrzymywaliśmy się przy kolejnym.',
    reflection:
      'Zjechaliśmy na pobocze drogi przez czarne piaski i wyłączyliśmy silnik. Po raz pierwszy od kilku godzin było słychać, jak wiatr bębni w drzwi.',
    captions: [
      'Kolorowe dachy aż po zatokę.',
      'Wodna mgiełka przemoczyła obie warstwy ubrań.',
      'Dzikie trawy nad czarną plażą.',
    ],
  },
  '2020-02-02': {
    title: 'Przez góry Atlas',
    description: 'Od nocnego targu po skraj wydm kolory zmieniały się z każdym kilometrem.',
    reflection:
      'Przed ostatnią przełęczą kierowca dał nam garść migdałów. Na drodze wciąż leżał śnieg, a w butach mieliśmy już piasek.',
    captions: [
      'Sok pomarańczowy na placu po zmroku.',
      'Wspięliśmy się po schodach do starego spichlerza.',
      'Pustynia zaczynała się tuż za ostatnim domem.',
    ],
  },
  '2021-08-17': {
    title: 'Błękity Adriatyku',
    description: 'Lawenda, rozgrzany wapień i rozkłady promów złożone między kartkami książki.',
    reflection:
      'Na promie pewna kobieta pokazała nam, gdzie dorastała. Wskazała kilka białych ścian wysoko nad wodą.',
    captions: [
      'Czerwone dachy stłoczone przy porcie.',
      'Długi obiad z widokiem na łodzie.',
      'Z twierdzy liczyliśmy żagle.',
    ],
  },
  '2022-07-12': {
    title: 'Pod Matterhornem',
    description: 'Wnieśliśmy na grań chleb i ser. Stamtąd wioski wydawały się niewiarygodnie małe.',
    reflection:
      'Jedliśmy na wietrze, siedząc plecami do siebie. Co kilka minut któreś z nas odwracało się, żeby sprawdzić, czy góra wciąż tam jest.',
    captions: [
      'Wstęga świateł pod szczytami.',
      'Zmarznięte dłonie na ostatniej stacji kolejki.',
      'Okno z widokiem na Matterhorn.',
    ],
  },
  '2022-11-06': {
    title: 'Noce w Japonii',
    description:
      'Tydzień kolejowych melodyjek i świątynnych ogrodów. Co wieczór w drodze powrotnej jedliśmy drugą kolację.',
    reflection:
      'Sprzedawca złożył dla nas z papieru maleńką kopertę na resztę. Przeleżała w kieszeni płaszcza całą zimę.',
    captions: [
      'Czekaliśmy, aż na moście zapalą się światła.',
      'Złoty pawilon i jego bliźniak w stawie.',
      'Śladami neonów przez Shinsekai.',
    ],
  },
  '2023-05-20': {
    title: 'Pieszo przez Nowy Jork',
    description:
      'Manhattan mierzyliśmy startymi podeszwami i kawiarniami na rogach ulic. Zawsze wybieraliśmy dłuższą drogę.',
    reflection:
      'Znaleźliśmy w parku ławkę, z której było słychać saksofon. Muzyka nigdy nie udało nam się wypatrzyć.',
    captions: [
      'Dotarliśmy na dach tuż przed zmierzchem.',
      'Panorama miasta z drugiej strony rzeki.',
      'Zielona przestrzeń pośród wieżowców.',
    ],
  },
  '2023-08-09': {
    title: 'W głąb fiordów',
    description:
      'Droga wciąż znikała w tunelach. Za każdym razem, gdy wyjeżdżaliśmy na światło, góry zdawały się nieco wyższe.',
    reflection:
      'Każda przeprawa promem była jak małe wakacje od jazdy. Na odwrocie rozkładu zapisaliśmy nazwy wszystkich promów.',
    captions: [
      'Światła portu ze wzgórza nad miastem.',
      'Strome podejście nad fiord.',
      'Wodospady usłyszeliśmy, zanim je zobaczyliśmy.',
    ],
  },
  '2024-05-16': {
    title: 'Trzy stolice',
    description:
      'Pozwoliliśmy Dunajowi wyznaczyć trasę. Trzy kraje na rowerach i tylko jedna przebita dętka.',
    reflection:
      'O granicy przypominała tylko kredowa linia na ścieżce rowerowej. Wieczorem nasze sakwy były pełne pieczywa z trzech krajów.',
    captions: [
      'Wyjechaliśmy z miasta z wypiekami w sakwach.',
      'Nowy język na tabliczkach z nazwami ulic.',
      'Ostatni wieczór nad Dunajem.',
    ],
  },
  '2024-09-03': {
    title: 'Wybrzeże Amalfi',
    description: 'Lato małych plaż, cytrynowych gajów i niespiesznych rejsów popołudniowym promem.',
    reflection:
      'Uciekł nam ostatni autobus nad morze. W połowie schodów usłyszeliśmy, jak ktoś przy otwartym oknie ćwiczy grę na fortepianie.',
    captions: [
      'Miasto ciągnęło się aż do samej wody.',
      'Po drodze na plażę straciliśmy rachubę schodów.',
      'Morskie powietrze i zapach cytrynowej skórki.',
    ],
  },
  '2025-06-09': {
    title: 'Doliny Alp Berneńskich',
    description:
      'Znów w Szwajcarii, tym razem z lżejszymi plecakami. W długie czerwcowe wieczory wędrowaliśmy od wodospadu do wodospadu.',
    reflection:
      'Przed każdymi drzwiami w gospodzie stała para górskich butów. Chwilę zajęło nam ustalenie, które z tych ubłoconych par należą do nas.',
    captions: [
      'Woda wisiała nad doliną jak kurtyna.',
      'Nasze buty schły na słonecznym balkonie.',
      'Ostatnie spojrzenie na góry.',
    ],
  },
  '2025-09-12': {
    title: 'Dolomity o świcie',
    description:
      'Wyruszyliśmy przy świetle czołówek. Wschodzące słońce powoli zmieniało błękit wapiennych wież w kolor miodu.',
    reflection:
      'Gdy zgasiliśmy czołówki, szlak był jeszcze niebieski. Potem po ścianie aż do piargu przesunęła się cienka pomarańczowa linia. Nikt się nie odezwał.',
    captions: [
      'Spokojne popołudnie przed podejściem.',
      'Trzy wieże nad morzem piargów.',
      'Cisza na brzegu została ze mną na długo.',
    ],
  },
  '2026-04-11': {
    title: 'Listy znad Como',
    description:
      'Z każdej wioski wysyłaliśmy pocztówkę. Najwolniejsza dotarła do domu miesiąc po nas.',
    reflection:
      'W małym kiosku przy molo kupiliśmy trzy znaczki. Kiedy fala uderzyła o dziób, na jednej kartce rozmazał się tusz. Właśnie ją wysłaliśmy jako pierwszą.',
    captions: [
      'Wąska ścieżka między ogrodami a jeziorem.',
      'Czekamy na prom w popołudniowym słońcu.',
      'Błękitne wzgórza zlewające się w oddali.',
    ],
  },
  '2026-08-18': {
    title: 'Za kołem podbiegunowym',
    description:
      'Tydzień na wyspach w pogoni za skrawkami czystego nieba między rybackimi wioskami a granitowymi szczytami.',
    reflection:
      'Rozwiesiliśmy skarpety na kaloryferze i przez kuchenne okno patrzyliśmy na przepływające kutry. O północy wciąż było dość jasno, żeby czytać.',
    captions: [
      'Na drodze między morzem a niebem.',
      'Maleńkie domy u stóp gór.',
      'Jeszcze długo po kolacji było jasno.',
    ],
  },
}

export function polishDemo(trip: Trip): Trip {
  const copy = chapters[trip.id]
  if (!copy) return trip
  const { captions, ...story } = copy
  const entries = trip.entries.map((entry, i) => {
    const note = captions[i] ?? entry.note
    const photo = { ...entry.photo, caption: note }
    return { ...entry, note, photo, photos: [photo] }
  })
  return {
    ...trip,
    ...story,
    entries,
    cover: entries.find((e) => e.photo.id === trip.cover.id)!.photo,
    artifact: { ...trip.artifact, caption: tr(`common.${trip.artifact.type}`) },
  }
}
