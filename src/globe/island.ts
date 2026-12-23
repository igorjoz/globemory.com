import type { Map as WorldMap } from 'maplibre-gl'
import type { Feature, MultiLineString, Polygon } from 'geojson'
import type { Coordinates } from '../domain/model'
import data from './island.json'

export const features = data.features as Feature<Polygon | MultiLineString, { kind: string }>[]
export const rings = (kind: string) =>
  features.find((f) => f.properties.kind === kind)!.geometry.coordinates as Coordinates[][]
export const islandCenter: Coordinates = [-40.4, -40.4]
export const islandBounds = (() => {
  const points = rings('shelf').flat()
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1])
  return [
    [Math.min(...x), Math.min(...y)],
    [Math.max(...x), Math.max(...y)],
  ] as [Coordinates, Coordinates]
})()

const coastDuration = 1900
const layers = ['island-shelf', 'island-depth', 'island-land', 'island-contour', 'island-coast']
const colors = (dark: boolean) => ({
  shelf: dark ? '#5e93a0' : '#f4f6ea',
  land: dark ? '#48686a' : '#eee5cb',
  line: dark ? '#d8ceb1' : '#76614a',
  coast: dark ? '#ffbd89' : '#a14d2c',
})

export function mountIsland(map: WorldMap, reduced: boolean, discover: () => void) {
  const container = map.getContainer()
  const fade = { duration: reduced ? 0 : 900, delay: 0 }
  map.addSource('island', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features },
    lineMetrics: true,
    tolerance: 0.1,
  })
  const common = (kind: string) => ({
    id: 'island-' + kind,
    source: 'island',
    filter: ['==', ['get', 'kind'], kind] as ['==', ['get', string], string],
  })
  for (const kind of ['shelf', 'depth', 'land', 'contour', 'coast'])
    map.addLayer(
      kind === 'shelf' || kind === 'land'
        ? {
            ...common(kind),
            type: 'fill',
            paint: { 'fill-opacity': 0, 'fill-opacity-transition': fade },
          }
        : {
            ...common(kind),
            type: 'line',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-opacity': kind === 'coast' ? 1 : 0,
              'line-opacity-transition': fade,
              'line-width': kind === 'coast' ? 2 : 0.9,
            },
          },
    )
  let frame = 0
  let coast = colors(false).coast
  function draw(progress: number) {
    map.setPaintProperty('island-coast', 'line-gradient', [
      'step',
      ['line-progress'],
      progress ? coast : 'rgba(0,0,0,0)',
      Math.max(progress, 0.0001),
      progress < 1 ? 'rgba(0,0,0,0)' : coast,
    ])
  }
  let progress = 0
  function reveal() {
    const start = performance.now()
    container.setAttribute('data-island', 'drawing')
    const step = (now: number) => {
      progress = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / coastDuration))
      draw(progress)
      if (progress < 1) {
        frame = requestAnimationFrame(step)
        return
      }
      map.setPaintProperty('island-shelf', 'fill-opacity', 0.3)
      map.setPaintProperty('island-depth', 'line-opacity', 0.4)
      map.setPaintProperty('island-land', 'fill-opacity', 1)
      map.setPaintProperty('island-contour', 'line-opacity', 0.7)
      container.setAttribute('data-island', 'ready')
    }
    step(start)
  }
  const over = () => container.classList.add('over-island')
  const out = () => container.classList.remove('over-island')
  draw(0)
  // The flight over the ocean comes first. Dragging the globe ends it early.
  if (map.isMoving()) map.once('moveend', reveal)
  else reveal()
  map.on('click', 'island-shelf', discover)
  map.on('mouseenter', 'island-shelf', over)
  map.on('mouseleave', 'island-shelf', out)
  return {
    paint(dark: boolean) {
      const c = colors(dark)
      coast = c.coast
      draw(progress)
      map.setPaintProperty('island-shelf', 'fill-color', c.shelf)
      map.setPaintProperty('island-land', 'fill-color', c.land)
      map.setPaintProperty('island-depth', 'line-color', c.line)
      map.setPaintProperty('island-contour', 'line-color', c.line)
    },
    remove() {
      cancelAnimationFrame(frame)
      map.off('moveend', reveal)
      // Leaving the page releases the map before its drawings.
      if (!map.style) return
      map.off('click', 'island-shelf', discover)
      map.off('mouseenter', 'island-shelf', over)
      map.off('mouseleave', 'island-shelf', out)
      out()
      container.removeAttribute('data-island')
      for (const id of layers) map.removeLayer(id)
      map.removeSource('island')
    },
  }
}
