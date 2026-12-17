import type { Country, Place, TravelType, Trip } from './model.js'

export interface JournalRepository<T = Trip> {
  listTrips(): Promise<T[]>
}

export interface VisitedCountry {
  country: Country
  year?: number
}

export interface UserTrip {
  id: string
  title: string
  startDate: string
  endDate?: string
  type?: TravelType
  stops: { id: string; place: Place; note?: string; photoIds: string[] }[]
}

export interface UserJournalRepository extends JournalRepository<UserTrip> {
  listVisitedCountries(): Promise<VisitedCountry[]>
}

export async function readUserJournal(repository: UserJournalRepository) {
  const [countries, trips] = await Promise.all([
    repository.listVisitedCountries(),
    repository.listTrips(),
  ])
  return { countries, trips }
}

export type UserJournal = Awaited<ReturnType<typeof readUserJournal>>

export function isEmptyJournal(journal: UserJournal) {
  return !journal.countries.length && !journal.trips.length
}
