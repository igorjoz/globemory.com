import { countryName, language, tr } from '../i18n'
import { LngLat } from 'maplibre-gl'
import type { Map as WorldMap } from 'maplibre-gl'
import type { Coordinates, Photo } from '../domain/model'
import { capabilities } from '../domain/signature'
import { photoUrl, yearOf } from '../domain/history'
import labels from './labels.json'
import capitals from './capitals.json'
import { journeyDate, journeyName, journeyPins, visibleStopNumbers } from '../domain/journeys'
import type { Scene } from './layers'

interface Annotation {
  name: string
  position: Coordinates
  kind: 'ocean' | 'country' | 'mountain' | 'city' | 'print' | 'sequence'
  min: number
  max: number
  cover?: { id: string; tripId: string; year: string; chosen: boolean }
  photo?: Photo
}
const oceans: [string, number, number][] = [
  ['North Atlantic', -29, 30],
  ['South Atlantic', -15, -22],
  ['Pacific Ocean', -148, 14],
  ['Pacific Ocean', 159, -9],
  ['Indian Ocean', 76, -14],
  ['Mediterranean Sea', 19, 35],
  ['Arabian Sea', 63, 15],
  ['Norwegian Sea', 0, 69],
]
const regions: [string, number, number][] = [
  ['Alps', 9, 46.6],
  ['Dolomites', 12, 46.4],
  ['Carpathians', 24, 47.5],
  ['Atlas Mountains', -6, 31.7],
  ['Sahara', 10, 23],
  ['Himalayas', 84, 29],
  ['Pyrenees', 0.7, 42.7],
  ['Rocky Mountains', -111, 46],
  ['Andes', -71, -20],
  ['Tuscany', 11, 43.4],
  ['Hokkaido', 143, 43.4],
  ['Dalmatia', 16, 43.5],
  ['Catalonia', 1.8, 41.7],
]
const polishRegions: Record<string, string> = {
  'North Atlantic': 'Atlantyk Północny',
  'South Atlantic': 'Atlantyk Południowy',
  'Pacific Ocean': 'Ocean Spokojny',
  'Indian Ocean': 'Ocean Indyjski',
  'Mediterranean Sea': 'Morze Śródziemne',
  'Arabian Sea': 'Morze Arabskie',
  'Norwegian Sea': 'Morze Norweskie',
  Alps: 'Alpy',
  Dolomites: 'Dolomity',
  Carpathians: 'Karpaty',
  'Atlas Mountains': 'Atlas',
  Himalayas: 'Himalaje',
  Pyrenees: 'Pireneje',
  'Rocky Mountains': 'Góry Skaliste',
  Andes: 'Andy',
  Tuscany: 'Toskania',
  Dalmatia: 'Dalmacja',
  Catalonia: 'Katalonia',
  Warsaw: 'Warszawa',
  London: 'Londyn',
  Rome: 'Rzym',
  Paris: 'Paryż',
  Vienna: 'Wiedeń',
  Prague: 'Praga',
  Lisbon: 'Lizbona',
  Madrid: 'Madryt',
  Brussels: 'Bruksela',
  Copenhagen: 'Kopenhaga',
  Athens: 'Ateny',
  Stockholm: 'Sztokholm',
  Kyiv: 'Kijów',
  Vilnius: 'Wilno',
  Riga: 'Ryga',
  Budapest: 'Budapeszt',
}
const typography = (): Annotation[] => [
  ...oceans.map(([name, x, y]): Annotation => ({
    kind: 'ocean',
    name: language() === 'pl' ? (polishRegions[name] ?? name) : name,
    position: [x, y],
    min: name.endsWith('Sea') ? 3.5 : 0,
    max: 5,
  })),
  ...regions.map(([name, x, y]): Annotation => ({
    kind: 'mountain',
    name: language() === 'pl' ? (polishRegions[name] ?? name) : name,
    position: [x, y],
    min: name === 'Sahara' ? 1.5 : 3.3,
    max: 7.8,
  })),
  ...labels.map(([code, name, x, y, rank]): Annotation => ({
    name: countryName({ code: String(code), name: String(name) }),
    position: [+x, +y],
    kind: 'country',
    min: +rank * 0.65 + 0.55,
    max: 6,
  })),
  ...capitals.map(([name, x, y]): Annotation => ({
    name: language() === 'pl' ? (polishRegions[String(name)] ?? String(name)) : String(name),
    position: [+x, +y],
    kind: 'city',
    min: 4.1,
    max: 5.5,
  })),
]
function candidates(scene: Scene) {
  const entries = scene.trips.flatMap((t) => t.entries)
  const { geographicLabels, photoMarkers } = capabilities(scene.theme)
  const combined = geographicLabels && photoMarkers
  const rows: Annotation[] = []
  if (geographicLabels) {
    const stops = scene.country ? [] : (scene.selected?.entries ?? [])
    rows.push(
      ...stops.map(({ place, photo }, i): Annotation => ({
        kind: 'sequence',
        name: String(i + 1),
        position: place.position,
        min: 4.65,
        max: 11,
        photo,
      })),
    )
  }
  if (scene.journeys) {
    const journeys = [...scene.journeys]
      .reverse()
      .sort((a, b) => Number(b.id === scene.focused?.id) - Number(a.id === scene.focused?.id))
    for (const t of journeys) {
      const id = t.coverPhotoId
      const stop = id && t.stops.find((s) => s.photoIds.includes(id))
      if (id && stop && !scene.focused)
        rows.push({
          kind: 'print',
          name: journeyName(t),
          position: stop.place.position,
          min: 0,
          max: 24,
          cover: {
            id,
            tripId: t.id,
            year: journeyDate(t)?.slice(0, 4) ?? '',
            chosen: false,
          },
        })
    }
  }
  if (!photoMarkers || scene.showPhotos === false)
    return geographicLabels ? [...rows, ...typography()] : []
  const covers = scene.trips
    .map((t) =>
      !scene.country || t.cover.place.country.code === scene.country
        ? t.cover
        : t.entries.find((e) => e.place.country.code === scene.country)?.photo,
    )
    .reverse()
  const photos =
    scene.landingPrints !== undefined
      ? covers.reverse().slice(0, scene.landingPrints)
      : scene.country
        ? covers
        : combined && scene.level !== 'world'
          ? [scene.pin]
          : [scene.pin, ...covers, ...(combined ? [] : entries.map((e) => e.photo))]
  const seen = new Set<string>()
  const prints = photos.flatMap((photo): Annotation[] => {
    if (!photo || seen.has(photo.id)) return []
    seen.add(photo.id)
    return [
      {
        kind: 'print',
        name: photo.place.name,
        position: photo.place.position,
        min:
          combined && !scene.country && photo !== scene.pin && scene.landingPrints === undefined
            ? 3
            : 0,
        max: 11,
        photo,
      },
    ]
  })
  return [...rows, ...prints, ...(geographicLabels ? typography() : [])]
}

export function mountAnnotations(
  map: WorldMap,
  host: HTMLDivElement,
  scene: Scene,
  select: (p: Photo, zoom?: number) => void,
  journey: (id: string) => void,
) {
  const fragment = document.createDocumentFragment()
  const rows = candidates(scene).map((a) => {
    const el = document.createElement(a.photo || a.cover ? 'button' : 'span')
    el.className = 'annotation ' + a.kind
    if (a.cover) {
      const cover = a.cover
      el.setAttribute('aria-label', tr('map.openJourney') + ' ' + a.name)
      el.onclick = () => journey(cover.tripId)
      el.classList.toggle('chosen', cover.chosen)
      el.append(document.createElement('small'))
      el.style.setProperty('--tilt', ((parseInt(cover.id.slice(0, 2), 16) % 7) - 3) * 1.6 + 'deg')
    } else if (a.photo) {
      const photo = a.photo
      el.setAttribute(
        'aria-label',
        a.kind === 'print'
          ? tr('map.visit') + ' ' + a.name
          : tr('map.stop') + ' ' + a.name + ' · ' + photo.place.name,
      )
      el.onclick = () => {
        // A second click on a dense group should separate more of its photos.
        const zoom = el.dataset.more ? Math.min(10, Math.max(3.5, map.getZoom() + 1.75)) : undefined
        select(photo, zoom)
      }
      el.classList.toggle('chosen', photo === scene.pin)
      if (a.kind === 'print') {
        el.append(document.createElement('small'))
        el.style.setProperty('--tilt', ((Number(photo.id) % 7) - 3) * 1.6 + 'deg')
      } else el.textContent = a.name
    } else el.textContent = a.name
    el.hidden = true
    fragment.append(el)
    return { ...a, el }
  })
  const stops = journeyPins(scene.focused ? [scene.focused] : []).map(({ id, place, number }) => {
    const el = document.createElement('span')
    el.className = 'annotation journey-number' + (id === scene.activeStop ? ' selected-stop' : '')
    el.setAttribute('aria-hidden', 'true')
    el.textContent = String(number)
    if (scene.focused?.stops.length === 1) el.dataset.caption = place.name
    el.hidden = true
    fragment.append(el)
    return { id, position: place.position, el }
  })
  if (!rows.length && !stops.length) return () => {}
  host.append(fragment)
  let labeled: string[] | undefined
  let visible = new Set<HTMLElement>()
  // Positions are MapLibre projections, recomputed outside React while dragging.
  function place() {
    const w = host.clientWidth,
      h = host.clientHeight,
      zoom = map.getZoom()
    const occupied: { x: number; y: number; w: number; h: number }[] = []
    const isGlobe = map.getProjection().type === 'globe'
    const cos = Math.cos((map.getCenter().lat * Math.PI) / 180)
    const radius = (512 * 2 ** zoom) / (2 * Math.PI * cos)
    const disc = radius / Math.sqrt(1 + (2 * radius) / (h * 1.5))
    const combined = scene.theme === 'signature-atlas'
    const limit = w < 600 ? 3 : combined ? 4 : 6
    const prints: { x: number; y: number; el: HTMLElement; date: string; count: number }[] = []
    if (capabilities(scene.theme).geographicLabels)
      for (const t of scene.trips)
        for (const e of t.entries) {
          if (scene.country && e.place.country.code !== scene.country) continue
          const { x, y } = map.project(e.place.position)
          occupied.push({
            x,
            y: y + 9,
            w: zoom >= 4 ? e.place.name.length * 7 + 18 : 22,
            h: zoom >= 4 ? 43 : 20,
          })
        }
    const next = new Set<HTMLElement>()
    if (stops.length) {
      const points = stops.map(({ position }) => map.project(position))
      const show = visibleStopNumbers(zoom, points)
      const ids: string[] = []
      stops.forEach(({ id, position, el }, i) => {
        const { x, y } = points[i]
        if (x < 0 || y < 0 || x > w || y > h) return
        if (isGlobe && map.unproject(points[i]).distanceTo(LngLat.convert(position)) > 5000) return
        const numbered = show[i] && x >= 13 && y >= 13 && x <= w - 13 && y <= h - 13
        const size = numbered ? 36 : 16
        occupied.push({ x, y, w: size, h: size })
        if (!numbered) return
        ids.push(id)
        next.add(el)
        el.hidden = false
        el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
      })
      // Keep native label collision handling, but omit captions that would cover nearby dots.
      if (ids.length !== labeled?.length || ids.some((id, i) => id !== labeled?.[i])) {
        map.setFilter('names', [
          'in',
          ['get', 'id'],
          ['literal', scene.focused?.stops.length === 1 ? [] : ids],
        ])
        labeled = ids
      }
    }
    for (const a of rows) {
      const { el, kind } = a
      if (zoom + (w < 600 && !a.photo ? 1 : 0) < a.min || zoom > a.max) continue
      const point = map.project(a.position)
      const { x, y } = point
      if (x < 8 || y < 8 || x > w - 8 || y > h - 8) continue
      if (isGlobe && map.unproject(point).distanceTo(LngLat.convert(a.position)) > 5000) continue
      const distance = Math.hypot(x - w / 2, y - h / 2)
      const opacity = isGlobe && zoom < 6 ? Math.min(1, (disc - distance) / (disc * 0.16)) : 1
      if (opacity < 0.32) continue
      const isPrint = kind === 'print'
      const width = isPrint
        ? w < 600
          ? 56
          : 71
        : kind === 'sequence'
          ? 20
          : a.name.length * (kind === 'ocean' ? 9 : 7.6) + 14
      const height = isPrint ? (w < 600 ? 59 : 70) : 23
      const offset = (w < 600 ? 37 : 46) + (combined ? 8 : 0)
      const top = isPrint ? y - offset : y
      if (x < width / 2 || x > w - width / 2 || top < height / 2 || top > h - height / 2) continue
      if (!a.photo && !a.cover && x > w - 280 && (top > h - 44 || top < 50)) continue
      if (isPrint) {
        const cluster = prints.find(
          (p) => Math.abs(p.x - x) < width && Math.abs(p.y - top) < height,
        )
        if (cluster) {
          cluster.count++
          continue
        }
        if (prints.length >= limit) continue
        if (
          combined &&
          occupied.some(
            (b) =>
              Math.abs(x - b.x) < (width + b.w) / 2 &&
              Math.abs(top - b.y) < (height + b.h) / 2 &&
              (b.w === 20 || (zoom >= 3.7 && (a.cover ? !a.cover.chosen : a.photo !== scene.pin))),
          )
        )
          continue
        prints.push({
          x,
          y: top,
          el,
          date: a.cover?.year ?? String(yearOf(a.photo!.date)),
          count: 1,
        })
        if (el.childElementCount === 1) {
          const img = new Image()
          img.alt = ''
          img.src = a.cover ? '/api/v1/photos/' + a.cover.id + '/thumbnail' : photoUrl(a.photo!)
          el.prepend(img)
        }
      } else if (
        occupied.some(
          (b) =>
            Math.abs(x - b.x) < (width + b.w) / 2 &&
            Math.abs(top - b.y) < (height + b.h) / 2 &&
            (kind !== 'sequence' || b.w === 20),
        )
      )
        continue
      occupied.push({ x, y: top, w: width, h: height })
      next.add(el)
      if (el.hidden) el.hidden = false
      el.style.opacity = String(opacity)
      el.style.transform =
        'translate(' + x + 'px,' + top + 'px) translate(-50%,-50%) rotate(var(--tilt,0deg))'
    }
    for (const el of visible) if (!next.has(el)) el.hidden = true
    visible = next
    for (const { el, date, count } of prints) {
      if (el.lastChild!.textContent !== date) el.lastChild!.textContent = date
      const badge = count > 1 ? '+' + (count - 1) : undefined
      if (el.dataset.more !== badge) {
        if (badge) el.dataset.more = badge
        else delete el.dataset.more
      }
    }
  }
  place()
  map.on('idle', place)
  map.on('move', place)
  map.on('resize', place)
  return () => {
    map.off('idle', place)
    map.off('move', place)
    map.off('resize', place)
    host.replaceChildren()
  }
}
