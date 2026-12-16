import type { ImageSource, Map as WorldMap } from 'maplibre-gl'
import type { Coordinates } from '../domain/model'
import sheets from './terrain.json'

// Each local relief image covers a 4 × 4 square of Web Mercator elevation tiles.
export function routeSheet(id: string) {
  const sheet = sheets[id as keyof typeof sheets]
  if (!sheet) return
  const { x, y, z } = sheet
  const n = 2 ** z
  const corner = (dx: number, dy: number): Coordinates => [
    ((x + dx) / n) * 360 - 180,
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + dy)) / n))) * 180) / Math.PI,
  ]
  const project = ([lon, lat]: Coordinates): Coordinates => [
    (((lon + 180) / 360) * n - x) * 256,
    (((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * n) / 2 - y) * 256,
  ]
  const coordinates: [Coordinates, Coordinates, Coordinates, Coordinates] = [
    corner(0, 0),
    corner(4, 0),
    corner(4, 4),
    corner(0, 4),
  ]
  return { url: '/geo/routes/' + id + '.webp', coordinates, project, z }
}

export function showTerrain(map: WorldMap, id?: string, dark = false) {
  const sheet = id ? routeSheet(id) : undefined
  const key = 'route-relief'
  const source = map.getSource<ImageSource>(key)
  if (!sheet) {
    if (source) map.setLayoutProperty(key, 'visibility', 'none')
    return
  }
  const { url, coordinates, z } = sheet
  if (!source) {
    map.addSource(key, { type: 'image', url, coordinates })
    map.addLayer({ id: key, type: 'raster', source: key }, 'lights')
  } else {
    const current = source.serialize()
    if (current.type === 'image' && current.url !== url) source.updateImage({ url, coordinates })
    map.setLayoutProperty(key, 'visibility', 'visible')
  }
  map.setPaintProperty(key, 'raster-brightness-max', dark ? 0.42 : 1)
  const start = Math.max(5, z - 3)
  map.setPaintProperty(key, 'raster-opacity', [
    'interpolate',
    ['linear'],
    ['zoom'],
    start,
    0,
    start + 1.5,
    1,
  ])
}
