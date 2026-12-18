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
  showTerrain(map, modern && !scene.country ? terrain : undefined, scene.dark)
  const coast = map.getSource<GeoJSONSource>('countries')!
  const refine = () => {
    if (modern && map.getZoom() >= 4.5 && coast.serialize().data === '/geo/countries.json')
      coast.setData('/geo/coasts.json')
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
    map.off('zoomend', refine)
  }
}
