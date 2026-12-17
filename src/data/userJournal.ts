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
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: body && JSON.stringify(body),
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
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
  listCountries: () => api('v1/countries'),
  saveMark: (code, years, version) => api('v1/country-marks/' + code, { years }, 'PUT', version),
  removeMark: (code, version) => api('v1/country-marks/' + code, undefined, 'DELETE', version),
  listTrips: () => api('v1/trips'),
  listVisitedCountries: () => api('v1/country-marks'),
}
