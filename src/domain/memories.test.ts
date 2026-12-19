import { expect, it } from 'vitest'
import type { UserTrip } from './journal'
import { album, matches, memories, memoryFrames, memoryToday } from './memories'
const italy = { code: 'ITA', name: 'Italy', continent: 'Europe' }
const poland = { code: 'POL', name: 'Poland', continent: 'Europe' }
const route: UserTrip = {
  id: 'a',
  version: '1',
  favorite: true,
  title: 'Road trip',
  startDate: '2024-12-30',
  coverPhotoId: 'como',
  stops: [
    {
      id: '1',
      place: { id: '1', country: poland, name: 'Łódź', position: [19, 51] },
      photoIds: [],
    },
    {
      id: '2',
      place: { id: '2', country: italy, name: 'Como', position: [9, 45] },
      note: 'Prom na wyspę',
      photoIds: ['como', 'lake'],
    },
    {
      id: '3',
      place: { id: '3', country: poland, name: 'Łódź', position: [19, 51] },
      photoIds: ['home'],
    },
  ],
}
const blank: UserTrip = { id: 'b', version: '2', favorite: false, stops: [route.stops[0]] }
const trips = [blank, route]
it('matches multilingual names, return visits, dates and notes', () => {
  const { list } = memories(trips, [], undefined, {})
  for (const term of ['Wlochy', 'ITA', 'Italy'])
    expect(matches(trips, list, term).countries).toEqual([italy])
  expect(matches(trips, list, 'lodz').places).toHaveLength(3)
  for (const term of ['wyspe', '2024-12', 'road'])
    expect(matches(trips, list, term).journeys).toEqual([route])
})
it('filters manual and undated visits and evaluates the month cutoff', () => {
  const marks = [{ country: italy, years: [2022, 2025] }]
  expect(memories(trips, marks, undefined, { undated: true }).trips).toEqual([blank])
  expect(memories(trips, marks, undefined, { favorite: true }).trips).toEqual([route])
  expect(memories(trips, marks, 2024, { month: 11, history: true }).list).toEqual([
    { country: italy, years: [2022] },
  ])
  expect(memories(trips, marks, 2025, { month: 1, history: true }).trips).toEqual([route])
  expect(memories(trips, marks, 2025, { month: 1 }).trips).toEqual([])
})
it('uses local covers and keeps repeated stops while growing the route', () => {
  expect(album(trips, 'POL')[0].photos.map((p) => p.id)).toEqual(['home'])
  expect(memoryFrames(trips, { kind: 'world' }).map((f) => f.trip.id)).toEqual(['a', 'b'])
  expect(memoryFrames(trips, { kind: 'country', code: 'POL' })[0].photo).toBe('home')
  const frames = memoryFrames(trips, { kind: 'journey', tripId: 'a' })
  expect(frames.map((f) => f.route.stops.length)).toEqual([1, 2, 3])
  expect(frames[0].photo).toBeUndefined()
  expect(memoryFrames(trips, { kind: 'journey', tripId: 'b' })).toHaveLength(1)
})
it('finds anniversaries across New Year and supports a journal without dates', () => {
  expect(memoryToday(trips, new Date(2026, 0, 1))).toEqual({ trip: route, delta: 2 })
  expect(memoryToday([blank])?.trip).toBe(blank)
  expect(memoryToday([])).toBeUndefined()
})
