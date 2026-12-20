# Design decisions

The lab leads with a photograph from Varenna for Signature Atlas. Below it, four illustrated covers introduce the earlier directions. The [screenshots](docs/screenshots) show the actual interactive maps. A heart records one preferred direction, and Compare designs summarizes the intended use of each.

## Opening the atlas

Living Cartography uses the same SVG compass, paper and contours in the initial HTML and the [Design Lab comparison](docs/screenshots/loading/comparison.jpg). The [desktop opening](docs/screenshots/loading/desktop.jpg) and [night opening on mobile](docs/screenshots/loading/night.jpg) remain visible only while the page is pending. The 180 ms fade allows immediate interaction. Reduced motion shows the complete mark without a transition.

Session and journal requests inside the atlas use a compact status so the globe stays available. Map rendering keeps its own local fallback. Only `/design-lab/loading` simulates delays. Select Continuous to inspect [all three phone previews](docs/screenshots/loading/phones.jpg), or choose a duration and replay to see the transition to a static atlas.

## Page not found

An unknown address leads to [terra incognita](docs/screenshots/not-found/1440x900.jpg). The globe flies to 40.4° S, 40.4° W in the empty South Atlantic, where an island shaped like 404 is drawn coast first, then land and contours. The way home and the demo stay the main actions. Discovering the island is optional. A click on the map or the text button moves closer and stamps today's date. Nothing is stored. The [night view](docs/screenshots/not-found/1440x900-night.jpg) uses the blue hour palette. Reduced motion shows the finished island at once.

## Countries and territories

*Decided on 20 December 2026.* The atlas counts 239 countries and territories. Natural Earth supplies the starting list, but its division of the world is a cartographic choice, so the project decides disputed or surprising cases itself. An entry stays separate when travelers usually treat it as a destination of its own and its status sets it apart from the parent state. Autonomy or a separate ISO code alone is not enough. The [official Polish list of countries and dependent territories](https://www.gov.pl/web/ksng/Urzedowy-wykaz-nazw-panstw-i-terytoriow-niesamodzielnych) (8th edition, 2025) is the first reference, not a strict rule.

| Place | In the atlas | Reason |
|---|---|---|
| Åland | Part of Finland | An [autonomous region of Finland](https://um.fi/the-special-status-of-the-aland-islands). The Polish list does not name it as a dependent territory. It was separate only because Natural Earth draws it that way. |
| Greenland | Separate | Part of the Kingdom of Denmark with its own [self-government](https://english.stm.dk/the-prime-ministers-office/the-unity-of-the-realm/greenland/). The Polish list names it as an autonomous territory of Denmark. It is far from Denmark, and counting it as Denmark would color a huge area after a weekend in Copenhagen. |
| Faroe Islands | Separate | The same status on the Polish list and the same reasoning as Greenland. |
| Hong Kong and Macau | Separate | Both are special administrative regions of China. The [Basic Law](https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html) calls Hong Kong an inalienable part of China and also makes it a [separate customs territory](https://www.basiclaw.gov.hk/en/basiclaw/chapter5.html). The Polish list does not name either one as a dependent territory. They stay separate because travelers plan and remember them apart from mainland China. |

A separate entry describes how visits are counted. It does not express a view on sovereignty or recognition. Disputed borders are covered in the [asset credits](ASSET_CREDITS.md#other-assets).

Marking Finland now colors Åland, and a visit to Mariehamn counts as Finland. The cost is that a traveler can no longer track Åland on its own. Places in Åland keep their names and regions in search.

Some places on the Polish list, such as Gibraltar, French Guiana and Svalbard, are already part of their parent states in the atlas. This decision leaves them unchanged. When changing an entry, update both country layers, the geometry and place scripts, the land areas and the vector archive, add a migration for saved visits, stops, plans and catalog places, and record the reason here.

## Signature Atlas

The globe fills the left side of the spread. Warm paper, green ink and a single tilted print carry the journal on the right. Caveat marks the handwritten place caption. The trip title and story use Fraunces and Inter. The large print expands into the photograph before the narrative appears. The camera stays in place under the story.

At world scale the active photograph anchors the selected location. Zooming reveals topography, labels and stops. A country opens a chapter of visits. Distance and elevation sit inside the journey details. The compact toolbar keeps search and the lighting shortcut within reach. The photographic timeline opens a month slider on demand.

The phone layout trades a fixed column for three panel heights. The middle position keeps the cover and primary action near the thumb. Drag up for the complete itinerary and route details. Keyboard users can activate the grip to cycle positions.

## Modern Atlas

Fraunces gives the title an editorial voice. Inter handles controls and IBM Plex Mono marks dates. Ivory `#F5F2E9`, ocean mist `#D8DFE0`, sage `#A6B7A1`, forest `#527D69`, terracotta `#C47D52` and deep forest `#263C36` guide the design. The rendered sea is slightly more saturated to separate small islands from the background.

The left column follows the hierarchy of an atlas. A place name opens a country chapter with a dated index of visits. Choosing an entry moves to the route plate, whose numbered stops match the map. Route dashes distinguish cycling, walking in the mountains and other journeys. Country color fades as the reader moves closer. Shaded terrain, ocean depth, italic region names and widely spaced country labels reinforce the impression of a printed atlas.

The month scale makes additions and repeat visits easy to compare. The fixed reading column limits the globe on narrow laptops. At the world scale, nearby stops share limited space and a zoom is often necessary.

## Cinematic Earth

Space Grotesk, Inter and IBM Plex Mono sit against space black `#080E19`, navy `#142637` and ocean blue `#294A60`. Aurora `#39C6B4` identifies places and warm gold `#E5B66D` picks out the active route against moonlight `#F2F5F8` type.

A floating photographic still leaves most of the globe visible. The arcs connect successive memories and the active line draws progressively. The light points use real settlement coordinates with artistic brightness. This is the most useful view for chronological playback. Several journeys close together can obscure each other over central Europe.

## Expedition Journal

Fraunces, DM Sans and IBM Plex Mono accompany sand `#EFEDE4`, stone `#C7C9B5`, moss `#8E9C7D`, expedition green `#344D40`, burnt orange `#CC743D` and charcoal `#242B27`. A numbered chapter introduces each trip. The wider left column carries a panorama, coordinates, distance and any available ascent and elevation profile. Below the map a row of photographs opens the different stages.

This composition gives mountain and bicycle journeys room for activity data. A city break has less to fill that space. The phone keeps the profile and moves the full stage gallery into the chapter.

## Living Atlas

An italic Fraunces title, Inter controls and IBM Plex Mono dates accompany a loose photographic print. Daylight uses warm paper `#F6EFE3`, sea green `#2C4843` and terracotta. At night, deep blue `#101D2A`, slate `#213344` and apricot `#FFBC83` frame a still-warm white print. The globe moves to the left, its controls follow it and a contact sheet selects trips directly from their covers.

The map and timeline use photographs as entry points. Nearby pictures share a count badge. A folded year rail leaves more space for the map. Caveat gives print captions and personal reflections a handwritten appearance. Blue hour takes a small amount of color from the current photograph.

Opening the print takes 820 ms with motion enabled. The story follows the order of the stops, with landscape, portrait and panorama layouts. The traveler can read a note, inspect the photograph in the viewer or go straight to the corresponding location. A ticket or postmark closes the chapter. Full-screen covers crop some landscapes on narrow screens. The photo viewer preserves the entire frame.

## Shared conventions

The year dots, selected pin outline, text labels and numbered entries reinforce the color scales. A design switch preserves the current scenario. On phones the map and memory occupy separate vertical regions. The journal panel scrolls independently so dragging over the map can rotate it. Motion respects reduced-motion preferences. All prototypes use the same local dataset and geographic projection engine.
