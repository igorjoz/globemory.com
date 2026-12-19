import { describe, it, expect } from 'vitest'
import { countryView, findCountries, unknownColor } from './countries'
import { visitColor } from './history'
import type { UserTrip } from './journal'

const italy = { name: 'Italy', code: 'ITA', continent: 'Europe' }
const japan = { name: 'Japan', code: 'JPN', continent: 'Asia' }
const marks = [
  { country: italy, years: [2019, 2024] },
  { country: japan, years: [] },
]
const trip: UserTrip = {
  favorite: false,
  id: 'a',
  version: 'v',
  title: 'Trip',
  startDate: '2025-03-01',
  stops: ['a', 'b'].map((id) => ({
    id,
    place: { id, name: id, position: [0, 0], country: italy },
    photoIds: [],
  })),
}
describe('country atlas', () => {
  it('searches accent-insensitive names and codes', () => {
    const country = { name: 'Côte d’Ivoire', code: 'CIV', continent: 'Africa' }
    expect(findCountries([country, japan], ' cote ')).toEqual([country])
    expect(findCountries([country, japan], 'jPn')).toEqual([japan])
  })
  it('keeps undated marks out of time slices and falls back when a year disappears', () => {
    const view = countryView(marks, [], undefined, 2026)
    expect(view.colors.get('ITA')).toBe(visitColor('Memory Fade', 'signature-atlas', 2024, 2026))
    expect(view.colors.get('JPN')).toBe(unknownColor)
    expect(view.years).toEqual([2019, 2024])
    expect(countryView(marks, [], 2019).list).toEqual([{ country: italy, years: [2019] }])
    expect(countryView(marks, [], 2018).year).toBeUndefined()
    expect(countryView([marks[1]], []).years).toEqual([])
  })
  it('combines stops, visits and years without double-counting or creating photos', () => {
    const view = countryView(marks, [trip], undefined, 2026)
    expect(view.list).toHaveLength(2)
    expect(view.list[0].years).toEqual([2019, 2024, 2025])
    expect(view.continents).toBe(2)
    expect(view.colors.get('ITA')).toBe(visitColor('Memory Fade', 'signature-atlas', 2025, 2026))
    expect(countryView(marks, [trip], 2024).trips).toEqual([])
    expect(countryView([], [trip]).list).toEqual([{ country: italy, years: [2025] }])
    expect(countryView(marks, [trip], 2025).continents).toBe(1)
  })
})

it('includes undated journeys in the atlas but excludes them from year filters', () => {
  const undated = { favorite: false, stops: trip.stops, id: trip.id, version: trip.version }
  const view = countryView([], [undated])
  expect(view.years).toEqual([])
  expect(view.colors.get('ITA')).toBe(unknownColor)
  expect(view.trips).toEqual([undated])
  expect(countryView(marks, [undated], 2024).trips).toEqual([])
})
