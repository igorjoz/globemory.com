import { atlasLand, mutedVisit } from '../domain/mapLegend'
import { countriesUrl } from './boundaryUrls'
import { capabilities } from '../domain/signature'
import { cartography } from './cartography'
import type {
  GeoJSONSource,
  Map as WorldMap,
  StyleSpecification,
  ExpressionSpecification,
} from 'maplibre-gl'
import type { FeatureCollection, LineString } from 'geojson'
import type {
  Photo,
  Trip,
  ColoringMode,
  PrototypeTheme,
  NavigationLevel,
  Coordinates,
} from '../domain/model'
import { latestVisits, splitLine, visitColor, yearOf } from '../domain/history'

import { journeyPins } from '../domain/journeys'
import type { UserTrip } from '../domain/journal'
export interface Scene {
  activeStop?: string
  journeys?: UserTrip[]
  focused?: UserTrip
  theme: PrototypeTheme
  dark: boolean
  mode: ColoringMode
  year: number
  trips: Trip[]
  selected?: Trip
  pin?: Photo
  country?: string
  level?: NavigationLevel
  landingPrints?: number
  showPhotos?: boolean
  routeDuration?: number
}
export function pinNames(scene: Scene) {
  const trips = scene.focused ? [scene.focused] : (scene.journeys ?? [])
  return [...new Set(journeyPins(trips).map(({ place }) => place.name))]
}

function grid(): FeatureCollection<LineString> {
  const lines: number[][][] = []
  for (let lon = -165; lon <= 180; lon += 15)
    lines.push([
      [lon, -85],
      [lon, 85],
    ])
  for (let lat = -75; lat <= 75; lat += 15)
    lines.push(Array.from({ length: 37 }, (_, i) => [-180 + i * 10, lat]))
  return {
    type: 'FeatureCollection',
    features: lines.map((coordinates) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates },
    })),
  }
}
const neutralZoom = 9
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] }
export function style(): StyleSpecification {
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      countries: {
        type: 'geojson',
        data: countriesUrl,
        promoteId: 'code',
        maxzoom: 7,
        tolerance: 0.45,
      },
      detail: { type: 'geojson', data: empty },
      lights: { type: 'geojson', data: empty },
      grid: { type: 'geojson', data: grid() },
      pins: { type: 'geojson', data: empty },
      paths: { type: 'geojson', data: empty },
      focus: { type: 'geojson', data: empty, lineMetrics: true },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#bcd4d8' } },
      {
        id: 'land',
        type: 'fill',
        source: 'countries',
        paint: { 'fill-color': '#e9e6d8', 'fill-color-transition': { duration: 500 } },
      },
      {
        id: 'visited',
        source: 'countries',
        type: 'fill',
        paint: {
          'fill-color': ['to-color', ['coalesce', ['feature-state', 'mark'], 'transparent']],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.78, 8, 0.14, neutralZoom, 0],
          'fill-color-transition': { duration: 0, delay: 0 },
        },
      },
      {
        id: 'lakes',
        source: 'detail',
        minzoom: 4,
        type: 'fill',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#adc6ce' },
      },
      {
        id: 'rivers',
        source: 'detail',
        minzoom: 5,
        type: 'line',
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': '#8eacbb', 'line-width': 1 },
      },
      {
        id: 'grid',
        type: 'line',
        source: 'grid',
        paint: { 'line-width': 0.55, 'line-opacity': 0.26 },
      },
      {
        id: 'border',
        type: 'line',
        source: 'countries',
        paint: { 'line-width': 0.65, 'line-opacity': 0.65 },
      },
      {
        id: 'lights',
        type: 'circle',
        source: 'lights',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 2, 1.3],
          'circle-color': '#ffd89c',
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.66, 4, 0],
          'circle-blur': 0.68,
        },
      },
      {
        id: 'outline',
        source: 'countries',
        type: 'line',
        paint: { 'line-color': '#b4603a', 'line-width': 2, 'line-opacity': 0 },
      },
      {
        id: 'hover',
        type: 'fill',
        source: 'countries',
        paint: {
          'fill-color': '#eea565',
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6,
            ['case', ['boolean', ['feature-state', 'hover'], false], 0.54, 0],
            neutralZoom,
            0,
          ],
        },
      },
      {
        id: 'paths',
        type: 'line',
        source: 'paths',
        paint: { 'line-width': 1.4, 'line-opacity': 0.75 },
      },
      {
        id: 'focus',
        type: 'line',
        source: 'focus',
        paint: { 'line-width': 3, 'line-color': '#ce6837' },
      },
      {
        id: 'glow',
        type: 'circle',
        source: 'pins',
        paint: {
          'circle-radius': ['case', ['get', 'active'], 18, 10],
          'circle-opacity': 0.38,
          'circle-blur': 0.55,
          'circle-color': ['get', 'halo'],
        },
      },
      {
        id: 'places',
        type: 'circle',
        source: 'pins',
        paint: {
          'circle-radius': ['case', ['get', 'active'], 7, 4.4],
          'circle-stroke-width': 1.6,
          'circle-stroke-color': 'white',
          'circle-color': ['get', 'color'],
        },
      },
      {
        id: 'cities',
        type: 'symbol',
        source: 'detail',
        minzoom: 5,
        filter: ['==', ['geometry-type'], 'Point'],
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-font': ['sans-serif'],
          'text-padding': 12,
        },
        paint: { 'text-opacity': 0.78, 'text-halo-width': 1 },
      },
      {
        id: 'names',
        type: 'symbol',
        source: 'pins',
        minzoom: 4,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 13,
          'text-anchor': 'top',
          'text-offset': [0, 0.9],
          'text-font': ['sans-serif'],
        },
        paint: { 'text-halo-width': 2 },
      },
    ],
  }
}
// Use spherical interpolation so long flights follow a great circle.
export function arc(a: Coordinates, b: Coordinates): Coordinates[] {
  const rad = Math.PI / 180
  function vector([x, y]: Coordinates) {
    return [
      Math.cos(y * rad) * Math.cos(x * rad),
      Math.cos(y * rad) * Math.sin(x * rad),
      Math.sin(y * rad),
    ]
  }
  const u = vector(a),
    v = vector(b)
  const angle = Math.acos(
    Math.min(
      1,
      Math.max(
        -1,
        u.reduce((s, n, i) => s + n * v[i], 0),
      ),
    ),
  )
  if (Math.abs(Math.sin(angle)) < 1e-8) return [a, b]
  return Array.from({ length: 61 }, (_, i) => {
    const f = i / 60
    const [x, y, z] = u.map((n, j) => n * Math.sin((1 - f) * angle) + v[j] * Math.sin(f * angle))
    return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad]
  })
}
export function updateScene(map: WorldMap, scene: Scene, animate: boolean) {
  const { theme, dark, mode, year, trips, selected, pin } = scene
  const cinematic = theme === 'cinematic-earth',
    expedition = theme === 'expedition-journal'
  const modern = capabilities(theme).shadedRelief
  const sea = dark
    ? cinematic
      ? '#10273e'
      : '#193748'
    : expedition
      ? '#b8cbca'
      : modern
        ? '#bcd4d8'
        : '#bfd7dd'
  const land =
    theme === 'signature-atlas'
      ? atlasLand(dark)
      : dark
        ? cinematic
          ? '#26475b'
          : '#38565a'
        : expedition
          ? '#e1e1cd'
          : modern
            ? '#e9e6d8'
            : '#f2eee0'
  const accent = dark ? '#ffc16e' : '#c55528'
  const visits = latestVisits(trips)
  const color = (date: string) => visitColor(mode, theme, yearOf(date), year)
  const pairs = [...visits].map(([code, p]) => [
    code,
    scene.country && scene.country !== code ? mutedVisit(dark) : color(p.date),
  ])
  const [first, ...rest] = pairs
  const fill: ExpressionSpecification = [
    'match',
    ['get', 'code'],
    first?.[0] ?? '',
    first?.[1] ?? land,
    ...rest.flat(),
    land,
  ]
  map.setPaintProperty('sea', 'background-color', sea)
  map.setPaintProperty('lakes', 'fill-color', sea)
  const labels = pinNames(scene)
  map.setFilter(
    'cities',
    labels.length
      ? [
          'all',
          ['==', ['geometry-type'], 'Point'],
          ['!', ['in', ['get', 'name'], ['literal', labels]]],
        ]
      : ['==', ['geometry-type'], 'Point'],
  )
  map.setPaintProperty('cities', 'text-color', dark ? '#ebf3fc' : '#394946')
  map.setPaintProperty('cities', 'text-halo-color', dark ? '#142637' : '#faf9ef')
  // At trail scale tone down the country wash so the route stays legible.
  map.setPaintProperty(
    'land',
    'fill-color',
    visits.size ? ['interpolate', ['linear'], ['zoom'], 4, fill, neutralZoom, land] : land,
  )
  map.setPaintProperty('grid', 'line-color', dark ? '#7babb8' : '#768c86')
  map.setPaintProperty('border', 'line-color', dark ? '#88b4c4' : '#7c938d')
  map.setPaintProperty('names', 'text-color', dark ? 'white' : '#1c362e')
  map.setPaintProperty('names', 'text-halo-color', dark ? '#132c38' : '#faf9ef')
  const photos = trips
    .flatMap((t) => t.entries.map((e) => e.photo))
    .filter((p) => !scene.country || p.place.country.code === scene.country)
  const data = (id: string, features: FeatureCollection['features']) =>
    map.getSource<GeoJSONSource>(id)!.setData({ type: 'FeatureCollection', features })
  data(
    'pins',
    photos.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: p.place.position },
      properties: {
        id: p.id,
        name: p.place.name,
        active: p.id === pin?.id,
        numbered: modern && !scene.country && selected?.id === p.tripId,
        halo: dark ? '#ffbf6a' : '#793818',
        color: p.id === pin?.id ? accent : color(p.date),
        primary: p.id === visits.get(p.place.country.code)?.id || p.id === pin?.id,
      },
    })),
  )
  for (const property of ['circle-opacity', 'circle-stroke-opacity'] as const) {
    map.setPaintProperty('places', property, [
      'step',
      ['zoom'],
      1,
      4.65,
      ['case', ['get', 'numbered'], 0, 1],
    ])
  }
  map.setPaintProperty(
    'glow',
    'circle-opacity',
    scene.focused?.stops.length === 1 ? ['step', ['zoom'], 0.38, 5, 0] : 0.38,
  )
  map.setLayoutProperty('names', 'text-offset', [0, scene.focused ? 1.7 : modern ? 1.26 : 0.9])
  const cleanupCartography = cartography(map, scene)
  const reveal = () => {
    const detail = map.getSource<GeoJSONSource>('detail')!
    if (map.getZoom() >= 3.7 && typeof detail.serialize().data !== 'string')
      detail.setData('/geo/detail.json')
    const layers = scene.focused ? ['glow', 'places'] : ['glow', 'places', 'names']
    for (const layer of layers)
      map.setFilter(layer, map.getZoom() < 3.7 ? ['==', ['get', 'primary'], true] : null)
  }
  reveal()
  let detailed = map.getZoom() >= 3.7
  const visibility = () => {
    if (map.getZoom() >= 3.7 !== detailed) {
      detailed = !detailed
      reveal()
    }
  }
  map.on('zoom', visibility)
  const lines = (points: Coordinates[]) =>
    splitLine(points)
      .filter((points) => points.length > 1)
      .map((coordinates) => ({
        type: 'Feature' as const,
        geometry: { type: 'LineString' as const, coordinates },
        properties: {},
      }))
  const routes = scene.country
    ? []
    : trips.filter((t) => t.id !== selected?.id).flatMap((t) => lines(t.route.points))
  if (cinematic)
    for (let i = 1; i < trips.length; i++)
      routes.push(...lines(arc(trips[i - 1].cover.place.position, trips[i].cover.place.position)))
  data('paths', routes)
  map.setPaintProperty('paths', 'line-color', dark ? '#f9c880' : '#a44b2e')
  map.setPaintProperty(
    'paths',
    'line-opacity',
    cinematic ? 0.58 : ['interpolate', ['linear'], ['zoom'], 1, 0, 4, 0.72],
  )
  const focusLines = scene.country
    ? trips
        .filter((t) => t.entries.some((e) => e.place.country.code === scene.country))
        .flatMap((t) => lines(t.route.points))
    : selected
      ? lines(selected.route.points)
      : []
  if (cinematic && selected) {
    const from = trips[trips.indexOf(selected) - 1]?.cover.place
    if (from) focusLines.push(...lines(arc(from.position, selected.cover.place.position)))
  }
  if (scene.journeys) {
    const visible = scene.focused ? [scene.focused] : scene.journeys
    const pins = journeyPins(visible).map(({ id, place, journey }) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: place.position },
      properties: {
        id,
        journey,
        name: place.name,
        primary: true,
        active: id === scene.activeStop,
        numbered: scene.focused?.stops.length === 1,
        halo: accent,
        color: scene.focused ? '#a44726' : accent,
      },
    }))
    data('pins', pins)
    const paths = visible.flatMap((trip) =>
      trip.stops
        .slice(1)
        .flatMap(({ place }, i) => lines(arc(trip.stops[i].place.position, place.position))),
    )
    data(scene.focused ? 'focus' : 'paths', paths)
    if (!scene.focused) map.setPaintProperty('paths', 'line-opacity', 0.66)
  }
  if (!scene.focused) data('focus', focusLines)
  let frame = 0
  const start = performance.now()
  function draw(now: number) {
    const progress =
      animate && selected && !scene.country
        ? Math.min(1, Math.max(0, (now - start) / (scene.routeDuration ?? 1600)))
        : 1
    map.setPaintProperty('focus', 'line-gradient', [
      'step',
      ['line-progress'],
      accent,
      progress,
      'rgba(0,0,0,0)',
    ])
    if (progress < 1) frame = requestAnimationFrame(draw)
  }
  draw(start)
  return () => {
    cleanupCartography()
    cancelAnimationFrame(frame)
    map.off('zoom', visibility)
  }
}

const painted = new WeakMap<WorldMap, ReadonlyMap<string, string>>()

// The detailed source is installed lazily, often after the initial marks.
export function initializeDetailedMarks(map: WorldMap) {
  painted.get(map)?.forEach((mark, id) => {
    map.setFeatureState({ source: 'geography', sourceLayer: 'land', id }, { mark })
  })
}

// Keep the layer and its tiles stable while editing or acknowledging a save.
export function paintMarks(map: WorldMap, colors?: ReadonlyMap<string, string>) {
  const previous = painted.get(map)
  const detailed = map.getSource('geography')
  function set(id: string, mark: string | null) {
    map.setFeatureState({ source: 'countries', id }, { mark })
    if (detailed) map.setFeatureState({ source: 'geography', sourceLayer: 'land', id }, { mark })
  }
  previous?.forEach((_, id) => {
    if (!colors?.has(id)) set(id, null)
  })
  colors?.forEach((mark, id) => {
    if (previous?.get(id) !== mark) set(id, mark)
  })
  if (colors) painted.set(map, colors)
  else painted.delete(map)
}
