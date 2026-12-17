import { routeCamera } from './camera'
import { expect, describe, it } from 'vitest'
import { demoJournal } from '../data/journal'
import {
  days,
  yearsOf,
  timeSlice,
  latestVisits,
  filterTrips,
  defaultFilters,
  statistics,
  visitColor,
  splitLine,
} from './history'
import { arc } from '../globe/layers'
import { existsSync } from 'node:fs'

const trips = await demoJournal.listTrips()
describe('demo journal', () => {
  it('links every entry to a dated local photo, a country and a trip', () => {
    expect(yearsOf(trips)).toEqual(Array.from({ length: 10 }, (_, i) => 2017 + i))
    for (const trip of trips) {
      expect(days(trip)).toBeGreaterThan(0)
      for (const { photo, place, date } of trip.entries) {
        expect(photo.tripId).toBe(trip.id)
        expect(place.country.name).toBeTruthy()
        expect(date >= trip.startDate && date <= trip.endDate).toBe(true)
        expect(photo.source).toContain('commons.wikimedia.org')
        for (const size of ['', '-sm'])
          expect(existsSync('public/photos/' + photo.id + size + '.webp')).toBe(true)
      }
    }
  })
  it('counts unique countries independently from trips', () => {
    expect(statistics(trips)).toMatchObject({
      Journeys: 18,
      Photos: 54,
      Countries: 16,
      Continents: 4,
      'Travel years': 10,
    })
    expect(statistics([]).Days).toBe(0)
  })
  it('distinguishes a year from accumulated history', () => {
    expect(timeSlice(trips, 2018, true)).toHaveLength(2)
    expect(timeSlice(trips, 2018, false)).toHaveLength(4)
    expect(timeSlice(trips, 2016, false)).toEqual([])
  })
  it('uses the last visible visit even with out of order input', () => {
    expect(latestVisits([...trips].reverse()).get('ITA')?.date).toContain('2026')
    expect(latestVisits(timeSlice(trips, 2024, false)).get('ITA')?.date).toContain('2024')
  })
  it('finds multi-country journeys by a secondary country and combines filters', () => {
    expect(filterTrips(trips, { ...defaultFilters, country: 'SVK' })).toHaveLength(2)
    expect(
      filterTrips(trips, {
        ...defaultFilters,
        continent: 'Europe',
        type: 'Cycling',
        country: 'SVK',
      }),
    ).toHaveLength(1)
    expect(filterTrips(trips, { ...defaultFilters, favorite: true, country: 'SVK' })[0].title).toBe(
      'Across the Tatras',
    )
  })
  it('colors by age unless grouped by calendar year', () => {
    for (const mode of ['Memory Fade', 'Warm to Cold'] as const)
      expect(visitColor(mode, 'modern-atlas', 2017, 2017)).not.toBe(
        visitColor(mode, 'modern-atlas', 2017, 2025),
      )
    expect(visitColor('Year Colors', 'modern-atlas', 2022, 2026)).toBe(
      visitColor('Year Colors', 'living-atlas', 2022, 2022),
    )
    expect(
      new Set(yearsOf(trips).map((y) => visitColor('Year Colors', 'modern-atlas', y, 2026))).size,
    ).toBe(10)
  })
  it('splits eastbound and westbound crossings without a world-spanning segment', () => {
    expect(
      splitLine([
        [170, 10],
        [-170, 30],
      ]),
    ).toEqual([
      [
        [170, 10],
        [180, 20],
      ],
      [
        [-180, 20],
        [-170, 30],
      ],
    ])
    expect(
      splitLine([
        [-170, 10],
        [170, 30],
      ]),
    ).toEqual([
      [
        [-170, 10],
        [-180, 20],
      ],
      [
        [180, 20],
        [170, 30],
      ],
    ])
    for (const segment of splitLine(arc([139, 35], [-120, 36])))
      segment.slice(1).forEach(([x], i) => expect(Math.abs(x - segment[i][0])).toBeLessThan(5))
  })
})

it('frames a date line crossing around the Pacific', () => {
  const { center, zoom } = routeCamera(
    [
      [170, 10],
      [-170, 30],
    ],
    840,
    640,
  )
  expect(Math.abs(center[0])).toBe(180)
  expect(center[1]).toBe(20)
  expect(zoom).toBeGreaterThan(3)
})
