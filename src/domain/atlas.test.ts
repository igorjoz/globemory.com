import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { demoJournal } from '../data/journal'
import { routeSheet } from '../globe/terrain'
import { countryHistory, monthSlice, changes, anniversary, sources, fullPhoto } from './atlas'

const trips = await demoJournal.listTrips()
describe('atlas history', () => {
  it('keeps repeat visits and scopes photos to the country', () => {
    expect(countryHistory(trips, 'ITA')).toMatchObject({
      days: 18,
      firstDate: '2024-09-03',
      photos: { length: 9 },
      visits: { length: 3 },
    })
    expect(countryHistory(trips, 'SVK')?.photos.every((p) => p.place.country.code === 'SVK')).toBe(
      true,
    )
    expect(countryHistory(trips, 'ZZZ')).toBeUndefined()
  })
  it('dates the whole journey by its first day in history and single year mode', () => {
    expect(monthSlice(trips, 2024, 8, true)).toHaveLength(1)
    expect(monthSlice(trips, 2024, 9, false)).toHaveLength(14)
    expect(changes(trips, 2026, 3)).toEqual({ first: 0, returning: 0 })
    expect(changes(trips, 2026, 8)).toEqual({ first: 0, returning: 2 })
  })
  it('selects only past anniversaries and includes a week across New Year', () => {
    expect(anniversary(trips, new Date(2027, 3, 11))).toMatchObject({
      years: 1,
      delta: 0,
      entry: { place: { name: 'Varenna' } },
    })
    const sample = [{ ...trips[0], entries: [{ ...trips[0].entries[0], date: '2020-12-29' }] }]
    expect(anniversary(sample, new Date(2021, 0, 1))).toBeUndefined()
    expect(anniversary(sample, new Date(2022, 0, 5))).toMatchObject({ years: 1, delta: 7 })
    expect(anniversary(sample, new Date(2022, 0, 6))).toBeUndefined()
  })
  it('resolves every photo variant and projects the route within its relief', () => {
    for (const trip of trips) {
      const sheet = routeSheet(trip.id)!
      expect(existsSync('public' + sheet.url)).toBe(true)
      for (const point of trip.route.points)
        for (const coordinate of sheet.project(point)) {
          expect(coordinate).toBeGreaterThan(0)
          expect(coordinate).toBeLessThan(1024)
        }
      for (const entry of trip.entries)
        for (const photo of entry.photos) {
          expect(existsSync('public' + fullPhoto(photo))).toBe(true)
          expect(sources(photo)).toContain(photo.width + 'w')
          expect(photo.width).toBeGreaterThan(photo.thumbWidth)
        }
    }
  })
})
