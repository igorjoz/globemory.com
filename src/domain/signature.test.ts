import { describe, it, expect } from 'vitest'
import { demoJournal } from '../data/journal'
import { dailyMemory, surprise, searchJournal, replayFrames, capabilities } from './signature'
import { monthSlice } from './atlas'
const trips = await demoJournal.listTrips()
describe('Signature Atlas', () => {
  it('combines both atlas capability sets without enabling either on cinematic maps', () => {
    expect(Object.values(capabilities('signature-atlas')).every(Boolean)).toBe(true)
    expect(capabilities('living-atlas').monthlyTimeline).toBe(false)
    expect(capabilities('modern-atlas').photoMarkers).toBe(false)
    expect(Object.values(capabilities('cinematic-earth')).some(Boolean)).toBe(false)
  })
  it('chooses a stable local day and prefers real anniversaries', () => {
    expect(dailyMemory(trips, new Date(2027, 3, 11))).toMatchObject({
      label: 'On this day',
      photo: { place: { name: 'Varenna' } },
    })
    const today = dailyMemory(trips, new Date(2026, 11, 16, 1))
    expect(today.label).toBe('Memory of the day')
    expect(today).toEqual(dailyMemory(trips, new Date(2026, 11, 16, 23)))
    expect(dailyMemory([]).photo).toBeUndefined()
  })
  it('avoids repeating the current journey when a second choice exists', () => {
    expect(surprise(trips, trips[0].id, () => 0)).toEqual(trips[1])
    expect(surprise([trips[0]], trips[0].id)).toBe(trips[0])
    expect(surprise([])).toBeUndefined()
  })
  it('searches places, notes, journeys, countries and dates within the current timeline', () => {
    expect(searchJournal(trips, ' Italy ').countries).toHaveLength(1)
    expect(searchJournal(trips, 'hamnoy').places[0].place.name).toBe('Hamnøy')
    expect(searchJournal(trips, 'afternoon sun').places[0].place.name).toBe('Bellagio')
    expect(searchJournal(trips, '2026-04').journeys[0].title).toBe('Letters from Como')
    expect(searchJournal(monthSlice(trips, 2026, 3, true), 'Varenna').places).toHaveLength(0)
  })
  it('scopes visits and draws only the waypoints reached by each stop', () => {
    expect(replayFrames(trips, { kind: 'world' })).toBe(trips)
    const visits = replayFrames(trips, { kind: 'country', code: 'ITA' })
    expect(visits).toHaveLength(3)
    const alpine = visits[1]
    const stops = replayFrames(trips, { kind: 'journey', tripId: alpine.id })
    expect(stops.map((t) => t.entries.length)).toEqual([1, 2, 3])
    for (const frame of stops) expect(frame.route.points.at(-1)).toEqual(frame.cover.place.position)
    expect(stops[1].route.points.length).toBeGreaterThan(2)
    expect(stops[2].route.points).toEqual(alpine.route.points)
    expect(replayFrames([], { kind: 'journey', tripId: alpine.id })).toEqual([])
  })
})
