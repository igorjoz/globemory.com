import { countriesUrl, coastsUrl } from './boundaryUrls'
import type { Map as WorldMap, GeoJSONSource } from 'maplibre-gl'
import { capabilities } from '../domain/signature'
import { showTerrain, terrainForStops } from './terrain'
import type { Scene } from './layers'

export function cartography(map: WorldMap, scene: Scene) {
  const { shadedRelief: modern, blueHour: living } = capabilities(scene.theme)
  const illuminated = scene.theme === 'cinematic-earth' || (living && scene.dark)
  const lights = map.getSource<GeoJSONSource>('lights')!
  if (illuminated && typeof lights.serialize().data !== 'string') lights.setData('/geo/lights.json')
  map.setLayoutProperty('lights', 'visibility', illuminated ? 'visible' : 'none')
  map.setPaintProperty('lights', 'circle-opacity', [
    'interpolate',
    ['linear'],
    ['zoom'],
    2,
    living ? 0.36 : 0.66,
    4,
    0,
  ])
  for (const name of ['ocean', 'land']) {
    const id = 'atlas-' + name
    if (modern && !map.getSource(id)) {
      map.addSource(id, {
        type: 'raster',
        tiles: [location.origin + '/geo/' + name + '/{z}/{x}-{y}.webp'],
        tileSize: 512,
        maxzoom: 4,
      })
      map.addLayer(
        {
          id,
          source: id,
          type: 'raster',
          paint: {
            'raster-fade-duration': 180,
            'raster-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              2,
              name === 'ocean' ? 0.83 : 0.93,
              6,
              0.64,
              8,
              0,
            ],
          },
        },
        name === 'ocean' ? 'land' : 'lakes',
      )
    }
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', modern ? 'visible' : 'none')
      map.setPaintProperty(id, 'raster-brightness-max', scene.dark ? 0.34 : 1)
      map.setPaintProperty(id, 'raster-hue-rotate', scene.dark && name === 'land' ? 160 : 0)
    }
  }
  const terrain = scene.focused
    ? terrainForStops(scene.focused.stops.map((stop) => stop.place.position))
    : scene.selected?.id
  const enabled = modern && import.meta.env.VITE_TOPOGRAPHY !== 'false'
  const sheet = modern && !scene.country ? terrain : undefined
  let disposed = false
  let requested = false
  let detach: (() => void) | undefined
  function approach() {
    if (!enabled || requested || (map.getZoom() < 3.8 && !map.getSource('geography'))) return
    requested = true
    import('./topography')
      .then(({ topography }) => {
        if (!disposed) detach = topography(map, scene.dark, sheet)
      })
      .catch((error) => {
        if (!disposed) {
          console.warn('Topography unavailable', error)
          showTerrain(map, sheet, scene.dark)
        }
      })
  }
  if (!enabled) {
    showTerrain(map, sheet, scene.dark)
    if (map.getSource('geography')) {
      for (const id of ['land', 'border', 'hover', 'outline', 'visited', 'lakes', 'rivers']) {
        if (!map.getLayer('fine-' + id)) continue
        map.setLayerZoomRange(id, id === 'rivers' ? 5 : id === 'lakes' ? 4 : 0, 24)
        map.setLayoutProperty('fine-' + id, 'visibility', 'none')
      }
      for (const id of ['shade', 'contours', 'elevations'])
        map.setLayoutProperty(id, 'visibility', 'none')
    }
  }
  map.on('zoom', approach)
  approach()
  const coast = map.getSource<GeoJSONSource>('countries')!
  const refine = () => {
    if (!enabled && modern && map.getZoom() >= 4.5 && coast.serialize().data === countriesUrl)
      coast.setData(coastsUrl)
  }
  refine()
  map.on('zoomend', refine)
  const type = scene.focused?.type ?? scene.selected?.type
  map.setPaintProperty(
    'focus',
    'line-dasharray',
    modern
      ? type === 'Cycling'
        ? [3, 1, 1, 1]
        : type === 'Trekking' || type === 'Mountains'
          ? [1, 1]
          : [4, 2]
      : [1, 0],
  )
  map.setPaintProperty('border', 'line-opacity', modern ? 0.42 : 0.65)
  map.setPaintProperty(
    'border',
    'line-width',
    modern ? ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 1] : 0.65,
  )
  map.setPaintProperty('grid', 'line-opacity', modern ? 0.32 : 0.26)
  map.setPaintProperty('outline', 'line-opacity', scene.country ? 1 : 0)
  map.setFilter('outline', ['==', ['get', 'code'], scene.country ?? ''])
  return () => {
    disposed = true
    detach?.()
    map.off('zoom', approach)
    map.off('zoomend', refine)
  }
}
