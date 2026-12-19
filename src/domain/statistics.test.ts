import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { countryView } from './countries'
import { historyStatistics, percentage, periodStatistics } from './statistics'
import type { UserTrip } from './journal'
import land from '../data/landAreas.json'

const italy = { code: 'ITA', name: 'Italy', continent: 'Europe' }
const france = { code: 'FRA', name: 'France', continent: 'Europe' }
const japan = { code: 'JPN', name: 'Japan', continent: 'Asia' }
const catalog = [italy, france, japan]
const marks = [
  { country: italy, years: [2024, 2022] },
  { country: japan, years: [] },
]
const trip: UserTrip = {
  favorite: false,
  id: 'a',
  version: '1',
  startDate: '2024-12-30',
  endDate: '2025-01-03',
  stops: [italy, france, italy].map((country, i) => ({
    id: String(i),
    place: { country, id: String(i), name: country.code, position: [0, 0] },
    photoIds: ['same'],
  })),
}
it('keeps discoveries, returns and accumulated totals independent of the selected year', () => {
  const full = countryView(marks, [trip])
  const h = historyStatistics(full, catalog, [])
  expect(h.annual.map((y) => [y.year, y.discovered, y.revisited, y.cumulative])).toEqual([
    [2022, 1, 0, 1],
    [2023, 0, 0, 1],
    [2024, 1, 1, 2],
  ])
  expect(h.unknown).toEqual([marks[1]])
  expect(h.records.discoveries).toHaveLength(2)
  expect(h.records.places).toEqual([france, italy])
  expect(h.records.years[0].country).toEqual(italy)
  const filtered = periodStatistics(countryView(marks, [trip], 2024), catalog, h)
  expect(filtered.places).toBe(2)
  expect(filtered.photos).toBe(1)
  expect(filtered.continents.map((c) => c.visited)).toEqual([2, 0])
  const edited = countryView([...marks, { country: japan, years: [2023] }], [trip])
  expect(historyStatistics(edited, catalog, []).annual.map((y) => y.cumulative)).toEqual([1, 2, 3])
  expect(periodStatistics(edited, catalog, h).area).toBe(periodStatistics(full, catalog, h).area)
})
it('uses end dates as a fallback and keeps undated stops out of charts', () => {
  const undated = { ...trip, startDate: undefined, endDate: undefined }
  const full = countryView([], [undated])
  expect(historyStatistics(full, catalog, []).unknown).toHaveLength(2)
  expect(historyStatistics(full, catalog, []).annual).toEqual([])
  expect(countryView([], [{ ...trip, startDate: undefined }]).years).toEqual([2025])
})
it('deduplicates reopened plans and tracks completion', () => {
  const plan = { code: 'ITA', completedAt: '2024', version: '1', note: '' }
  const full = countryView(marks, [])
  const h = historyStatistics(full, catalog, [plan, { ...plan, code: 'FRA', completedAt: null }])
  expect(h.projected).toBe(3)
  expect(h.completed).toBe(1)
  const reopened = historyStatistics(full, catalog, [{ ...plan, completedAt: null }])
  expect(reopened.completed).toBe(0)
  expect(reopened.projected).toBe(2)
})
it('keeps empty and incomplete results distinct and avoids rounding to 100%', () => {
  const empty = countryView([], [])
  const h = historyStatistics(empty, catalog, [])
  expect(periodStatistics(empty, catalog, h).area).toBe(0)
  expect(historyStatistics(empty, catalog, [], {}).totalArea).toBeUndefined()
  expect(percentage(0, 0)).toBe('—')
  expect(percentage(1, 10000)).toBe('<0.1%')
  expect(percentage(9999, 10000)).toBe('>99.9%')
  expect(percentage(1, 1)).toBe('100.0%')
})
it('covers every atlas code once and includes Antarctica and small territories', () => {
  const features = JSON.parse(readFileSync('public/geo/countries.json', 'utf8')).features
  const codes = features.map((f: { properties: { code: string } }) => f.properties.code)
  expect(Object.keys(land.countries).sort()).toEqual(codes.sort())
  for (const c of Object.values(land.countries)) expect(c.landAreaKm2).toBeGreaterThan(0)
  const { ATA, CAN, RUS, VAT, GRL } = land.countries
  expect(ATA.landAreaKm2).toBeGreaterThan(12000000)
  expect(CAN.landAreaKm2).toBeLessThan(RUS.landAreaKm2)
  expect(GRL.landAreaKm2).toBeGreaterThan(2000000)
  expect(VAT.landAreaKm2).toBeLessThan(1)
})
