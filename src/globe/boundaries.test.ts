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

describe.each(['countries', 'coasts'])('%s boundaries', (file) => {
  const map: FeatureCollection<Polygon | MultiPolygon, { code: string }> = JSON.parse(
    readFileSync('public/geo/' + file + '.json', 'utf8'),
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
  ] as const)('assigns %s to exactly one territory', (_, x, y, code) => {
    const matches = map.features.filter(({ geometry }) => {
      const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
      return polygons.some((rings) => rings.filter((r) => inside([x, y], r)).length % 2 === 1)
    })
    expect(matches.map((f) => f.properties.code)).toEqual([code])
    expect(matches[0].bbox![0]).toBeLessThanOrEqual(x)
    expect(matches[0].bbox![1]).toBeLessThanOrEqual(y)
    expect(matches[0].bbox![2]).toBeGreaterThanOrEqual(x)
    expect(matches[0].bbox![3]).toBeGreaterThanOrEqual(y)
  })
})
