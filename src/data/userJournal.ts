import type { UserJournalRepository } from '../domain/journal'

// Until the account API exists, start every visit with an empty journal.
export const userJournal: UserJournalRepository = {
  async listTrips() {
    return []
  },
  async listVisitedCountries() {
    return []
  },
}
