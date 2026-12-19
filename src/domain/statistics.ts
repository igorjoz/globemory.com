import { compareCountries, label, locale } from '../i18n'
import type { Country } from './model'
import type { CountryPlan, UserTrip } from './journal'
import type { countryView } from './countries'
import { countPlaces } from './journeys'
import land from '../data/landAreas.json'

type View = ReturnType<typeof countryView>
type Areas = Record<string, { landAreaKm2: number }>
export interface AnnualStatistics {
  year: number
  discovered: number
  revisited: number
  visited: number
  cumulative: number
}

export function percentage(n: number, total: number) {
  if (!total) return '—'
  const value = (n / total) * 100
  const decimal = (x: number) =>
    x.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  if (value > 0 && value < 0.05) return '<' + decimal(0.1) + '%'
  if (n < total && value >= 99.95) return '>' + decimal(99.9) + '%'
  return decimal(value) + '%'
}

function leaders<T>(entries: T[], score: (item: T) => number) {
  const best = entries.reduce((max, item) => Math.max(max, score(item)), 0)
  return best ? entries.filter((item) => score(item) === best) : []
}

export function historyStatistics(
  full: View,
  catalog: Country[],
  plans: CountryPlan[],
  areas: Areas = land.countries,
) {
  const annual: AnnualStatistics[] = []
  const first = full.years[0]
  const last = full.years.at(-1)
  if (last) {
    for (let year = first; year <= last; year++)
      annual.push({ year, discovered: 0, revisited: 0, visited: 0, cumulative: 0 })
    for (const { years } of full.list)
      years.forEach((y, i) => {
        const row = annual[y - first]
        row.visited++
        if (i === 0) row.discovered++
        else row.revisited++
      })
    let cumulative = 0
    for (const row of annual) {
      cumulative += row.discovered
      row.cumulative = cumulative
    }
  }
  const countries = full.list.map((m) => m.country).sort(compareCountries)
  const size = (c: Country) => areas[c.code]?.landAreaKm2
  const complete =
    catalog.length > 0 && catalog.every((c) => Number.isFinite(size(c)) && size(c) > 0)
  const totalArea = complete ? catalog.reduce((sum, c) => sum + size(c), 0) : undefined
  const stops = new Map<string, UserTrip['stops']>()
  for (const trip of full.trips)
    for (const stop of trip.stops) {
      const code = stop.place.country.code
      if (!stops.has(code)) stops.set(code, [])
      stops.get(code)!.push(stop)
    }
  const places = new Map([...stops].map(([code, items]) => [code, countPlaces([{ stops: items }])]))
  const open = new Set(plans.filter((p) => !p.completedAt).map((p) => p.code))
  return {
    annual,
    unknown: full.list.filter((m) => !m.years.length),
    totalArea,
    size,
    open,
    completed: plans.length - open.size,
    projected: new Set([...full.colors.keys(), ...open]).size,
    records: {
      active: leaders(annual, (r) => r.visited),
      discoveries: leaders(annual, (r) => r.discovered),
      largest: complete ? leaders(countries, size) : [],
      smallest: complete ? leaders(countries, (c) => 1 / size(c)) : [],
      years: leaders(full.list, (m) => m.years.length),
      places: leaders(countries, (c) => places.get(c.code) ?? 0),
    },
    places,
  }
}

export function periodStatistics(
  view: View,
  catalog: Country[],
  history: ReturnType<typeof historyStatistics>,
) {
  const continents = [...new Set(catalog.map((c) => c.continent))]
    .map((name) => {
      const countries = catalog.filter((c) => c.continent === name).sort(compareCountries)
      const visited = countries.filter((c) => view.colors.has(c.code)).length
      return { name, countries, visited, ratio: visited / countries.length }
    })
    .sort((a, b) => b.ratio - a.ratio || label(a.name).localeCompare(label(b.name), locale()))
  return {
    continents,
    places: countPlaces(view.trips),
    photos: new Set(view.trips.flatMap((t) => t.stops.flatMap((s) => s.photoIds))).size,
    area: history.totalArea
      ? view.list.length === catalog.length
        ? history.totalArea
        : view.list.reduce((sum, m) => sum + history.size(m.country), 0)
      : undefined,
  }
}
