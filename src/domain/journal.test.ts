import { describe, expect, it, vi } from 'vitest'

import { requestJournal } from '../hooks/useJournal'
import { isEmptyJournal, readUserJournal, type UserJournalRepository } from './journal'

const userJournal: UserJournalRepository = {
  getTrip: vi.fn(),
  photo: vi.fn(),
  setFavorite: vi.fn(),
  setCover: vi.fn(),
  movePhoto: vi.fn(),
  removePhoto: vi.fn(),
  searchPlaces: vi.fn(),
  createTrip: vi.fn(),
  updateTrip: vi.fn(),
  removeTrip: vi.fn(),
  listPlans: async () => [],
  savePlan: vi.fn(),
  removePlan: vi.fn(),
  listCountries: vi.fn(),
  saveMark: vi.fn(),
  removeMark: vi.fn(),
  async listTrips() {
    return []
  },
  async listVisitedCountries() {
    return []
  },
}
const country = { code: 'ITA', name: 'Italy', continent: 'Europe' }
const marked: UserJournalRepository = {
  ...userJournal,
  async listVisitedCountries() {
    return [{ country, years: [], version: 'v' }]
  },
}
const traveled: UserJournalRepository = {
  ...userJournal,
  async listTrips() {
    return [
      {
        id: 'como-trip',
        favorite: false,
        version: 'v',
        title: 'Como',
        startDate: '2025-06-07',
        stops: [
          {
            id: 'stop-1',
            place: { id: 'como', name: 'Como', position: [9.08, 45.81], country },
            photoIds: [],
          },
        ],
      },
    ]
  },
}

describe('personal journal', () => {
  it('starts fresh even after another visit', async () => {
    const first = await readUserJournal(userJournal)
    first.countries.push({ country, years: [], version: 'v' })
    expect(isEmptyJournal(await readUserJournal(userJournal))).toBe(true)
  })
  it('counts a country without a year or trips as a populated atlas', async () => {
    const data = await readUserJournal(marked)
    expect(isEmptyJournal(data)).toBe(false)
    expect(data.countries).toEqual([{ country, years: [], version: 'v' }])
    expect(data.trips).toEqual([])
  })
  it('preserves a trip without a cover or any photos', async () => {
    const data = await readUserJournal(traveled)
    expect(isEmptyJournal(data)).toBe(false)
    expect(data.trips[0].stops[0].photoIds).toEqual([])
    expect(data.trips[0]).not.toHaveProperty('cover')
  })
  it('reports a failed read and allows a fresh attempt', async () => {
    const publish = vi.fn()
    const read = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    requestJournal(read, publish)
    await Promise.resolve()
    expect(publish).toHaveBeenLastCalledWith({ status: 'error' })
    requestJournal(read, publish)
    await Promise.resolve()
    expect(publish).toHaveBeenLastCalledWith({ status: 'ready', data: [] })
  })
  it('ignores results and errors after leaving a view', async () => {
    const publish = vi.fn()
    requestJournal(() => Promise.resolve(['demo']), publish)()
    requestJournal(() => Promise.reject(new Error('offline')), publish)()
    await Promise.resolve()
    expect(publish).not.toHaveBeenCalled()
  })
})
