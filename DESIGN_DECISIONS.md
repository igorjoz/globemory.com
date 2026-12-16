# Design decisions

The opening page treats the four directions as a collection of travel book covers. Its warm paper, thin contour lines and small flight path lead into four equal choices. Each cover is an illustration. The [screenshots](docs/screenshots) show the actual interactive maps. A heart records one preferred direction, and Compare designs summarizes the intended use of each.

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
