import { nearestAnniversary } from './atlas'
import type { UserTrip } from './journal'
import type { ReplayScope } from './model'
import { journeyDate, journeyName } from './journeys'
import { countryView, findCountries, type Mark } from './countries'
import { normalized } from './signature'
import { formatDate } from './history'
import { countryName } from '../i18n'

export type MemoryFilter = {
  favorite?: boolean
  undated?: boolean
  history?: boolean
  month?: number
}

export function memories(
  trips: UserTrip[],
  marks: Mark[],
  year: number | undefined,
  filter: MemoryFilter,
) {
  const { favorite, undated, history, month } = filter
  const visible = trips.filter((t) => {
    if (favorite && !t.favorite) return false
    const date = journeyDate(t)
    if (undated) return !date
    if (!year) return true
    if (!date) return false
    const value = Number(date.slice(0, 4)) * 100 + Number(date.slice(5, 7))
    return history
      ? value <= year * 100 + (month || 12)
      : Math.floor(value / 100) === year && (!month || value % 100 === month)
  })
  // Manual visits carry year precision only.
  const manual = favorite
    ? []
    : marks.flatMap((m) => {
        if (undated) return m.years.length ? [] : [m]
        if (!year) return [m]
        const years = m.years.filter((y) => (history ? y <= year : y === year))
        return years.length ? [{ ...m, years }] : []
      })
  return countryView(manual, visible)
}

export function ordered(trips: UserTrip[], newest = false) {
  return [...trips].sort((a, b) => {
    const x = journeyDate(a),
      y = journeyDate(b)
    if (!x !== !y) return x ? -1 : 1
    return (newest ? -1 : 1) * (x ?? '').localeCompare(y ?? '') || a.id.localeCompare(b.id)
  })
}
export function localStops(trip: UserTrip, code?: string) {
  return trip.stops.filter((s) => !code || s.place.country.code === code)
}
export function album(trips: UserTrip[], code?: string) {
  return ordered(trips, true).flatMap((trip) => {
    const photos = localStops(trip, code).flatMap((stop) =>
      stop.photoIds.map((id) => ({ id, stop })),
    )
    return photos.length ? [{ trip, photos }] : []
  })
}
export function matches(trips: UserTrip[], list: Mark[], query: string) {
  const term = normalized(query)
  const match = (...words: (string | undefined)[]) => normalized(words.join(' ')).includes(term)
  const countries = findCountries(
    list.map((m) => m.country),
    term,
  )
  const places = trips.flatMap((trip) =>
    trip.stops
      .filter((s) =>
        match(
          s.place.name,
          s.note,
          s.place.country.code,
          s.place.country.name,
          countryName(s.place.country, 'pl'),
        ),
      )
      .map((stop) => ({ trip, stop })),
  )
  const placeTrips = new Set(places.map((p) => p.trip.id))
  const journeys = trips.filter(
    (t) =>
      match(
        journeyName(t),
        t.startDate,
        t.endDate,
        ...[t.startDate, t.endDate].map((d) => d && formatDate(d)),
      ) || placeTrips.has(t.id),
  )
  return { countries, places, journeys }
}
export function memoryToday(trips: UserTrip[], now = new Date()) {
  if (!trips.length) return
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
  const sorted = ordered(trips, true)
  const anniversary = nearestAnniversary(sorted, journeyDate, now)
  return {
    trip: anniversary?.item ?? sorted[day % sorted.length],
    delta: anniversary?.delta ?? Infinity,
  }
}
export function memoryFrames(trips: UserTrip[], scope: ReplayScope) {
  if (scope.kind === 'journey') {
    const trip = trips.find((t) => t.id === scope.tripId)
    return (
      trip?.stops.map((stop, i) => ({
        trip,
        stop,
        photo: stop.photoIds[0],
        route: { ...trip, stops: trip.stops.slice(0, i + 1) },
      })) ?? []
    )
  }
  return ordered(trips).flatMap((trip) => {
    const stops = localStops(trip, scope.kind === 'country' ? scope.code : undefined)
    if (!stops.length) return []
    const cover = trip.coverPhotoId
    const stop =
      stops.find((s) => cover && s.photoIds.includes(cover)) ??
      stops.find((s) => s.photoIds.length) ??
      stops[0]
    return [
      {
        trip,
        stop,
        photo: cover && stop.photoIds.includes(cover) ? cover : stop.photoIds[0],
        route: trip,
      },
    ]
  })
}
