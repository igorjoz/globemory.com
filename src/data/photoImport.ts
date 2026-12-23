import { catalogId } from '../domain/journal'
import { api, userJournal, ApiError } from './userJournal'
import { journeyName, stopInput } from '../domain/journeys'
import type { ImportPhoto, Metadata, Nearby, Inventory, ImportTrip } from '../domain/photoImport'
import { propose, intactRoute } from '../domain/photoImport'
import type { TripInput, UserTrip } from '../domain/journal'

export function inventory(photos: Metadata[]) {
  return api<Inventory>('v1/photos/check-duplicates', {
    digests: [...new Set(photos.map((p) => p.digest))],
  })
}
export async function analyze(files: File[], progress: (n: number) => void, signal: AbortSignal) {
  const photos: ImportPhoto[] = []
  const rejected: string[] = []
  let processed = 0
  const worker = new Worker(new URL('../components/import.worker.ts', import.meta.url), {
    type: 'module',
  })
  try {
    await new Promise<void>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      worker.onerror = reject
      worker.onmessage = ({ data }: MessageEvent<Metadata | null>) => {
        const file = files[processed++]
        if (data) photos.push({ ...data, key: crypto.randomUUID(), file, matches: [] })
        else rejected.push(file.name)
        progress(processed)
        if (processed === files.length) resolve()
      }
      worker.postMessage(files)
    })
  } finally {
    worker.terminate()
  }
  signal.throwIfAborted()
  if (!photos.length) throw new Error('NO_VALID_FILES')
  const points = photos.flatMap(({ key, latitude, longitude }) =>
    latitude === undefined ? [] : [{ id: key, latitude, longitude }],
  )
  for (let i = 0; i < points.length; i += 100) {
    signal.throwIfAborted()
    const batch = points.slice(i, i + 100)
    for (const point of batch) photos.find((p) => p.key === point.id)!.status = 'lookup_error'
    try {
      const rows = await api<{ id: string; matches: Nearby[] }[]>('v1/places/reverse', {
        points: batch,
      })
      for (const row of rows) {
        const photo = photos.find((p) => p.key === row.id)!
        photo.matches = row.matches
        photo.status = row.matches.length ? 'resolved' : 'place_not_found'
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) throw error
      // Keep other photos and offer a retry for this batch.
    }
  }
  signal.throwIfAborted()
  const [info, trips] = await Promise.all([inventory(photos), userJournal.listTrips()])
  const seen = new Set<string>()
  for (const p of photos) {
    const match = info.duplicates.find((d) => d.digest === p.digest)
    const existing = trips.find((t) => t.id === match?.tripId)
    if (match || seen.has(p.digest)) {
      p.skip = true
      p.duplicate = existing ? journeyName(existing) : ''
    }
    seen.add(p.digest)
  }
  return { rejected, info, drafts: propose(photos, trips), trips }
}

// PUT replaces the full route. Recover a lost response only if the stored
// version contains exactly the requested route, including the original IDs.
function matches(t: UserTrip, input: TripInput) {
  return (
    t.title === input.title &&
    t.type === input.type &&
    t.startDate === input.startDate &&
    t.endDate === input.endDate &&
    t.coverPhotoId === input.coverPhotoId &&
    t.stops.length === input.stops.length &&
    t.stops.every((stop, i) => {
      const a = stopInput(stop),
        b = input.stops[i]
      return (
        (!b.id || a.id === b.id) &&
        catalogId(a) === catalogId(b) &&
        a.name === b.name &&
        a.countryCode === b.countryCode &&
        a.note === b.note &&
        a.position.every((v, j) => v === b.position[j])
      )
    })
  )
}
export async function saveDraft(draft: ImportTrip, requestKey: string) {
  if (!intactRoute(draft)) throw new ApiError(409, 'STOP_REMOVAL_NOT_CONFIRMED')
  const { target } = draft
  const stops = draft.stops.filter((s) => s.place?.id || s.photos.some((p) => !p.skip))
  const input: TripInput = {
    title: draft.title?.trim() || undefined,
    startDate: draft.startDate || undefined,
    endDate: draft.endDate || undefined,
    type: target?.type,
    coverPhotoId: target?.coverPhotoId,
    stops: stops.map((s) => s.place!),
  }
  let trip: UserTrip
  if (!target) trip = await userJournal.createTrip(input, requestKey)
  else {
    try {
      trip = await userJournal.updateTrip(target, input, [])
    } catch (error) {
      if (error instanceof ApiError && error.status !== 412) throw error
      // A dropped connection can also interrupt the first verification read.
      // Retry the read once, never replay the write automatically.
      const latest = await userJournal.getTrip(target.id).catch(async (readError) => {
        if (!(readError instanceof TypeError)) throw readError
        // Let the browser finish cancelling the interrupted read before retrying its URL.
        await new Promise((resolve) => setTimeout(resolve, 150))
        return userJournal.getTrip(target.id)
      })
      if (!matches(latest, input)) throw new ApiError(412, 'CONFLICT')
      trip = latest
    }
  }
  if (!target && !matches(trip, input)) throw new ApiError(412, 'CONFLICT')
  const uploads = stops.flatMap((s, i) =>
    s.photos
      .filter((p) => !p.skip)
      .map((p) => ({
        file: p.file,
        key: p.key,
        stop: trip.stops[i].id,
        tripId: trip.id,
        place: trip.stops[i].place.name,
        cover: p.key === draft.cover,
      })),
  )
  return { trip, uploads }
}
