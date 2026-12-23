import {
  addProtocol,
  type MapSourceDataEvent,
  type Map as WorldMap,
  type ExpressionSpecification,
} from 'maplibre-gl'
import contour from 'maplibre-contour'
import { PMTiles } from 'pmtiles'
import { initializeDetailedMarks } from './layers'
import { showTerrain } from './terrain'

// One worker and tile cache across scenes and map remounts. This module loads on approach.
const elevation = new contour.DemSource({
  url: location.origin + '/api/v1/terrain/{z}/{x}/{y}.png',
  encoding: 'terrarium',
  maxzoom: 11,
  worker: true,
  cacheSize: 96,
})
addProtocol(elevation.sharedDemProtocolId, (request, controller) =>
  elevation.sharedDemProtocolV4({ url: request.url }, controller),
)
addProtocol(elevation.contourProtocolId, (request, controller) =>
  elevation.contourProtocolV4({ url: request.url }, controller),
)
const archive = new PMTiles(location.origin + '/geo/topography-v1.pmtiles')
addProtocol('atlas-vector', async ({ url }, controller) => {
  const [z, x, y] = url.slice('atlas-vector://'.length).split('/').map(Number)
  const tile = await archive.getZxy(z, x, y, controller.signal)
  return { data: tile?.data ?? new ArrayBuffer(0) }
})

const settlements = new PMTiles(location.origin + '/geo/settlements-v1.pmtiles')
addProtocol('atlas-places', async ({ url }, controller) => {
  const [z, x, y] = url.slice('atlas-places://'.length).split('/').map(Number)
  const tile = await settlements.getZxy(z, x, y, controller.signal)
  return { data: tile?.data ?? new ArrayBuffer(0) }
})

const countryLayers = ['land', 'visited', 'border', 'outline', 'hover']
const waterLayers = ['rivers', 'lakes']
const reliefLayers = ['shade', 'contours', 'elevations']
const vectors = 'geography'
const failed = new WeakMap<WorldMap, Set<string>>()
const loaded = new WeakSet<WorldMap>()

function install(map: WorldMap) {
  map.addSource(vectors, {
    promoteId: { land: 'code' },
    type: 'vector',
    tiles: ['atlas-vector://{z}/{x}/{y}'],
    minzoom: 4,
    maxzoom: 7,
  })
  initializeDetailedMarks(map)
  map.addSource('settlements', {
    type: 'vector',
    tiles: ['atlas-places://{z}/{x}/{y}'],
    minzoom: 7,
    maxzoom: 7,
  })
  // Keep the Natural Earth labels above this optional layer for collision priority.
  map.addLayer(
    {
      id: 'towns',
      type: 'symbol',
      source: 'settlements',
      'source-layer': 'settlements',
      minzoom: 7,
      maxzoom: Math.max(7, map.getLayer('cities')?.maxzoom ?? 24),
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['sans-serif'],
        'symbol-sort-key': ['-', 0, ['get', 'pop']],
        'text-size': ['step', ['get', 'start'], 12, 8, 11, 10, 10],
        'text-padding': 8,
      },
      paint: { 'text-halo-width': 1.25, 'text-opacity': 0.82 },
    },
    'cities',
  )
  map.addSource('heights', {
    type: 'raster-dem',
    encoding: 'terrarium',
    tileSize: 256,
    minzoom: 5,
    maxzoom: 11,
    tiles: [elevation.sharedDemProtocolUrl],
  })
  map.addLayer(
    {
      id: 'shade',
      type: 'hillshade',
      source: 'heights',
      minzoom: 4,
      paint: {
        'hillshade-method': 'multidirectional',
        'hillshade-illumination-anchor': 'map',
        'hillshade-illumination-direction': [285, 315, 345],
        'hillshade-illumination-altitude': [30, 30, 30],
        'hillshade-exaggeration': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4,
          0,
          5.5,
          0.37,
          8,
          0.28,
          10,
          0.23,
        ],
      },
    },
    'lakes',
  )
  map.addSource('isolines', {
    type: 'vector',
    minzoom: 8,
    maxzoom: 10,
    tiles: [
      elevation.contourProtocolUrl({
        thresholds: { 8: [250, 1000], 9: [100, 500], 10: [50, 250] },
        contourLayer: 'lines',
        elevationKey: 'ele',
        levelKey: 'level',
      }),
    ],
  })
  const major: ExpressionSpecification = ['==', ['get', 'level'], 1]
  map.addLayer(
    {
      id: 'contours',
      type: 'line',
      source: 'isolines',
      'source-layer': 'lines',
      minzoom: 8,
      filter: ['!=', ['get', 'ele'], 0],
      paint: {
        'line-width': ['case', major, 0.85, 0.5],
        'line-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8,
          ['case', major, 0.22, 0.1],
          8.35,
          ['case', major, 0.36, 0.17],
          10,
          ['case', major, 0.32, 0.14],
        ],
      },
    },
    'lakes',
  )
  map.addLayer(
    {
      id: 'elevations',
      type: 'symbol',
      source: 'isolines',
      'source-layer': 'lines',
      minzoom: 8.5,
      filter: ['all', major, ['>', ['get', 'ele'], 0]],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 280,
        'text-field': ['concat', ['get', 'ele'], ' m'],
        'text-font': ['sans-serif'],
        'text-size': 10,
        'text-padding': 26,
        'text-max-angle': 50,
      },
      paint: { 'text-halo-width': 1, 'text-opacity': 0.82 },
    },
    'paths',
  )
  map.addLayer(
    {
      id: 'fine-rivers',
      type: 'line',
      source: vectors,
      'source-layer': 'rivers',
      minzoom: 5,
      paint: {
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          5,
          ['case', ['<=', ['get', 'rank'], 4], 0.85, 0.45],
          10,
          ['case', ['<=', ['get', 'rank'], 6], 2, 0.95],
        ],
        'line-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          5,
          ['case', ['<=', ['get', 'rank'], 5], 0.65, 0],
          7,
          ['case', ['<=', ['get', 'rank'], 9], 0.8, 0],
          8,
          0.86,
        ],
      },
    },
    'lakes',
  )
  map.addLayer(
    { id: 'fine-lakes', type: 'fill', source: vectors, 'source-layer': 'lakes', minzoom: 4 },
    'lakes',
  )
}

// Switch all country layers together so pointer picking and visible fills always agree.
function selectVectors(map: WorldMap, enabled: boolean) {
  for (const id of [...countryLayers, ...waterLayers]) {
    if (!map.getLayer(id)) continue
    const max = enabled && loaded.has(map) ? 4 : 24
    if (map.getLayer(id)?.maxzoom !== max)
      map.setLayerZoomRange(id, id === 'rivers' ? 5 : id === 'lakes' ? 4 : 0, max)
    map.setLayoutProperty('fine-' + id, 'visibility', enabled ? 'visible' : 'none')
  }
}

export function topography(map: WorldMap, dark: boolean, sheet?: string) {
  if (!map.getSource(vectors)) install(map)
  map.setFilter('towns', [
    'all',
    ['>=', ['zoom'], ['get', 'start']],
    map.getFilter('cities') as ExpressionSpecification,
  ])
  map.setPaintProperty('towns', 'text-color', dark ? '#ebf3fc' : '#394946')
  map.setPaintProperty('towns', 'text-halo-color', dark ? '#142637' : '#faf9ef')
  const errors = failed.get(map) ?? new Set<string>()
  failed.set(map, errors)
  for (const name of countryLayers) {
    const layer = map.getLayer(name)?.serialize()
    if (!layer || !('source' in layer)) continue
    const id = 'fine-' + layer.id
    if (!map.getLayer(id)) {
      map.addLayer(
        { ...layer, id, source: vectors, 'source-layer': 'land', minzoom: 4, maxzoom: 24 },
        layer.id,
      )
    } else {
      if (layer.type === 'fill') map.setPaintProperty(id, 'fill-color', layer.paint?.['fill-color'])
      if (layer.type === 'line') {
        map.setPaintProperty(id, 'line-color', layer.paint?.['line-color'])
        map.setPaintProperty(id, 'line-opacity', layer.paint?.['line-opacity'])
        map.setPaintProperty(id, 'line-width', layer.paint?.['line-width'])
      }
      if (layer.filter) map.setFilter(id, layer.filter)
    }
  }
  map.setPaintProperty('fine-lakes', 'fill-color', dark ? '#193748' : '#bcd4d8')
  map.setPaintProperty('fine-rivers', 'line-color', dark ? '#72a5b6' : '#78a4b5')
  map.setPaintProperty('shade', 'hillshade-shadow-color', dark ? '#081e2baa' : '#514c3985')
  map.setPaintProperty('shade', 'hillshade-highlight-color', dark ? '#8caca9aa' : '#fffff6dc')

  map.setPaintProperty('contours', 'line-color', dark ? '#d8ceb1' : '#76614a')
  map.setPaintProperty('elevations', 'text-color', dark ? '#eee2c3' : '#65503f')
  map.setPaintProperty('elevations', 'text-halo-color', dark ? '#213d49' : '#f6f1e4')
  function refresh() {
    selectVectors(map, !errors.has(vectors))
    const available = !errors.has('heights') && !errors.has(vectors)
    for (const id of reliefLayers)
      map.setLayoutProperty(id, 'visibility', available ? 'visible' : 'none')
    map.setPaintProperty(
      'atlas-land',
      'raster-opacity',
      available
        ? ['interpolate', ['linear'], ['zoom'], 2, 0.93, 4, 0.785, 5.5, 0]
        : ['interpolate', ['linear'], ['zoom'], 2, 0.93, 6, 0.64, 8, 0],
    )
    showTerrain(map, available ? undefined : sheet, dark)
  }
  refresh()
  // Keep the original globe in front until the first visible vector tiles arrive.
  const onData = (event: MapSourceDataEvent) => {
    if (event.sourceId !== vectors || loaded.has(map) || errors.has(vectors) || map.getZoom() < 4)
      return
    if ((event.tile || event.sourceDataType === 'idle') && map.isSourceLoaded(vectors)) {
      loaded.add(map)
      selectVectors(map, true)
    }
  }
  let lastFailure = Date.now()
  const onError = (event: unknown) => {
    if (!event || typeof event !== 'object' || !('sourceId' in event)) return
    const id = event.sourceId
    if ((id === vectors || id === 'heights') && !errors.has(id)) {
      lastFailure = Date.now()
      errors.add(id)
      refresh()
    }
  }
  const retry = () => {
    if (!errors.size || Date.now() - lastFailure < 15000 || map.getZoom() < 4) return
    const retrySources = [...errors]
    errors.clear()
    refresh()
    for (const source of retrySources) map.refreshTiles(source)
  }
  map.on('error', onError)
  map.on('sourcedata', onData)
  map.on('moveend', retry)
  return () => {
    map.off('error', onError)
    map.off('sourcedata', onData)
    map.off('moveend', retry)
  }
}
