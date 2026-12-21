import { PMTiles, FileSource } from 'pmtiles'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { readFileSync } from 'node:fs'
import type { FeatureCollection, Polygon, MultiPolygon, Position } from 'geojson'
import { describe, expect, it } from 'vitest'

function inside([x, y]: Position, ring: Position[]) {
  let hit = false
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1]
    const [c, d] = ring[i]
    if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b)) hit = !hit
  }
  return hit
}

const archive = new PMTiles(
  new FileSource(new File([readFileSync('public/geo/topography-v2.pmtiles')], 'topography')),
)
async function detailed(x: number, y: number, layer: string, source = archive) {
  const z = 7
  const col = Math.floor(((180 + x) / 360) * 2 ** z)
  const row = Math.floor(((1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z)
  const tile = await source.getZxy(z, col, row)
  const data = new VectorTile(new PbfReader(new Uint8Array(tile!.data))).layers[layer]
  return Array.from({ length: data.length }, (_, i) => data.feature(i).toGeoJSON(col, row, z))
}

it('includes the regional lakes and tributaries around Como', async () => {
  const lakes = await detailed(9.27, 46.01, 'lakes')
  expect(
    lakes.some(
      (f) => f.geometry.type === 'Polygon' && inside([9.27, 46.01], f.geometry.coordinates[0]),
    ),
  ).toBe(true)
  expect((await detailed(9.27, 46.01, 'rivers')).length).toBeGreaterThan(1)
})

describe.each(['countries', 'coasts', 'topography'])('%s boundaries', (file) => {
  const map: FeatureCollection<Polygon | MultiPolygon, { code: string }> = JSON.parse(
    readFileSync('public/geo/' + (file === 'topography' ? 'countries' : file) + '.json', 'utf8'),
  )
  it.each([
    ['Simferopol', 34.1, 44.95, 'UKR'],
    ['Sevastopol', 33.53, 44.6, 'UKR'],
    ['Kerch', 36.45, 45.36, 'UKR'],
    ['Anapa', 37.32, 44.89, 'RUS'],
    ['Kyrenia', 33.32, 35.33, 'CYP'],
    ['Hargeisa', 44.06, 9.56, 'SOM'],
    ['Golan Heights', 35.74, 33, 'SYR'],
    ['Safed', 35.49, 32.96, 'ISR'],
    ['Laayoune', -13.2, 27.15, 'SAH'],
    ['Agadir', -9.55, 30.42, 'MAR'],
    ['Sukhumi', 41.02, 43.02, 'GEO'],
    ['Tiraspol', 29.63, 46.84, 'MDA'],
    ['Pristina', 21.16, 42.66, 'KOS'],
    ['Åland', 19.88, 60.16, 'FIN'],
    ['Helsinki', 24.94, 60.2, 'FIN'],
    ['Greenland', -42, 72, 'GRL'],
    ['Hong Kong', 114.1, 22.42, 'HKG'],
  ] as const)('assigns %s to exactly one territory', async (_, x, y, code) => {
    const features =
      file === 'topography' ? ((await detailed(x, y, 'land')) as typeof map.features) : map.features
    const matches = features.filter(({ geometry }) => {
      const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
      return polygons.some((rings) => rings.filter((r) => inside([x, y], r)).length % 2 === 1)
    })
    expect(matches.map((f) => f.properties.code)).toEqual([code])
    if (file === 'topography') {
      expect(matches[0].id).toBe(map.features.find((f) => f.properties.code === code)?.id)
      return
    }
    expect(matches[0].bbox![0]).toBeLessThanOrEqual(x)
    expect(matches[0].bbox![1]).toBeLessThanOrEqual(y)
    expect(matches[0].bbox![2]).toBeGreaterThanOrEqual(x)
    expect(matches[0].bbox![3]).toBeGreaterThanOrEqual(y)
  })
})

it('adds smaller towns along the lower Vistula without duplicating base labels', async () => {
  const source = new PMTiles(
    new FileSource(new File([readFileSync('public/geo/settlements-v1.pmtiles')], 'settlements')),
  )
  const points = await detailed(18.7, 53.7, 'settlements', source)
  const levels = new Map(points.map(({ properties }) => [properties?.name, properties?.start]))
  expect(levels.get('Kwidzyn')).toBe(7)
  expect(levels.get('Nowe')).toBe(9)
  expect(levels.get('Warlubie')).toBe(9)
  expect(levels.has('Grudziądz')).toBe(false)
})
