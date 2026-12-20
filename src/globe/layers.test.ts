import {
  type StylePropertySpecification,
  latest,
  normalizePropertyExpression,
} from '@maplibre/maplibre-gl-style-spec'
import type { LayerSpecification, Map as WorldMap } from 'maplibre-gl'
import { expect, it } from 'vitest'
import { coastsUrl, countriesUrl } from './boundaryUrls'
import { paintMarks, style } from './layers'

it('loads both boundary layers with the same cache version', () => {
  const countries = new URL(countriesUrl, 'https://atlas.test')
  const coasts = new URL(coastsUrl, 'https://atlas.test')
  expect(style().sources.countries).toMatchObject({ data: countriesUrl })
  expect(countries.pathname).toBe('/geo/countries.json')
  expect(coasts.pathname).toBe('/geo/coasts.json')
  expect(countries.searchParams.get('v')).toBeTruthy()
  expect(coasts.searchParams.get('v')).toBe(countries.searchParams.get('v'))
})

const layers = style().layers
paintMarks(
  {
    getLayer: (id: string) => layers.find((layer) => layer.id === id),
    addLayer: (layer: LayerSpecification) => layers.push(layer),
  } as unknown as WorldMap,
  new Map([['ITA', '#ffad22']]),
)

function opacity(id: string) {
  const layer = layers.find((layer) => layer.id === id)
  if (layer?.type !== 'fill') throw new Error('Missing fill layer ' + id)
  const expression = normalizePropertyExpression(
    layer.paint!['fill-opacity']!,
    'fill-opacity',
    latest.paint_fill['fill-opacity'] as StylePropertySpecification,
  )
  return (zoom: number, hover = false) =>
    expression.evaluate({ zoom }, { type: 'Polygon', properties: {} }, { hover })
}

const highlight = opacity('hover')
const mark = opacity('visited')

it.each([
  [4, 0.54, 0.78],
  [6, 0.54, 0.46],
  [8, 0.18, 0.14],
  [8.5, 0.09, 0.07],
  [9, 0, 0],
  [12, 0, 0],
])('renders country fills at zoom %s', (zoom, hovered, marked) => {
  expect(highlight(zoom)).toBe(0)
  expect(highlight(zoom, true)).toBeCloseTo(hovered)
  expect(mark(zoom)).toBeCloseTo(marked)
})
