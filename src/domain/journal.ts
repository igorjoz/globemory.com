import type { Country, Place, TravelType, Trip } from './model.js'

export interface JournalRepository<T = Trip> {
  listTrips(): Promise<T[]>
}

export interface VisitedCountry {
  country: Country
  years: number[]
  version: string
}

// Leave room to edit two legacy 5,000-character notes joined by migration 0008.
export const planNoteLimit = 12_000

export interface CountryPlan {
  code: string
  note: string
  completedAt: string | null
  version: string
}

export interface StopInput {
  id?: string
  placeId?: number
  geonameId?: number
  name: string
  countryCode: string
  position: Place['position']
  note?: string
}
export interface PlaceMatch extends StopInput {
  kind?: string
  city?: string
  alias?: string
  region: string
}
export interface TripInput {
  coverPhotoId?: string
  title?: string
  startDate?: string
  endDate?: string
  type?: TravelType
  stops: StopInput[]
}

export interface UserPhoto {
  id: string
  status: 'pending' | 'processing' | 'ready' | 'failed'
  width: number | null
  height: number | null
}
export interface UserTrip {
  favorite: boolean
  coverPhotoId?: string
  version: string
  id: string
  title?: string
  startDate?: string
  endDate?: string
  type?: TravelType
  stops: {
    id: string
    placeId?: number
    geonameId?: number
    place: Place
    note?: string
    photoIds: string[]
    photos?: UserPhoto[]
  }[]
}

export interface UserJournalRepository extends JournalRepository<UserTrip> {
  getTrip(id: string): Promise<UserTrip>
  photo(id: string): Promise<UserPhoto>
  setFavorite(trip: UserTrip, favorite: boolean): Promise<UserTrip>
  setCover(trip: UserTrip, photoId: string): Promise<void>
  movePhoto(trip: UserTrip, id: string, stopId: string): Promise<void>
  removePhoto(trip: UserTrip, id: string): Promise<void>
  searchPlaces(query: string, country?: string, signal?: AbortSignal): Promise<PlaceMatch[]>
  createTrip(input: TripInput, key: string): Promise<UserTrip>
  updateTrip(trip: UserTrip, input: TripInput, removedStopIds: string[]): Promise<UserTrip>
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

export function catalogId(place?: Pick<StopInput, 'placeId' | 'geonameId'>) {
  return place?.placeId ?? place?.geonameId
}
