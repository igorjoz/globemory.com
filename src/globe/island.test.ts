import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { features, islandBounds, islandCenter, rings } from './island'

it('keeps every ring closed and centers the island on its coordinates', () => {
  for (const { geometry } of features)
    for (const ring of geometry.coordinates) {
      expect(ring.length).toBeGreaterThan(3)
      expect(ring[0]).toEqual(ring.at(-1))
    }
  // One coast, with a lagoon inside each digit.
  expect(rings('land')).toHaveLength(4)
  const [[west, south], [east, north]] = islandBounds
  expect(Math.abs((west + east) / 2 - islandCenter[0])).toBeLessThan(1)
  expect(Math.abs((south + north) / 2 - islandCenter[1])).toBeLessThan(1)
})
it('lies in open ocean, away from every country on the map', () => {
  const [[west, south], [east, north]] = islandBounds
  const near: string[] = []
  const visit = (name: string, node: unknown[]) => {
    if (typeof node[0] !== 'number') for (const child of node) visit(name, child as unknown[])
    else {
      const [x, y] = node as number[]
      if (x > west && x < east && y > south && y < north) near.push(name)
    }
  }
  for (const { properties, geometry } of JSON.parse(
    readFileSync('public/geo/countries.json', 'utf8'),
  ).features)
    visit(properties.name, geometry.coordinates)
  expect(near).toEqual([])
})
