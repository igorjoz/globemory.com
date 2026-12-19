import type { StopInput, UserTrip } from './journal'
import { normalized } from './signature'

export function journeyName(trip: UserTrip) {
  return trip.title ?? trip.stops[0].place.name
}

export function journeyDate(trip: UserTrip) {
  return trip.startDate ?? trip.endDate
}

export function stopInput(stop: UserTrip['stops'][number]): StopInput {
  const { id, geonameId, place, note } = stop
  return {
    id,
    geonameId,
    name: place.name,
    countryCode: place.country.code,
    position: place.position,
    note,
  }
}

export function countPlaces(trips: UserTrip[]) {
  const catalog = new Set<number>()
  const snapshots = new Set<string>()
  const manual = new Set<string>()
  for (const trip of trips)
    for (const { place, geonameId } of trip.stops) {
      const key = JSON.stringify([
        place.country.code,
        normalized(place.name),
        ...place.position.map((v) => v.toFixed(4)),
      ])
      if (geonameId) {
        catalog.add(geonameId)
        snapshots.add(key)
      } else manual.add(key)
    }
  return catalog.size + [...manual].filter((key) => !snapshots.has(key)).length
}

// A return visit shares a pin with the first stop at that position.
export function journeyPins(trips: UserTrip[]) {
  const seen = new Set<string>()
  return trips.flatMap((trip) =>
    trip.stops.flatMap(({ id, place }, index) => {
      const key = place.position.join(',')
      if (seen.has(key)) return []
      seen.add(key)
      return [{ id, place, journey: trip.id, number: index + 1 }]
    }),
  )
}

export function visibleStopNumbers(zoom: number, points: { x: number; y: number }[]) {
  // Leave both dots uncovered when two 26px badges would crowd each other.
  return points.map(
    ({ x, y }, i) =>
      zoom >= 5 && !points.some((p, j) => i !== j && (p.x - x) ** 2 + (p.y - y) ** 2 < 36 ** 2),
  )
}

// A cover belongs to a stop. A journey without a cover keeps its full route in view.
export function journeyFrame(trip: UserTrip) {
  const id = trip.coverPhotoId
  const stop = id && trip.stops.find((s) => s.photoIds.includes(id))
  return stop ? [stop.place.position] : trip.stops.map((s) => s.place.position)
}
