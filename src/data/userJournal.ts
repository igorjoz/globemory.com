import { language } from '../i18n'
import type { UserJournalRepository } from '../domain/journal'

export interface Viewer {
  id: string
  email: string
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    code: string,
  ) {
    super(code)
  }
}

export async function api<T>(
  path: string,
  body?: object,
  method = body ? 'POST' : 'GET',
  version?: string,
  requestKey?: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
    body: body && JSON.stringify(body),
    headers: {
      ...(path.startsWith('auth/') && { 'Accept-Language': language() }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(requestKey && { 'Idempotency-Key': requestKey }),
      ...(version && { 'If-Match': '"' + version + '"' }),
    },
  })
  if (!response.ok) {
    if (response.status === 401 && path.startsWith('v1/'))
      window.dispatchEvent(new Event('globemory-expired'))
    const payload = await response.json().catch(() => ({}))
    throw new ApiError(response.status, payload.code ?? 'REQUEST_FAILED')
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
export const session = async () => (await api<{ user: Viewer | null }>('auth/get-session')).user

export const userJournal: UserJournalRepository = {
  getTrip: (id) => api('v1/trips/' + id),
  photo: (id) => api('v1/photos/' + id),
  setFavorite: (trip, favorite) =>
    api('v1/trips/' + trip.id + '/favorite', { favorite }, 'PUT', trip.version),
  setCover: (trip, photoId) =>
    api('v1/trips/' + trip.id + '/cover', { photoId }, 'PUT', trip.version),
  movePhoto: (trip, id, stopId) => api('v1/photos/' + id, { stopId }, 'PATCH', trip.version),
  removePhoto: (trip, id) => api('v1/photos/' + id, undefined, 'DELETE', trip.version),
  searchPlaces: (q, country, signal) =>
    api(
      'v1/places?' + new URLSearchParams({ q, lang: language(), ...(country && { country }) }),
      undefined,
      'GET',
      undefined,
      undefined,
      signal,
    ),
  createTrip: (input, key) => api('v1/trips', input, 'POST', undefined, key),
  updateTrip: (trip, input, removedStopIds) =>
    api('v1/trips/' + trip.id, { ...input, removedStopIds }, 'PUT', trip.version),
  removeTrip: (trip) => api('v1/trips/' + trip.id, undefined, 'DELETE', trip.version),
  listPlans: () => api('v1/country-plans'),
  savePlan: (code, note, version) => api('v1/country-plans/' + code, { note }, 'PUT', version),
  removePlan: (plan) => api('v1/country-plans/' + plan.code, undefined, 'DELETE', plan.version),
  listCountries: () => api('v1/countries'),
  saveMark: (code, years, version) => api('v1/country-marks/' + code, { years }, 'PUT', version),
  removeMark: (code, version) => api('v1/country-marks/' + code, undefined, 'DELETE', version),
  listTrips: () => api('v1/trips'),
  listVisitedCountries: () => api('v1/country-marks'),
}
