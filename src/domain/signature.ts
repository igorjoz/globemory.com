import { tr, label, countryName, compareCountries } from '../i18n'
import type { PrototypeTheme, Trip, ReplayScope, Country, Photo } from './model'
import { anniversary, countryHistory } from './atlas'
import { formatDate } from './history'

export interface AtlasCapabilities {
  shadedRelief: boolean
  geographicLabels: boolean
  photoMarkers: boolean
  photoStories: boolean
  countryNavigation: boolean
  photographicTimeline: boolean
  monthlyTimeline: boolean
  blueHour: boolean
}
export function capabilities(theme: PrototypeTheme): AtlasCapabilities {
  const geographic = theme === 'modern-atlas' || theme === 'signature-atlas'
  const photographic = theme === 'living-atlas' || theme === 'signature-atlas'
  return {
    shadedRelief: geographic,
    geographicLabels: geographic,
    countryNavigation: geographic,
    monthlyTimeline: geographic,
    photoMarkers: photographic,
    photoStories: photographic,
    photographicTimeline: photographic,
    blueHour: photographic,
  }
}

export function dailyMemory(trips: Trip[], now = new Date()) {
  const memory = anniversary(trips, now)
  if (memory)
    return {
      photo: memory.entry.photo,
      label: memory.delta === 0 ? tr('atlas.onThisDay') : tr('atlas.aroundThisDay'),
    }
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  return { photo: trips[day % trips.length]?.cover, label: tr('atlas.memoryOfTheDay') }
}

export function surprise(trips: Trip[], current?: string, random = Math.random) {
  const pool = trips.filter((t) => t.id !== current)
  return pool[Math.floor(random() * pool.length)] ?? trips[0]
}

export function normalized(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .trim()
}
export function searchJournal(trips: Trip[], query: string) {
  const term = normalized(query)
  const matches = (...parts: string[]) => normalized(parts.join(' ')).includes(term)
  const countries = new Map<string, Country>()
  const places: Photo[] = []
  for (const trip of trips)
    for (const { place, photo, note, date } of trip.entries) {
      const { country } = place
      if (
        matches(
          country.name,
          countryName(country, 'pl'),
          country.code,
          country.continent,
          label(country.continent),
        )
      )
        countries.set(country.code, country)
      if (
        matches(place.name, countryName(country, 'pl'), country.name, note, date, formatDate(date))
      )
        places.push(photo)
    }
  const journeys = trips.filter((t) =>
    matches(
      t.title,
      t.description,
      t.type,
      label(t.type),
      t.startDate,
      formatDate(t.startDate),
      t.reflection,
    ),
  )
  return { countries: [...countries.values()].sort(compareCountries), journeys, places }
}

export function replayFrames(trips: Trip[], scope: ReplayScope): Trip[] {
  if (scope.kind === 'world') return trips
  if (scope.kind === 'country')
    return (
      countryHistory(trips, scope.code)?.visits.map((t) => {
        const cover = t.entries.find((e) => e.place.country.code === scope.code)!.photo
        return t.cover.place.country.code === scope.code ? t : { ...t, cover }
      }) ?? []
    )
  const trip = trips.find((t) => t.id === scope.tripId)
  if (!trip) return []
  // A stop may have intermediate waypoints before the next photograph.
  let start = 0
  return trip.entries.map(({ photo, place }, index) => {
    const end = trip.route.points.findIndex(
      ([lng, lat], i) => i >= start && lng === place.position[0] && lat === place.position[1],
    )
    if (end >= 0) start = end + 1
    return {
      ...trip,
      cover: photo,
      entries: trip.entries.slice(0, index + 1),
      route: { ...trip.route, points: trip.route.points.slice(0, start) },
    }
  })
}
