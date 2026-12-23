import {
  type StylePropertySpecification,
  latest,
  normalizePropertyExpression,
} from '@maplibre/maplibre-gl-style-spec'
import type { Map as WorldMap } from 'maplibre-gl'
import { expect, it } from 'vitest'
import { coastsUrl, countriesUrl } from './boundaryUrls'
import { initializeDetailedMarks, paintMarks, style } from './layers'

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

it('changes only the selected country, including after detailed tiles load', () => {
  const calls: string[] = []
  let detailed = false
  const map = {
    getSource: () => detailed,
    setFeatureState: (
      { source, id }: { source: string; id: string },
      { mark }: { mark: string | null },
    ) => calls.push([source, id, mark].join('/')),
  } as unknown as WorldMap
  const first = new Map([['POL', '#ffad22']])
  paintMarks(map, first)
  detailed = true
  initializeDetailedMarks(map)
  paintMarks(map, new Map(first))
  expect(calls).toEqual(['countries/POL/#ffad22', 'geography/POL/#ffad22'])
  calls.length = 0
  paintMarks(map, new Map([...first, ['ITA', '#ffad22']]))
  paintMarks(map, first)
  expect(calls).toEqual([
    'countries/ITA/#ffad22',
    'geography/ITA/#ffad22',
    'countries/ITA/',
    'geography/ITA/',
  ])
})
