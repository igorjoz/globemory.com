import type { Map as WorldMap, LayerSpecification, ExpressionSpecification } from 'maplibre-gl'
import { language } from '../i18n'
export type StreetMode = 'auto' | 'atlas' | 'street'

function regionalLabels(map: WorldMap, end: number) {
  map.setLayerZoomRange('cities', 5, end)
  if (map.getLayer('towns')) map.setLayerZoomRange('towns', 7, Math.max(7, end))
}

// Keep the atlas underneath the optional street tiles, including when a tile fails.
export function streets(map: WorldMap, mode: StreetMode, dark: boolean, stops: string[]) {
  if (mode === 'atlas') return
  const start = mode === 'auto' ? 9 : 6
  const id = 'street-map'
  const ink = dark ? '#eff4ea' : '#254343',
    paper = dark ? '#182f39' : '#fbf8ed',
    water = dark ? '#10304a' : '#93ccdc'
  const name: ExpressionSpecification = [
    'coalesce',
    ['get', 'name:' + language()],
    ['get', 'name'],
    ['get', 'name:latin'],
    '',
  ]
  const opacity: ExpressionSpecification = [
    'interpolate',
    ['linear'],
    ['zoom'],
    start,
    0,
    start + 1,
    1,
  ]
  const layers: LayerSpecification[] = []
  function fill(layer: string, color: string, minzoom = start) {
    layers.push({
      id: 'street-' + layer,
      type: 'fill',
      source: id,
      'source-layer': layer,
      minzoom,
      paint: { 'fill-color': color, 'fill-opacity': opacity },
    })
  }
  fill('landuse', dark ? '#213d46' : '#e9e6d9')
  fill('landcover', dark ? '#23483f' : '#c6ddba')
  fill('park', dark ? '#285443' : '#b2d8af', 10)
  fill('water', water)
  fill('building', dark ? '#405660' : '#d3c9b8', 14)
  const major: ExpressionSpecification = [
    'in',
    ['get', 'class'],
    ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']],
  ]
  for (const [key, layer, color, from, weight] of [
    ['river', 'waterway', water, 10, 1.3],
    ['outline', 'transportation', dark ? '#182e38' : '#bcb8a9', start, 2.4],
    ['road', 'transportation', dark ? '#657881' : '#fffdf7', start, 1.3],
    ['rail', 'transportation', dark ? '#b8c2bd' : '#838e87', 11, 0.65],
  ] as const) {
    const rail = key === 'rail'
    layers.push({
      id: 'street-' + key,
      type: 'line',
      source: id,
      'source-layer': layer,
      minzoom: from,
      filter:
        layer === 'waterway'
          ? ['==', ['geometry-type'], 'LineString']
          : rail
            ? ['==', ['get', 'class'], 'rail']
            : ['all', ['!=', ['get', 'class'], 'rail'], ['step', ['zoom'], major, 12, true]],
      paint: {
        'line-color': key === 'road' ? ['case', major, dark ? '#c29760' : '#f9ce87', color] : color,
        'line-width': [
          'interpolate',
          ['exponential', 1.45],
          ['zoom'],
          9,
          0.7 * weight,
          14,
          ['case', major, 3 * weight, weight],
          17,
          ['case', major, 7 * weight, 3 * weight],
        ],
        'line-opacity': opacity,
        ...(rail ? { 'line-dasharray': [3, 2] } : {}),
      },
    })
  }
  for (const road of [true, false]) {
    layers.push({
      id: road ? 'street-names' : 'street-places',
      type: 'symbol',
      source: id,
      'source-layer': road ? 'transportation_name' : 'place',
      minzoom: road ? 12 : start,
      filter: road
        ? ['step', ['zoom'], major, 14, true]
        : [
            'all',
            [
              'in',
              ['get', 'class'],
              [
                'literal',
                [
                  'city',
                  'town',
                  'village',
                  'suburb',
                  'neighbourhood',
                  'quarter',
                  'borough',
                  'hamlet',
                ],
              ],
            ],
            ['!', ['in', name, ['literal', stops]]],
            ['!', ['in', ['get', 'name'], ['literal', stops]]],
          ],
      layout: {
        'text-field': name,
        'text-font': ['sans-serif'],
        'text-size': road ? 12 : 14,
        'text-padding': road ? 5 : 10,
        'symbol-placement': road ? 'line' : 'point',
        'symbol-spacing': 300,
      },
      paint: { 'text-color': ink, 'text-halo-color': paper, 'text-halo-width': 1.6 },
    })
  }
  map.addSource(id, {
    type: 'vector',
    tiles: [location.origin + '/api/v1/map/tiles/{z}/{x}/{y}.pbf'],
    minzoom: 6,
    maxzoom: 14,
  })
  for (const layer of layers) map.addLayer(layer, 'paths')
  regionalLabels(map, start)
  let fallback = false
  let fading = false
  function failed(event: unknown) {
    if (
      !fallback &&
      event &&
      typeof event === 'object' &&
      'sourceId' in event &&
      event.sourceId === id
    ) {
      fallback = true
      regionalLabels(map, 24)
    }
  }
  map.on('error', failed)
  const host = map.getContainer()
  const update = () => host.toggleAttribute('data-streets', map.getZoom() >= start)
  update()
  map.on('zoom', update)
  const retry = () => {
    fallback = false
    if (!fading) regionalLabels(map, start)
    map.refreshTiles(id)
  }
  window.addEventListener('online', retry)
  function fade(out: boolean) {
    if (fading === out) return
    fading = out
    regionalLabels(map, out || fallback ? 24 : start)
    for (const layer of layers) {
      const key =
        layer.type === 'symbol'
          ? 'text-opacity'
          : layer.type === 'fill'
            ? 'fill-opacity'
            : 'line-opacity'
      map.setPaintProperty(layer.id, `${key}-transition` as const, { duration: fadeDuration })
      map.setPaintProperty(layer.id, key, out ? 0 : layer.type === 'symbol' ? 1 : opacity)
    }
  }
  function dispose() {
    map.off('error', failed)
    map.off('zoom', update)
    window.removeEventListener('online', retry)
    host.removeAttribute('data-streets')
    if (!map.getSource(id)) return
    for (const layer of layers) if (map.getLayer(layer.id)) map.removeLayer(layer.id)
    map.removeSource(id)
    regionalLabels(map, 24)
  }
  return { fade, dispose }
}

const fadeDuration = 220

// Don't clamp the camera until the street view has zoomed out to the atlas limit.
export function returnToAtlas(
  map: WorldMap,
  layers: NonNullable<ReturnType<typeof streets>>,
  done: () => void,
  interrupted: () => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let moving = false
  function finish() {
    moving = false
    // A drag or another camera action can end the flight early. Keep that view.
    if (map.getZoom() > 10.001) {
      interrupted()
      return
    }
    map.setMaxZoom(10)
    layers.fade(true)
    timer = setTimeout(done, fadeDuration)
  }
  const delta = map.getZoom() - 10
  if (delta > 0) {
    map.stop()
    moving = true
    map.once('moveend', finish)
    map.easeTo({ zoom: 10, duration: Math.min(900, Math.max(400, 320 + delta * 100)) })
  } else finish()
  return () => {
    map.off('moveend', finish)
    if (moving) map.stop()
    clearTimeout(timer)
  }
}
