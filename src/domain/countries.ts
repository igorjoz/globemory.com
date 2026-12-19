import { compareCountries, countryName } from '../i18n'
import type { UserTrip, VisitedCountry } from './journal'
import type { Country } from './model'
import { visitColor, yearOf } from './history'
import { journeyDate } from './journeys'
import { normalized } from './signature'

export type Mark = Pick<VisitedCountry, 'country' | 'years'>
export const unknownColor = '#db993d'
export function findCountries(catalog: Country[], query: string) {
  const term = normalized(query)
  return catalog
    .filter(
      (c) =>
        normalized(c.name).includes(term) ||
        normalized(countryName(c, 'pl')).includes(term) ||
        c.code.toLowerCase().includes(term),
    )
    .sort(compareCountries)
}

export function countryView(
  marks: Mark[],
  trips: UserTrip[],
  filter?: number,
  now = new Date().getFullYear(),
) {
  return projectVisits(aggregateVisits(marks, trips), trips, filter, now)
}

export function aggregateVisits(marks: Mark[], trips: UserTrip[]) {
  const visits = new Map<string, { country: Country; years: Set<number> }>()
  function add(country: Country, years: number[]) {
    const entry = visits.get(country.code) ?? { country, years: new Set<number>() }
    for (const year of years) entry.years.add(year)
    visits.set(country.code, entry)
  }
  for (const mark of marks) add(mark.country, mark.years)
  for (const trip of trips) {
    const date = journeyDate(trip)
    for (const stop of trip.stops) add(stop.place.country, date ? [yearOf(date)] : [])
  }
  const years = [...new Set([...visits.values()].flatMap((v) => [...v.years]))].sort(
    (a, b) => a - b,
  )
  return { visits, years }
}

export function projectVisits(
  { visits, years }: ReturnType<typeof aggregateVisits>,
  trips: UserTrip[],
  filter?: number,
  now = new Date().getFullYear(),
) {
  const year = filter && years.includes(filter) ? filter : undefined
  const colors = new Map<string, string>()
  const continents = new Set<string>()
  const list: Mark[] = []
  for (const visit of visits.values()) {
    if (year && !visit.years.has(year)) continue
    const visible = year ? [year] : [...visit.years].sort((a, b) => a - b)
    const latest = visible.at(-1)
    colors.set(
      visit.country.code,
      latest ? visitColor('Memory Fade', 'signature-atlas', latest, year ?? now) : unknownColor,
    )
    continents.add(visit.country.continent)
    list.push({ country: visit.country, years: visible })
  }
  list.sort((a, b) => compareCountries(a.country, b.country))
  return {
    list,
    years,
    year,
    colors,
    continents: continents.size,
    trips: year ? trips.filter((t) => Number(journeyDate(t)?.slice(0, 4)) === year) : trips,
  }
}
