import { locale } from '../i18n'
import type { Trip, Filters, Photo, ColoringMode, PrototypeTheme, Coordinates } from './model'
export const defaultFilters: Filters = { continent: '', country: '', type: '', favorite: false }
export const yearOf = (date: string) => Number(date.slice(0, 4))
export const unique = <T>(values: T[]) => Array.from(new Set(values))
export const yearsOf = (trips: Trip[]) => unique(trips.map((t) => yearOf(t.startDate)))
export const days = (t: Trip) => 1 + (Date.parse(t.endDate) - Date.parse(t.startDate)) / 86400000
export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const photoUrl = (photo: Photo, small = true) =>
  '/photos/' + photo.id + (small ? '-sm' : '') + '.webp'
export const filterTrips = (trips: Trip[], filters: Filters) =>
  trips.filter(
    (t) =>
      (!filters.type || t.type === filters.type) &&
      (!filters.favorite || t.favorite) &&
      t.entries.some(
        ({ place: { country } }) =>
          (!filters.country || filters.country === country.code) &&
          (!filters.continent || country.continent === filters.continent),
      ),
  )
export function timeSlice(trips: Trip[], year: number, onlyYear: boolean) {
  return trips.filter((t) =>
    onlyYear ? yearOf(t.startDate) === year : yearOf(t.startDate) <= year,
  )
}
export function latestVisits(trips: Trip[]) {
  const visits = new Map<string, Photo>()
  for (const trip of trips)
    for (const { photo } of trip.entries) {
      const key = photo.place.country.code
      if ((visits.get(key)?.date ?? '') < photo.date) visits.set(key, photo)
    }
  return visits
}
export function statistics(trips: Trip[]) {
  const entries = trips.flatMap((t) => t.entries)
  return {
    Journeys: trips.length,
    Countries: latestVisits(trips).size,
    Continents: unique(entries.map((e) => e.place.country.continent)).length,
    Places: unique(entries.map((e) => e.place.id)).length,
    Days: trips.reduce((a, t) => a + days(t), 0),
    Memories: entries.length,
    Photos: unique(entries.flatMap((e) => e.photos.map((p) => p.id))).length,
    'Travel years': yearsOf(trips).length,
  }
}
const palettes: Record<PrototypeTheme, string[]> = {
  'modern-atlas': ['#26795E', '#559B80', '#88B19C', '#a8bfa9', '#bacbbc'],
  'cinematic-earth': ['#48d9c6', '#41b5ad', '#408f99', '#42748a', '#486482'],
  'expedition-journal': ['#344d40', '#567754', '#74936d', '#92a77a', '#b0bc92'],
  'signature-atlas': ['#226055', '#498875', '#72a392', '#92b2a1', '#b6c8ad'],
  'living-atlas': ['#27645d', '#478477', '#679d8b', '#8cb1a3', '#b2c7af'],
}
const years = [
  '#c07060',
  '#6090bd',
  '#9872bc',
  '#47958c',
  '#ce9853',
  '#8d9d4f',
  '#cc8096',
  '#368393',
  '#7e83c1',
  '#d4773a',
]
export const ageBuckets = [0, 1, 3, 5, 8]
export function visitColor(
  mode: ColoringMode,
  theme: PrototypeTheme,
  year: number,
  currentYear: number,
) {
  if (mode === 'Year Colors') return years[year % years.length]
  const colors =
    mode === 'Warm to Cold'
      ? ['#db6437', '#df9760', '#b79688', '#7196b0', '#4776a0']
      : palettes[theme]
  const age = Math.max(0, currentYear - year)
  return colors[ageBuckets.findLastIndex((min) => age >= min)]
}

// GeoJSON lines must end and restart on opposite sides of the date line.
export function splitLine(points: Coordinates[]) {
  if (!points.length) return []
  const segments: Coordinates[][] = [[points[0]]]
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [nextX, nextY] = points[i]
    if (Math.abs(nextX - x) > 180) {
      const edge = x >= 0 ? 180 : -180
      const span = nextX + edge * 2 - x
      const fraction = span === 0 ? 0 : (edge - x) / span
      const latitude = y + (nextY - y) * fraction
      segments.at(-1)!.push([edge, latitude])
      segments.push([[-edge, latitude]])
    }
    segments.at(-1)!.push(points[i])
  }
  return segments
}
