import { expect, it } from 'vitest'
import type { UserTrip } from './journal'
import { journeyFrame, countPlaces, journeyPins, stopInput, visibleStopNumbers } from './journeys'

const como = {
  id: 'first',
  geonameId: 3178229,
  note: 'Ferry',
  place: {
    id: 'first',
    name: 'Como',
    position: [9.0832, 45.80819] as [number, number],
    country: { code: 'ITA', name: 'Italy', continent: 'Europe' },
  },
  photoIds: [],
}
const trip: UserTrip = {
  favorite: false,
  id: 'a',
  version: 'v',
  title: 'Lake',
  startDate: '2025-01-01',
  stops: [como],
}
it('counts catalog identities across trips and deduplicates equivalent manual snapshots', () => {
  const manual = { ...como, id: 'manual', geonameId: undefined }
  expect(
    countPlaces([
      trip,
      {
        ...trip,
        id: 'b',
        stops: [
          { ...como, id: 'again', place: { ...como.place, name: 'Changed name' } },
          manual,
          { ...manual, place: { ...como.place, name: ' CÓMO ', position: [9.083201, 45.80819] } },
          { ...manual, place: { ...como.place, position: [1, 2] } },
        ],
      },
    ]),
  ).toBe(2)
  expect(countPlaces([])).toBe(0)
})
it('keeps stop identity but excludes read-only photo metadata from edits', () => {
  expect(stopInput({ ...como, photoIds: ['photo'] })).toEqual({
    id: 'first',
    geonameId: 3178229,
    note: 'Ferry',
    countryCode: 'ITA',
    name: 'Como',
    position: [9.0832, 45.80819],
  })
})

it('keeps the original numbers after a return visit', () => {
  const milan = {
    ...como,
    id: 'milan',
    place: { ...como.place, position: [9.19, 45.46] as [number, number] },
  }
  const pins = journeyPins([{ ...trip, stops: [como, como, milan] }])
  expect(pins.map((p) => p.number)).toEqual([1, 3])
})
it('hides numbers at low zoom and on both sides of a collision in screen pixels', () => {
  const points = [
    { x: 100, y: 120 },
    { x: 120, y: 140 },
    { x: 200, y: 140 },
  ]
  expect(visibleStopNumbers(4.99, points)).toEqual([false, false, false])
  expect(visibleStopNumbers(5, points)).toEqual([false, false, true])
  expect(
    visibleStopNumbers(
      8,
      points.map(({ x, y }) => ({ x: x * 2, y: y * 2 })),
    ),
  ).toEqual([true, true, true])
})

it('frames the whole route independently of the cover', () => {
  const journey: UserTrip = {
    ...trip,
    coverPhotoId: 'image',
    stops: [
      como,
      { ...como, id: 'second', place: { ...como.place, position: [1, 2] }, photoIds: ['image'] },
    ],
  }
  expect(journeyFrame(journey)).toEqual([como.place.position, [1, 2]])
  journey.stops[1].photoIds = []
  expect(journeyFrame(journey)).toEqual([como.place.position, [1, 2]])
})

it('counts two aliases of an OSM place once and preserves its ID when editing', () => {
  const park = { ...como, geonameId: undefined, placeId: -42 }
  expect(stopInput(park).placeId).toBe(-42)
  expect(
    countPlaces([{ stops: [park, { ...park, place: { ...park.place, name: 'Alias' } }, como] }]),
  ).toBe(2)
})
