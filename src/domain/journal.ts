import type { Country, Place, TravelType, Trip } from './model.js'

export interface JournalRepository<T = Trip> {
  listTrips(): Promise<T[]>
}

export interface VisitedCountry {
  country: Country
  years: number[]
  version: string
}

export interface CountryPlan {
  code: string
  note: string
  completedAt: string | null
  version: string
}

export interface StopInput {
  id?: string
  geonameId?: number
  name: string
  countryCode: string
  position: Place['position']
  note?: string
}
export interface PlaceMatch extends StopInput {
  geonameId: number
  region: string
}
export interface TripInput {
  title: string
  startDate: string
  endDate?: string
  type?: TravelType
  stops: StopInput[]
}

export interface UserTrip {
  version: string
  id: string
  title: string
  startDate: string
  endDate?: string
  type?: TravelType
  stops: { id: string; geonameId?: number; place: Place; note?: string; photoIds: string[] }[]
}

export interface UserJournalRepository extends JournalRepository<UserTrip> {
  searchPlaces(query: string, country?: string): Promise<PlaceMatch[]>
  createTrip(input: TripInput, key: string): Promise<UserTrip>
  updateTrip(trip: UserTrip, input: TripInput): Promise<UserTrip>
  removeTrip(trip: UserTrip): Promise<void>
  listPlans(): Promise<CountryPlan[]>
  savePlan(code: string, note: string, version?: string): Promise<CountryPlan>
  removePlan(plan: CountryPlan): Promise<void>
  listVisitedCountries(): Promise<VisitedCountry[]>
  listCountries(): Promise<Country[]>
  saveMark(code: string, years: number[], version?: string): Promise<VisitedCountry>
  removeMark(code: string, version: string): Promise<void>
}

export async function readUserJournal(repository: UserJournalRepository) {
  const [countries, trips, plans] = await Promise.all([
    repository.listVisitedCountries(),
    repository.listTrips(),
    repository.listPlans(),
  ])
  return { countries, trips, plans }
}

export type UserJournal = Awaited<ReturnType<typeof readUserJournal>>

export function isEmptyJournal(journal: UserJournal) {
  return !journal.countries.length && !journal.trips.length && !journal.plans.length
}
