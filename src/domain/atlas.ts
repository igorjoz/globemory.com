import { locale } from '../i18n'
import type { Country, Coordinates, Photo, Trip } from './model'
import { days, unique, yearOf, photoUrl } from './history'

export interface CountryHistory {
  country: Country
  visits: Trip[]
  firstDate: string
  days: number
  photos: Photo[]
}
export function countryHistory(trips: Trip[], code: string): CountryHistory | undefined {
  const visits = trips.filter((t) => t.entries.some((e) => e.place.country.code === code))
  const photos = visits
    .flatMap((t) => t.entries.filter((e) => e.place.country.code === code).flatMap((e) => e.photos))
    .sort((a, b) => a.date.localeCompare(b.date))
  if (!photos.length) return
  return {
    country: photos[0].place.country,
    firstDate: photos[0].date,
    visits,
    photos,
    days: visits.reduce((sum, t) => sum + days(t), 0),
  }
}
export function monthSlice(trips: Trip[], year: number, month: number, single: boolean) {
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  return trips.filter((t) => t.startDate <= last && (!single || yearOf(t.startDate) === year))
}
export function changes(trips: Trip[], year: number, month: number) {
  const codes = (ts: Trip[]) =>
    unique(ts.flatMap((t) => t.entries.map((e) => e.place.country.code)))
  const prior = new Set(codes(trips.filter((t) => yearOf(t.startDate) < year)))
  const current = codes(monthSlice(trips, year, month, true))
  const first = current.filter((c) => !prior.has(c)).length
  return { first, returning: current.length - first }
}
export function nearestAnniversary<T>(
  items: T[],
  dateOf: (item: T) => string | undefined,
  now: Date,
) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return items
    .flatMap((item) => {
      const value = dateOf(item)
      if (!value) return []
      const date = new Date(value)
      return [-1, 0, 1].map((offset) => {
        const year = now.getFullYear() + offset
        const delta =
          Math.abs(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()) - today) / 86400000
        return { item, years: year - date.getUTCFullYear(), delta }
      })
    })
    .filter((c) => c.delta <= 7 && c.years > 0)
    .sort((a, b) => a.delta - b.delta || a.years - b.years)
    .at(0)
}
export function anniversary(trips: Trip[], now = new Date()) {
  const match = nearestAnniversary(
    trips.flatMap((trip) => trip.entries.map((entry) => ({ trip, entry }))),
    (row) => row.entry.date,
    now,
  )
  return match && { ...match.item, years: match.years, delta: match.delta }
}
export const atlasBounds: Record<string, Coordinates[]> = {
  ITA: [
    [6.6, 36.5],
    [18.7, 47.1],
  ],
  CZE: [
    [12, 48.5],
    [19, 51.1],
  ],
  GBR: [
    [-8, 50],
    [2, 59],
  ],
  POL: [
    [14, 49],
    [24.2, 54.9],
  ],
  SVK: [
    [16.8, 47.7],
    [22.6, 49.7],
  ],
  PRT: [
    [-9.6, 37],
    [-6.2, 42.2],
  ],
  ESP: [
    [-9.4, 36],
    [4.4, 43.8],
  ],
  ISL: [
    [-24.6, 63.4],
    [-13.3, 66.6],
  ],
  MAR: [
    [-13.2, 27.7],
    [-1, 36],
  ],
  HRV: [
    [13.4, 42.4],
    [19.4, 46.6],
  ],
  CHE: [
    [5.9, 45.8],
    [10.5, 47.9],
  ],
  JPN: [
    [129, 31],
    [146, 45.5],
  ],
  USA: [
    [-125, 25],
    [-67, 49],
  ],
  NOR: [
    [4.5, 58],
    [31.2, 71.2],
  ],
  AUT: [
    [9.5, 46.4],
    [17.2, 49],
  ],
  HUN: [
    [16, 45.7],
    [23, 48.6],
  ],
}
export const fullPhoto = (p: Photo) =>
  p.largeWidth ? '/photos/' + p.id + '-lg.webp' : photoUrl(p, false)
export function sources(photo: Photo) {
  return [
    photoUrl(photo) + ' ' + photo.thumbWidth + 'w',
    photoUrl(photo, false) + ' ' + photo.width + 'w',
    ...(photo.largeWidth ? [fullPhoto(photo) + ' ' + photo.largeWidth + 'w'] : []),
  ].join(', ')
}
// A cover cropped to a tall viewport needs more pixels than the viewport width.
export function heroSizes(photo: Photo) {
  return 'max(100vw, ' + Math.ceil((photo.width / photo.height) * 100) + 'dvh)'
}
export async function decodePhoto(photo: Photo, sizes = '100vw') {
  const image = new Image()
  image.sizes = sizes
  image.srcset = sources(photo)
  image.src = photoUrl(photo, false)
  let deadline: number | undefined
  const timeout = new Promise<void>((resolve) => {
    deadline = window.setTimeout(resolve, 3000)
  })
  await Promise.race([image.decode().catch(() => undefined), timeout])
  clearTimeout(deadline)
}
export function coordinates([lng, lat]: Coordinates) {
  return (
    Math.abs(lat).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    '°' +
    (lat >= 0 ? 'N' : 'S') +
    '  ' +
    Math.abs(lng).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    '°' +
    (lng >= 0 ? 'E' : 'W')
  )
}
